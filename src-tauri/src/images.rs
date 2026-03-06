use std::fs;
use base64::{Engine as _, engine::general_purpose};
use uuid::Uuid;
use tauri::Manager;

#[tauri::command]
pub fn get_available_icons(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let mut icons = Vec::new();
    let prod_path = tauri::Manager::path(&app)
        .app_data_dir()
        .map_err(|e: tauri::Error| e.to_string())?
        .join("icons");

    println!("Production mode: reading icons from {:?}", prod_path);

    if prod_path.exists() {
        if let Ok(entries) = std::fs::read_dir(prod_path) {
            for entry in entries.flatten() {
                if let Some(ext) = entry.path().extension() {
                    if ext == "png" || ext == "svg" || ext == "ico" {
                        if let Some(name) = entry.file_name().to_str() {
                            icons.push(name.to_string());
                        }
                    }
                }
            }
        }
    }

    Ok(icons)
}

#[tauri::command]
pub fn get_image_path(app: tauri::AppHandle, image_path: String) -> Result<String, String> {
    let base_dir = app
            .path()
            .app_data_dir()
            .map_err(|e| format!("Failed to get app data directory: {}", e))?;

    let full_path = base_dir.join(&image_path);

    if !full_path.exists() {
        println!("NOT EXIST {}", full_path.display());
        return Err("Image not found".to_string());
    }
    println!("EXIST {}", full_path.display());

    #[cfg(target_os = "windows")]
    {
        Ok(full_path.to_string_lossy().to_string())
    }
}


pub fn save_background_image(app: &tauri::AppHandle, image_data: &str, task_id: &i64) -> Result<String, String> {
    let base_dir = app
            .path()
            .app_data_dir()
            .map_err(|e| format!("Failed to get app data directory: {}", e))?
            .join("images");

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
