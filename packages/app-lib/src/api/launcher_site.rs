//! Account-scoped requests to each brand's pinned launcher API.
use crate::State;
use crate::state::Credentials;
use futures::StreamExt;
use reqwest::{Method, Url};
use serde::Deserialize;
use sha2::Digest;
use std::sync::OnceLock;
use std::time::{Duration, Instant};

#[derive(Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Document {
    Identity,
    Announcements,
    Releases,
}

fn invalid(message: &str) -> crate::Error {
    crate::ErrorKind::InputError(message.into()).into()
}

pub fn is_api_url(value: &str) -> bool {
    let Ok(base) = Url::parse(&crate::branding::active().api_base) else {
        return false;
    };
    Url::parse(value).is_ok_and(|url| {
        url.scheme() == "https"
            && url.host_str() == base.host_str()
            && url.port_or_known_default() == base.port_or_known_default()
            && url.username().is_empty()
            && url.password().is_none()
            && url.path().starts_with(&format!("{}/", base.path()))
            && url.fragment().is_none()
    })
}

pub async fn account_scope() -> crate::Result<Option<String>> {
    Ok(credentials().await?.map(|account| account.account_id()))
}

fn voice_server_id(nonce: &str) -> Option<String> {
    if nonce.len() != 30 || !nonce.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    // The gateway cannot choose an arbitrary game server to join.
    Some(format!("ysumc-vc-{nonce}"))
}

/// Only the pinned session server receives the game access token.
pub async fn join_voice(
    expected_account: &str,
    nonce: &str,
) -> crate::Result<bool> {
    if crate::branding::active().id != "ysumc" {
        return Ok(false);
    }
    let Some(server_id) = voice_server_id(nonce) else {
        return Ok(false);
    };
    let Some(mut account) = credentials().await? else {
        return Ok(false);
    };
    if account.account_id() != expected_account {
        return Ok(false);
    }
    let state = State::get().await?;
    account.refresh_inner(&state.pool, false).await?;
    if account_scope().await?.as_deref() != Some(expected_account) {
        return Ok(false);
    }
    let response = reqwest::Client::builder()
        .https_only(true)
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(5))
        .build()?
        .post(format!(
            "{}/sessionserver/session/minecraft/join",
            crate::ysumc::YGGDRASIL_API_ROOT
        ))
        .json(&serde_json::json!({
            "accessToken": account.access_token,
            "selectedProfile": account.offline_profile.id.simple().to_string(),
            "serverId": server_id,
        }))
        .send()
        .await?;
    if response.status() != reqwest::StatusCode::NO_CONTENT {
        tracing::warn!(
            status = response.status().as_u16(),
            "Voice lobby join rejected"
        );
        return Ok(false);
    }
    Ok(account_scope().await?.as_deref() == Some(expected_account))
}

async fn credentials() -> crate::Result<Option<Credentials>> {
    let state = State::get().await?;
    Ok(Credentials::get_active_without_refresh(&state.pool)
        .await?
        .filter(|account| {
            if crate::branding::active().id == "mutmc" {
                return account.is_microsoft()
                    && !account.access_token.is_empty();
            }
            account.is_yggdrasil()
                && account.yggdrasil.as_ref().is_some_and(|provider| {
                    crate::ysumc::is_yggdrasil_api_root(&provider.api_root)
                })
        }))
}

/// Ownership is checked against official HTTPS services, independently of
/// saved profile names, offline UUIDs, mirrors and the insecure network option.
pub(crate) async fn verify_premium(account: &Credentials) -> crate::Result<()> {
    if crate::branding::active().id != "mutmc" {
        return Ok(());
    }
    if !account.is_microsoft() {
        return Err(invalid("请使用拥有 Minecraft Java 正版授权的微软账号"));
    }
    static VERIFIED: OnceLock<tokio::sync::Mutex<Option<(Vec<u8>, Instant)>>> =
        OnceLock::new();
    let digest = sha2::Sha256::digest(account.access_token.as_bytes()).to_vec();
    let mut verified = VERIFIED
        .get_or_init(|| tokio::sync::Mutex::new(None))
        .lock()
        .await;
    if verified.as_ref().is_some_and(|(key, at)| {
        key == &digest && at.elapsed() < Duration::from_secs(60)
    }) {
        return Ok(());
    }
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(10))
        .build()?;
    let license_url = format!(
        "https://api.minecraftservices.com/entitlements/license?requestId={}",
        uuid::Uuid::new_v4()
    );
    for (url, license) in [
        (license_url.as_str(), true),
        ("https://api.minecraftservices.com/minecraft/profile", false),
    ] {
        let response = client
            .get(url)
            .bearer_auth(&account.access_token)
            .send()
            .await?;
        if !response.status().is_success() {
            return Err(invalid("正版验证失败，请重新登录微软账号或稍后重试"));
        }
        let mut stream = response.bytes_stream();
        let mut bytes = Vec::new();
        while let Some(chunk) = stream.next().await {
            bytes.extend_from_slice(&chunk?);
            if bytes.len() > 256 * 1024 {
                return Err(invalid("Minecraft 正版验证响应异常"));
            }
        }
        let value: serde_json::Value = serde_json::from_slice(&bytes)?;
        let valid = if license {
            value["items"].as_array().is_some_and(|items| {
                items.iter().any(|item| item["name"] == "game_minecraft")
            })
        } else {
            value["id"]
                .as_str()
                .and_then(|id| uuid::Uuid::parse_str(id).ok())
                == Some(account.offline_profile.id)
        };
        if !valid {
            return Err(invalid(
                "此账号没有有效的 Minecraft Java 正版授权，或登录档案不匹配",
            ));
        }
    }
    *verified = Some((digest, Instant::now()));
    Ok(())
}

pub async fn authorization(url: &str) -> crate::Result<Option<String>> {
    if !is_api_url(url) {
        return Ok(None);
    }
    let Some(mut account) = credentials().await? else {
        if crate::branding::active().id == "mutmc" {
            return Err(invalid("请先登录微软正版账号"));
        }
        return Ok(None);
    };
    let state = State::get().await?;
    account.refresh_inner(&state.pool, false).await?;
    verify_premium(&account).await?;
    if account_scope().await?.as_deref() != Some(account.account_id().as_str())
    {
        return Err(invalid("账号已切换，请重新加载"));
    }
    Ok(Some(format!("Bearer {}", account.access_token)))
}

async fn request(
    url: &str,
    method: Method,
) -> crate::Result<reqwest::Response> {
    if !is_api_url(url) {
        return Err(invalid("Unexpected launcher API URL"));
    }
    let state = State::get().await?;
    let mut account = credentials().await?;
    if crate::branding::active().id == "mutmc" && account.is_none() {
        return Err(invalid("请先登录微软正版账号"));
    }
    let scope = account.as_ref().map(|account| account.account_id());
    // Ignore the optional insecure transport setting for authenticated traffic.
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(20))
        .build()?;
    for retry in 0..2 {
        let target = if std::env::consts::OS == "macos" {
            "darwin"
        } else {
            std::env::consts::OS
        };
        let mut request = client
            .request(method.clone(), url)
            .header("Accept", "application/json")
            .header(
                "X-Axolotl-Platform",
                format!("{target}-{}", std::env::consts::ARCH),
            );
        if let Some(account) = account.as_mut() {
            account.refresh_inner(&state.pool, retry > 0).await?;
            verify_premium(account).await?;
            request = request.bearer_auth(&account.access_token);
        }
        let response = request.send().await?;
        if scope != account_scope().await? {
            return Err(invalid("Launcher account changed; refresh content"));
        }
        if response.status() == reqwest::StatusCode::UNAUTHORIZED
            && account.is_some()
            && retry == 0
        {
            continue;
        }
        return Ok(response);
    }
    Err(invalid("Launcher authentication failed"))
}

pub async fn fetch_text(url: &str) -> crate::Result<String> {
    let response = request(url, Method::GET).await?;
    if !response.status().is_success() {
        return Err(crate::ErrorKind::HttpError {
            status: response.status().as_u16(),
            method: "GET".into(),
            url: url.into(),
        }
        .into());
    }
    let mut stream = response.bytes_stream();
    let mut bytes = Vec::new();
    while let Some(chunk) = stream.next().await {
        let chunk = chunk?;
        if bytes.len() + chunk.len() > 4 * 1024 * 1024 {
            return Err(invalid("Launcher document is too large"));
        }
        bytes.extend_from_slice(&chunk);
    }
    String::from_utf8(bytes)
        .map_err(|_| invalid("Invalid launcher document encoding"))
}

pub async fn document(
    kind: Document,
    version: Option<String>,
    channel: Option<String>,
) -> crate::Result<serde_json::Value> {
    let path = match kind {
        Document::Identity => "identity",
        Document::Announcements => "announcements",
        Document::Releases => "update/releases",
    };
    let mut url =
        Url::parse(&format!("{}/{path}", crate::branding::active().api_base))?;
    for (key, value) in [("version", version), ("channel", channel)] {
        if let Some(value) = value {
            if value.len() > 100 {
                return Err(invalid("Invalid launcher request parameter"));
            }
            url.query_pairs_mut().append_pair(key, &value);
        }
    }
    Ok(serde_json::from_str(&fetch_text(url.as_str()).await?)?)
}

/// Authorize the private pack route before handing a public CDN URL to the
/// downloader. Never forward the account token to that redirect destination.
pub(crate) async fn pack_download(
    url: &str,
) -> crate::Result<(String, Option<(String, String)>)> {
    let pack_prefix = format!("{}/packs/", crate::branding::active().api_base);
    if !is_api_url(url) || !url.starts_with(&pack_prefix) {
        return Ok((url.into(), None));
    }
    let response = request(url, Method::HEAD).await?;
    if response.status().is_redirection() {
        let target = response
            .headers()
            .get(reqwest::header::LOCATION)
            .and_then(|value| value.to_str().ok())
            .ok_or_else(|| invalid("Missing pack redirect"))?;
        let target = Url::parse(url)?.join(target)?;
        if target.scheme() != "https"
            || !target.username().is_empty()
            || target.password().is_some()
        {
            return Err(invalid("Unsafe pack redirect"));
        }
        return Ok((target.to_string(), None));
    }
    if !response.status().is_success() {
        return Err(invalid("This account cannot download this pack"));
    }
    Ok((
        url.into(),
        authorization(url)
            .await?
            .map(|value| ("Authorization".into(), value)),
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn voice_challenges_only_authorize_voice_server_ids() {
        assert_eq!(
            voice_server_id(&"a".repeat(30)),
            Some(format!("ysumc-vc-{}", "a".repeat(30)))
        );
        for bad in ["", "game-server", &"a".repeat(31), &"x".repeat(30)] {
            assert_eq!(voice_server_id(bad), None);
        }
    }

    #[test]
    fn credentials_are_only_sent_to_the_pinned_https_api() {
        assert!(is_api_url("https://skin.ysumc.net/api/launcher/identity"));
        for url in [
            "http://skin.ysumc.net/api/launcher/identity",
            "https://skin.ysumc.net.evil.test/api/launcher/identity",
            "https://evil.test/api/launcher/identity",
            "https://user@skin.ysumc.net/api/launcher/identity",
            "https://skin.ysumc.net:444/api/launcher/identity",
            "https://skin.ysumc.net/releases/file.exe",
            "https://skin.ysumc.net/api/launcher/../../external",
        ] {
            assert!(!is_api_url(url), "{url}");
        }
    }
}
