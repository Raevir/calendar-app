use rusqlite::params;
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
    println!("Database location: {}", db_path.display());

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
            due_datetime TEXT,
            completed INTEGER DEFAULT 0,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (category_id) REFERENCES task_categories(id),
            FOREIGN KEY (genre_id) REFERENCES task_genres(id)
        );
        "#,
    )?;

    seed_reference_data(&conn)?;

    Ok(())
}

pub fn seed_reference_data(conn: &Connection) -> Result<(), rusqlite::Error> {
    let categories = [
        ("Main Story", "#ca3500"),
        ("Side Story", "#155dfc"),
        ("Exploration", "#4caf50"),
        ("Leisure", "#6a0dad"),
        ("Combat", "#dc143c"),
        ("Other", "#9e9e9e"),
        ("Version", "#ffd700"),
    ];

    for (name, color) in categories {
        conn.execute(
            "INSERT OR IGNORE INTO task_categories (name, color)
             VALUES (?1, ?2)",
            params![name, color],
        )?;
    }

    let genres = [
        ("1.png", "AK", "#3c77d6"),
        ("2.png", "AKE", "#cdc4b5"),
        ("3.png", "GI", "#fbfbfb"),
        ("4.png", "HSR", "#c07a9f"),
        ("5.png", "ZZZ", "#fed866"),
    ];

    for (icon, name, color) in genres {
        conn.execute(
            "INSERT OR IGNORE INTO task_genres (icon, name, color)
             VALUES (?1, ?2, ?3)",
            params![icon, name, color],
        )?;
    }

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
