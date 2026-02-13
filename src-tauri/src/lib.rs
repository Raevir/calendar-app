mod commands;
mod db;
mod tray;
mod window;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            window::setup_window(app)?;
            db::init_db(app).expect("failed to initialize database");
            tray::create_tray(app)?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::add_sample_task,
            commands::get_all_tasks,
            commands::get_all_categories,
            commands::get_all_genres,
            commands::seed_reference_data,
            commands::create_category,
            commands::create_genre,
            commands::delete_category,
            commands::delete_genre,
            commands::get_available_icons,
            commands::create_task,
            commands::update_task
        ])
        .plugin(tauri_plugin_opener::init())
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
