mod tray;
mod window;
mod notification;
mod error;

mod db;
mod tasks;
mod genres;
mod categories;
mod images;
mod recurrences;
mod reminders;
mod scheduler;

mod datetime;

mod logging;

#[cfg(target_os = "windows")]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_autostart::init(
            tauri_plugin_autostart::MacosLauncher::LaunchAgent,
            Some(vec!["--autostart"])
        ))
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            use tauri::Manager;

            let log_guard = logging::init(app.handle())
                .expect("Failed to initialize logging");

            app.manage(log_guard);
            window::setup_window(app)?;
            db::init_db(app).expect("failed to initialize database");
            db::seed_reference_data(app.handle().clone())
                .expect("failed to seed reference data");
            scheduler::start(app.handle().clone());
            tray::create_tray(app)?;
            notification::setup_notification_handlers(app);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            categories::get_all_categories,
            categories::create_category,
            categories::update_category,
            categories::delete_category,
            genres::get_all_genres,
            genres::create_genre,
            genres::update_genre,
            genres::delete_genre,
            tasks::get_tasks,
            tasks::create_task,
            tasks::delete_task,
            tasks::update_task,
            tasks::complete_task,
            recurrences::get_upcoming_tasks,
            images::get_available_icons,
            images::get_image_path,
            db::seed_reference_data
        ])
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
