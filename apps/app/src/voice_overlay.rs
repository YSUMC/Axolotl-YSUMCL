use serde::{Deserialize, Serialize};
use std::{
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{
    AppHandle, Manager, Webview, WebviewUrl, WebviewWindow,
    WebviewWindowBuilder, ipc::Channel,
};
use tokio::sync::Notify;

const LABEL: &str = "voice-overlay";
const TIMEOUT: Duration = Duration::from_secs(15);

#[derive(Clone, Deserialize, Serialize, PartialEq)]
struct Member {
    id: u16,
    name: String,
    speaking: bool,
    muted: bool,
}

#[derive(Clone, Copy, Deserialize, Serialize, PartialEq)]
struct Placement {
    x: u8,
    y: u8,
}

impl Default for Placement {
    fn default() -> Self {
        Self { x: 2, y: 50 }
    }
}

#[derive(Clone, Deserialize, Serialize, PartialEq)]
pub struct Roster {
    #[serde(default)]
    placement: Placement,
    members: Vec<Member>,
    extra: u16,
}

#[derive(Default)]
struct State {
    roster: Option<Roster>,
    received: Option<Instant>,
    updates: Option<Channel<Roster>>,
}

#[derive(Default)]
struct Overlay {
    state: Mutex<State>,
    changed: Notify,
}

pub fn init(app: &AppHandle) {
    if app.config().identifier == "net.ysumc.launcher" {
        app.manage(Overlay::default());
        tauri::async_runtime::spawn(follow_roster(app.clone()));
    }
}

pub fn clear(app: &AppHandle) {
    if let Some(overlay) = app.try_state::<Overlay>() {
        *overlay.state.lock().unwrap() = State::default();
        overlay.changed.notify_one();
    }
}

#[cfg(test)]
fn connected(app: &AppHandle) -> bool {
    app.try_state::<Overlay>().is_some_and(|overlay| {
        overlay
            .state
            .lock()
            .unwrap()
            .received
            .is_some_and(|t| t.elapsed() < TIMEOUT)
    })
}

// Both commands are app-level. The remote iframe has neither the required
// local webview label nor an IPC capability.
#[tauri::command]
pub fn voice_overlay(
    webview: Webview,
    roster: Option<Roster>,
) -> Result<(), String> {
    if webview.label() != "main"
        || webview.config().identifier != "net.ysumc.launcher"
    {
        return Err("Voice overlay unavailable".into());
    }
    if roster.as_ref().is_some_and(|r| {
        r.placement.x > 100
            || r.placement.y > 100
            || r.members.len() > 6
            || r.members.iter().any(|m| m.name.len() > 256 || m.id == 0)
    }) {
        return Err("Invalid voice roster".into());
    }
    let overlay = webview.state::<Overlay>();
    let mut state = overlay.state.lock().unwrap();
    state.received = roster.as_ref().map(|_| Instant::now());
    if state.roster != roster {
        state.roster = roster;
        if let (Some(updates), Some(frame)) = (&state.updates, &state.roster) {
            updates.send(frame.clone()).map_err(|e| e.to_string())?;
        }
    }
    overlay.changed.notify_one();
    Ok(())
}

#[tauri::command]
pub fn voice_overlay_subscribe(
    webview: Webview,
    updates: Channel<Roster>,
) -> Result<(), String> {
    if webview.label() != LABEL
        || webview.config().identifier != "net.ysumc.launcher"
    {
        return Err("Voice overlay unavailable".into());
    }
    let overlay = webview.state::<Overlay>();
    let mut state = overlay.state.lock().unwrap();
    if let Some(frame) = &state.roster {
        updates.send(frame.clone()).map_err(|e| e.to_string())?;
    }
    state.updates = Some(updates);
    Ok(())
}

fn create(app: &AppHandle) -> tauri::Result<WebviewWindow> {
    let main = app
        .get_webview_window("main")
        .ok_or(tauri::Error::WindowNotFound)?;
    let source = main.url()?;
    let overlay = WebviewWindowBuilder::new(
        app,
        LABEL,
        WebviewUrl::App("voice-overlay.html".into()),
    )
    .title("YSUMCL")
    .visible(false)
    .decorations(false)
    .transparent(true)
    .shadow(false)
    .focusable(false)
    .focused(false)
    .skip_taskbar(true)
    .always_on_top(true)
    .resizable(false)
    .inner_size(220.0, 268.0)
    .on_navigation(move |url| {
        url.scheme() == source.scheme()
            && url.host_str() == source.host_str()
            && url.port() == source.port()
            && url.path() == "/voice-overlay.html"
    })
    .build()?;
    if let Err(err) = overlay.set_ignore_cursor_events(true) {
        let _ = overlay.destroy();
        return Err(err);
    }
    Ok(overlay)
}

fn position(
    area: &tauri::PhysicalRect<i32, u32>,
    scale: f64,
    placement: Placement,
) -> (tauri::PhysicalPosition<i32>, tauri::PhysicalSize<u32>) {
    let width = ((220.0 * scale).round() as u32).min(area.size.width);
    let height = ((268.0 * scale).round() as u32).min(area.size.height);
    let offset = |space: u32, percent: u8| {
        (f64::from(space) * f64::from(percent) / 100.0).round() as i32
    };
    (
        tauri::PhysicalPosition::new(
            area.position.x + offset(area.size.width - width, placement.x),
            area.position.y + offset(area.size.height - height, placement.y),
        ),
        tauri::PhysicalSize::new(width, height),
    )
}

fn sync_window(
    app: &AppHandle,
    active: bool,
    placement: Option<Placement>,
) -> tauri::Result<()> {
    let window = app.get_webview_window(LABEL);
    if !active {
        if let Some(w) = window {
            app.state::<Overlay>().state.lock().unwrap().updates = None;
            w.destroy()?;
        }
        return Ok(());
    }
    // Retain the webview between speakers, without leaving an empty window visible.
    let Some(placement) = placement else {
        if let Some(w) = window
            && w.is_visible()?
        {
            w.hide()?;
        }
        return Ok(());
    };
    let Some(monitor) = app.primary_monitor()? else {
        return Ok(());
    };
    let w = match window {
        Some(w) => w,
        None => create(app)?,
    };
    let (pos, size) =
        position(monitor.work_area(), monitor.scale_factor(), placement);
    if w.outer_position()? != pos {
        w.set_position(pos)?;
    }
    if w.outer_size()? != size {
        w.set_size(size)?;
    }
    if !w.is_visible()? {
        w.show()?;
    }
    Ok(())
}

async fn follow_roster(app: AppHandle) {
    let overlay = app.state::<Overlay>();
    loop {
        let (deadline, placement) = {
            let mut state = overlay.state.lock().unwrap();
            if state.received.is_some_and(|t| t.elapsed() >= TIMEOUT) {
                *state = State::default();
            }
            (
                state.received.map(|t| t + TIMEOUT),
                state
                    .roster
                    .as_ref()
                    .filter(|r| !r.members.is_empty())
                    .map(|r| r.placement),
            )
        };
        if let Err(error) = sync_window(&app, deadline.is_some(), placement) {
            tracing::warn!(%error, "Could not update voice overlay");
        }
        // The roster heartbeat also refreshes display geometry after DPI or monitor changes.
        if let Some(deadline) = deadline {
            let _ = tokio::time::timeout_at(
                deadline.into(),
                overlay.changed.notified(),
            )
            .await;
        } else {
            overlay.changed.notified().await;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicBool, Ordering};

    #[test]
    fn keeps_the_overlay_in_the_scaled_work_area() {
        let area = tauri::PhysicalRect {
            position: tauri::PhysicalPosition::new(-1920, 130),
            size: tauri::PhysicalSize::new(1600, 900),
        };
        let (pos, size) = position(&area, 1.5, Placement::default());
        assert_eq!((pos.x, pos.y), (-1895, 379));
        assert_eq!((size.width, size.height), (330, 402));
        let (start, _) = position(&area, 1.5, Placement { x: 0, y: 0 });
        assert_eq!(start, area.position);
        let (end, _) = position(&area, 1.5, Placement { x: 100, y: 100 });
        assert_eq!((end.x, end.y), (-650, 628));
    }

    #[derive(Default)]
    struct Rendered(AtomicBool);

    #[tauri::command]
    fn probe_complete(webview: Webview) {
        use windows::Win32::UI::WindowsAndMessaging::{
            GWL_EXSTYLE, GetWindowLongW, WS_EX_TRANSPARENT,
        };

        let handle = webview.app_handle();
        let Some(window) = handle.get_webview_window(LABEL) else {
            return;
        };
        let style =
            unsafe { GetWindowLongW(window.hwnd().unwrap(), GWL_EXSTYLE) };
        if webview.label() == LABEL
            && style as u32 & WS_EX_TRANSPARENT.0 != 0
            && connected(handle)
        {
            handle.state::<Rendered>().0.store(true, Ordering::Release);
        }
    }

    /// Run with the local Vite server from app:dev. No account, game or microphone is needed.
    #[test]
    #[ignore = "requires Windows WebView2 and the desktop frontend on localhost:5201"]
    fn global_overlay_follows_the_roster_without_a_game() {
        use tauri::webview::PageLoadEvent;

        let mut context = tauri::tauri_build_context!();
        context.config_mut().app.windows.clear();
        let app = tauri::Builder::default()
            .any_thread()
            .manage(Rendered::default())
            .invoke_handler(tauri::generate_handler![
                crate::voice_overlay::voice_overlay,
                crate::voice_overlay::voice_overlay_subscribe,
                probe_complete,
            ])
            .on_page_load(|view, load| {
                if !matches!(load.event(), PageLoadEvent::Finished) {
                    return;
                }
                if view.label() == "main" {
                    view.eval(
                        r#"window.__TAURI_INTERNALS__.invoke('voice_overlay', {
                            roster: {members: [{id: 1, name: 'OverlayTest', speaking: true, muted: false}], extra: 0}
                        })"#,
                    ).unwrap();
                } else if view.label() == LABEL {
                    // The publisher command must reject the overlay itself.
                    view.eval(
                        r#"const verify = setInterval(() => {
                            if (document.querySelector('bdi')?.textContent !== 'OverlayTest') return
                            clearInterval(verify)
                            window.__TAURI_INTERNALS__.invoke('voice_overlay', {roster: null})
                                .catch(() => window.__TAURI_INTERNALS__.invoke('probe_complete'))
                        }, 50)"#,
                    ).unwrap();
                }
            })
            .setup(|app| {
                init(app.handle());
                // The main test webview loads the local renderer too, avoiding
                // all regular launcher initialization and account services.
                WebviewWindowBuilder::new(
                    app, "main", WebviewUrl::App("voice-overlay.html".into()),
                )
                .visible(false)
                .build()?;
                let handle = app.handle().clone();
                std::thread::spawn(move || {
                    let start = Instant::now();
                    let mut step = 0;
                    while start.elapsed() < Duration::from_secs(25) {
                        let window = handle.get_webview_window(LABEL);
                        let visible = window.as_ref().is_some_and(|w| w.is_visible().unwrap_or(false));
                        let next = match step {
                            0 if visible && handle.state::<Rendered>().0.load(Ordering::Acquire) => {
                                "{members: [], extra: 0}"
                            }
                            1 if !visible && window.is_some() && connected(&handle) => {
                                "{members: [{id: 2, name: 'Second', speaking: true, muted: false}], extra: 0, placement: {x: 100, y: 0}}"
                            }
                            2 if visible => {
                                let monitor = handle.primary_monitor().unwrap().unwrap();
                                let (expected, _) = position(monitor.work_area(), monitor.scale_factor(), Placement { x: 100, y: 0 });
                                assert_eq!(window.unwrap().outer_position().unwrap(), expected);
                                "null"
                            }
                            3 if window.is_none() && !connected(&handle) => {
                                handle.exit(0);
                                return;
                            }
                            _ => {
                                std::thread::sleep(Duration::from_millis(100));
                                continue;
                            }
                        };
                        let main = handle.get_webview_window("main").unwrap();
                        main.eval(format!("window.__TAURI_INTERNALS__.invoke('voice_overlay', {{roster: {next}}})")).unwrap();
                        step += 1;
                    }
                    eprintln!("global voice overlay probe failed at step {step}");
                    handle.exit(1);
                });
                Ok(())
            })
            .build(context)
            .unwrap();
        assert_eq!(app.run_return(|_, _| {}), 0);
    }
}
