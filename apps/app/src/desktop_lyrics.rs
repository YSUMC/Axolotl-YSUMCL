use tauri::{Manager, Webview, WebviewUrl, WebviewWindowBuilder};

const LABEL: &str = "desktop-lyrics";

pub fn close(app: &tauri::AppHandle) -> tauri::Result<()> {
    if let Some(overlay) = app.get_webview_window(LABEL) {
        overlay.destroy()?;
    }
    Ok(())
}

/// Only the launcher can create this local, non-activating window. The
/// embedded site cannot choose a URL, a window label or native capabilities.
#[tauri::command]
pub async fn desktop_lyrics(
    webview: Webview,
    enabled: bool,
    locked: bool,
    expanded: bool,
    blur: Option<u8>,
) -> Result<(), String> {
    if webview.label() != "main"
        || webview.config().identifier != "net.ysumc.launcher"
    {
        return Err("Desktop lyrics unavailable".into());
    }
    update(
        webview.app_handle(),
        enabled,
        locked,
        expanded,
        blur.unwrap_or(0),
    )
    .map_err(|e| e.to_string())
}

fn update(
    app: &tauri::AppHandle,
    enabled: bool,
    locked: bool,
    expanded: bool,
    blur: u8,
) -> tauri::Result<()> {
    if !enabled {
        return close(app);
    }
    let overlay = if let Some(window) = app.get_webview_window(LABEL) {
        window
    } else {
        let Some(main) = app.get_webview_window("main") else {
            return Ok(());
        };
        let source = main.url()?;
        let mut builder = WebviewWindowBuilder::new(
            app,
            LABEL,
            WebviewUrl::App("lyrics.html".into()),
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
        .inner_size(800.0, 208.0)
        .on_navigation(move |url| {
            url.scheme() == source.scheme()
                && url.host_str() == source.host_str()
                && url.port() == source.port()
                && url.path() == "/lyrics.html"
        });
        if let Some(monitor) = main.current_monitor()? {
            let scale = monitor.scale_factor();
            let area = monitor.work_area();
            let size = area.size.to_logical::<f64>(scale);
            let pos = area.position.to_logical::<f64>(scale);
            let width = (size.width - 32.0).clamp(300.0, 960.0);
            builder = builder.inner_size(width, 208.0).position(
                pos.x + (size.width - width) / 2.0,
                pos.y + (size.height - 240.0).max(0.0),
            );
        }
        builder.build()?
    };
    let panel_open = expanded && !locked;
    // Native backdrops cover the whole window. Keep them off the empty space
    // above the lyrics while the settings panel is open.
    let frosted = matches!(blur, 1 | 2) && !panel_open;
    // Leave the lyric baseline in place when the settings panel opens above it.
    // A permanently tall transparent webview would intercept game clicks.
    if let Some(monitor) = overlay.current_monitor()? {
        let scale = overlay.scale_factor()?;
        let work = monitor.work_area();
        let size = overlay.outer_size()?;
        let pos = overlay.outer_position()?;
        let logical = if panel_open {
            480.0
        } else if frosted {
            152.0
        } else {
            208.0
        };
        let height = ((logical * scale).round() as u32).min(work.size.height);
        if height != size.height {
            let bottom = pos.y + size.height as i32;
            let top = (bottom - height as i32).clamp(
                work.position.y,
                work.position.y + (work.size.height - height) as i32,
            );
            overlay.set_size(tauri::PhysicalSize::new(size.width, height))?;
            overlay.set_position(tauri::PhysicalPosition::new(pos.x, top))?;
        }
    }
    #[cfg(windows)]
    {
        use tauri::window::{Effect, EffectsBuilder};
        let effects = frosted.then(|| {
            let effect = if blur == 1 {
                Effect::Blur
            } else {
                Effect::Acrylic
            };
            EffectsBuilder::new().effect(effect).build()
        });
        overlay.set_effects(effects)?;
    }
    overlay.set_ignore_cursor_events(locked)
}

#[cfg(all(test, windows))]
mod tests {
    use super::*;
    use std::time::{Duration, Instant};
    use tauri::webview::PageLoadEvent;

    #[test]
    #[ignore = "requires Windows WebView2 and the desktop frontend on localhost:5201"]
    fn backdrop_fits_only_the_collapsed_lyric_bar() {
        let mut context = tauri::tauri_build_context!();
        context.config_mut().app.windows.clear();
        let app = tauri::Builder::default()
            .any_thread()
            .invoke_handler(tauri::generate_handler![crate::desktop_lyrics::desktop_lyrics])
            .on_page_load(|view, load| {
                if view.label() != "main" || !matches!(load.event(), PageLoadEvent::Finished) {
                    return;
                }
                let main = view.clone();
                let app = view.app_handle().clone();
                std::thread::spawn(move || {
                    for (level, expanded, expected) in [
                        (1,false,152.0), (1,true,480.0), (2,false,152.0),
                        (0,false,208.0), (0,false,0.0),
                    ] {
                        let enabled = expected > 0.0;
                        main.eval(format!(
                            "window.__TAURI_INTERNALS__.invoke('desktop_lyrics', {{enabled:{enabled}, locked:false, expanded:{expanded}, blur:{level}}})"
                        )).unwrap();
                        let start = Instant::now();
                        loop {
                            let window = app.get_webview_window(LABEL);
                            let matches = match window {
                                None => !enabled,
                                Some(w) => w.outer_size().ok().zip(w.scale_factor().ok()).is_some_and(|(size,scale)| {
                                    (f64::from(size.height) - expected * scale).abs() < 1.0
                                }),
                            };
                            if matches { break; }
                            if start.elapsed() > Duration::from_secs(10) {
                                eprintln!("Lyrics height did not reach {expected}");
                                app.exit(1);
                                return;
                            }
                            std::thread::sleep(Duration::from_millis(60));
                        }
                    }
                    app.exit(0);
                });
            })
            .setup(|app| {
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("lyrics.html".into())).visible(false).build()?;
                Ok(())
            })
            .build(context).unwrap();
        assert_eq!(app.run_return(|_, _| {}), 0);
    }
}
