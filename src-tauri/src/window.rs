use tauri::Manager;

pub fn setup_window(app: &tauri::App) -> tauri::Result<()> {
    let main_window = app.get_webview_window("main").unwrap();
    let window_clone = main_window.clone();
    main_window.on_window_event(move |event| {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
            api.prevent_close();
            let _ = window_clone.hide();
        }
    });
    
    Ok(())
}