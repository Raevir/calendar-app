use std::{fs, path::PathBuf};
use tauri::Manager;

use rusqlite::Connection;

fn db_path_from_dir(dir: PathBuf) -> PathBuf {
    dir.join("calendar.sqlite")
}

pub fn init_db(app: &tauri::App) -> Result<(), rusqlite::Error> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .expect("failed to resolve app data directory");

    fs::create_dir_all(&app_data_dir).expect("failed to create app data directory");

    let db_path = db_path_from_dir(app_data_dir);

    let conn = Connection::open(db_path)?;

    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS task_categories (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL UNIQUE,
            color TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS task_genres (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            icon TEXT,
            name TEXT NOT NULL UNIQUE,
            color TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category_id INTEGER,
            genre_id INTEGER,
            title TEXT NOT NULL,
            description TEXT,
            due_date TEXT,
            completed_date TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (category_id) REFERENCES task_categories(id),
            FOREIGN KEY (genre_id) REFERENCES task_genres(id)
        );
        "#,
    )?;

    Ok(())
}

pub fn get_db_path(app: &tauri::AppHandle) -> PathBuf {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .expect("failed to resolve app data directory");

    fs::create_dir_all(&app_data_dir).expect("failed to create app data directory");

    db_path_from_dir(app_data_dir)
}
