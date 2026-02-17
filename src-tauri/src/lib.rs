mod commands;
mod datetime;
mod notification;
mod db;
mod tray;
mod window;

#[cfg(target_os = "windows")]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            window::setup_window(app)?;
            db::init_db(app).expect("failed to initialize database");
            tray::create_tray(app)?;
            let app_handle = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                if let Err(e) = notification::check_and_notify_due_tasks(&app_handle) {
                    eprintln!("Failed to check due tasks: {}", e);
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_available_icons,
            commands::get_all_categories,
            commands::create_category,
            commands::delete_category,
            commands::get_all_genres,
            commands::create_genre,
            commands::delete_genre,
            commands::get_all_tasks,
            commands::create_task,
            commands::delete_task,
            commands::update_task
        ])
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
