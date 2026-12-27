use tauri::{Manager, Webview};

/// Only the local launcher may prove a voice challenge. The cross-origin
/// iframe never receives an access token or permission to call native IPC.
#[tauri::command]
pub async fn voice_lobby(
    webview: Webview,
    account_id: String,
    nonce: String,
) -> Result<bool, String> {
    if webview.label() != "main"
        || webview.config().identifier != "net.ysumc.launcher"
    {
        return Err("Voice lobby is unavailable in this webview".into());
    }
    tokio::time::timeout(
        std::time::Duration::from_secs(8),
        theseus::launcher_site::join_voice(&account_id, &nonce),
    )
    .await
    .map_err(|_| "Voice verification timed out".to_string())?
    .map_err(|_| "Voice verification failed".to_string())
}
