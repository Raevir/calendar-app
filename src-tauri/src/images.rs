use std::fs;
use base64::{Engine as _, engine::general_purpose};
use uuid::Uuid;
use tauri::Manager;

pub fn save_background_image(app: &tauri::AppHandle, image_data: &str, task_id: &i64) -> Result<String, String> {
    let base_dir = if cfg!(debug_assertions) {
        std::env::current_dir()
            .map_err(|e| e.to_string())?
            .join("images")
    } else {
        app.path()
            .app_data_dir()
            .map_err(|e| format!("Failed to get app data directory: {}", e))?
            .join("images")
    };

    fs::create_dir_all(&base_dir).map_err(|e| e.to_string())?;

    let image_parts: Vec<&str> = image_data.split(',').collect();
    if image_parts.len() != 2 {
        return Err("Invalid image data format".to_string());
    }

    let base64_data = image_parts[1];
    
    let image_bytes = general_purpose::STANDARD
        .decode(base64_data)
        .map_err(|e| format!("Failed to decode base64: {}", e))?;

    let timestamp = chrono::Utc::now().timestamp();
    let uuid = Uuid::new_v4();
    let filename = format!("{}_{}_{}.png", task_id, timestamp, uuid);
    let file_path = base_dir.join(&filename);

    fs::write(&file_path, image_bytes).map_err(|e| e.to_string())?;

    Ok(format!("images/{}", filename))
}

pub fn delete_task_image(app: tauri::AppHandle, image_path: String) -> Result<(), String> {
    let base_dir = if cfg!(debug_assertions) {
        std::env::current_dir()
            .map_err(|e| e.to_string())?
            .join("images")
    } else {
        app.path()
            .app_data_dir()
            .map_err(|e| format!("Failed to get app data directory: {}", e))?
            .join("images")
    };

    let full_path = base_dir.join(&image_path);
    
    if full_path.exists() {
        fs::remove_file(full_path).map_err(|e| e.to_string())?;
    }
    
    Ok(())
}