use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager};
use tracing_appender::{
    non_blocking::WorkerGuard,
    rolling::{RollingFileAppender, Rotation},
};
use tracing_subscriber::{
    fmt,
    layer::SubscriberExt,
    util::SubscriberInitExt,
    EnvFilter,
};

/// Initializes the application's logging system.
///
/// Logs are stored in Tauri's application log directory.
///
/// The returned WorkerGuard must be kept alive for the
/// entire lifetime of the application.
pub fn init(app: &AppHandle) -> Result<WorkerGuard, Box<dyn std::error::Error>> {
    let log_dir = app.path().app_log_dir()?;

    fs::create_dir_all(&log_dir)?;

    let file_appender = RollingFileAppender::builder()
        .rotation(Rotation::DAILY)
        .filename_prefix("app")
        .build(&log_dir)?;

    let (non_blocking, guard) =
        tracing_appender::non_blocking(file_appender);

    tracing_subscriber::registry()
        .with(
            fmt::layer()
                .with_writer(non_blocking)
                .with_ansi(false),
        )
        .with(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("info")),
        )
        .init();

    Ok(guard)
}


// ============================================================
// Log file management
// ============================================================

/// Returns the directory where log files are stored.
#[tauri::command]
pub fn get_log_directory(
    app: AppHandle,
) -> Result<String, String> {
    app.path()
        .app_log_dir()
        .map(|path| path.to_string_lossy().into_owned())
        .map_err(|e| format!("Failed to get log directory: {}", e))
}


#[tauri::command]
pub fn get_log_files(
    app: AppHandle,
) -> Result<Vec<String>, String> {
    let log_dir = app
        .path()
        .app_log_dir()
        .map_err(|e| format!("Failed to get log directory: {}", e))?;

    if !log_dir.exists() {
        return Ok(Vec::new());
    }

    let mut files: Vec<PathBuf> = fs::read_dir(&log_dir)
        .map_err(|e| format!("Failed to read log directory: {}", e))?
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.path())
        .filter(|path| {
            path.is_file()
                && path
                    .file_name()
                    .and_then(|name| name.to_str())
                    .map(|name| name.starts_with("app"))
                    .unwrap_or(false)
        })
        .collect();

    files.sort_by(|a, b| b.cmp(a));

    Ok(files
        .into_iter()
        .filter_map(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .map(String::from)
        })
        .collect())
}


#[tauri::command]
pub fn get_log(
    app: AppHandle,
    file_name: String,
) -> Result<String, String> {
    let log_dir = app
        .path()
        .app_log_dir()
        .map_err(|e| format!("Failed to get log directory: {}", e))?;

    let file_path = log_dir.join(&file_name);

    if file_path.parent() != Some(log_dir.as_path()) {
        return Err("Invalid log file path".to_string());
    }

    if !file_path.exists() {
        return Err(format!("Log file does not exist: {}", file_name));
    }

    fs::read_to_string(&file_path)
        .map_err(|e| format!("Failed to read log file: {}", e))
}