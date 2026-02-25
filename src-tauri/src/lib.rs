mod commands;
mod datetime;
mod notification;
mod db;
mod tray;
mod window;
mod images;

#[cfg(target_os = "windows")]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"])
        ))
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            window::setup_window(app)?;
            db::init_db(app).expect("failed to initialize database");
            tray::create_tray(app)?;
            notification::setup_notification_handlers(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_available_icons,
            commands::get_all_categories,
            commands::create_category,
            commands::delete_category,
            commands::get_all_genres,
            commands::create_genre,
            commands::update_genre,
            commands::delete_genre,
            commands::get_all_tasks,
            commands::get_tasks,
            commands::create_task,
            commands::delete_task,
            commands::update_task,
            commands::get_image_path
        ])
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
