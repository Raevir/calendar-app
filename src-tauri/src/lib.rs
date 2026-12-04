//! The desktop app: a window around the web app (all data lives in Supabase), plus what only a
//! desktop app can do:
//! - start with Windows (autostart plugin; started hidden, in the tray);
//! - keep running in the tray when the window is closed;
//! - show native notifications (the web app sends them through the notification plugin).
//!
//! Recurring tasks and reminders are worked out on the server (supabase/functions/tick); the
//! app shows the reminders it receives while running (src/components/features/DesktopNotifications.tsx).

mod logging;
mod tray;
mod window;

/// Passed by the autostart plugin when Windows starts the app.
const AUTOSTART_ARG: &str = "--autostart";

#[cfg(target_os = "windows")]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec![AUTOSTART_ARG]),
        ))
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            use tauri::Manager;

            let log_guard = logging::init(app.handle()).expect("Failed to initialize logging");
            app.manage(log_guard);

            let started_with_windows = std::env::args().any(|arg| arg == AUTOSTART_ARG);
            window::setup_window(app, started_with_windows)?;
            tray::create_tray(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
