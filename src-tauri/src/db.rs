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
            colors TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category_id INTEGER,
            genre_id INTEGER,
            title TEXT NOT NULL,
            description TEXT,
            due_datetime TEXT,
            recurrence_type TEXT,
            recurrence_value INTEGER,
            background_image TEXT,
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (category_id) REFERENCES task_categories(id),
            FOREIGN KEY (genre_id) REFERENCES task_genres(id)
        );
        "#,
    )?;

    Ok(())
}

#[tauri::command]
pub fn seed_reference_data(app: tauri::AppHandle) -> Result<(), String> {
    let conn = get_db_conn(&app);
    let categories = [
        ("Work", "#2563eb"),
        ("Personal", "#8b5cf6"),
        ("Household", "#14b8a6"),
        ("Errands", "#f97316"),
        ("Health", "#22c55e"),
        ("Learning", "#eab308"),
        ("Leisure", "#ec4899"),
        ("Other", "#9e9e9e"),
    ];

    let category_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM task_categories", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;

    if category_count == 0 {
        for (name, color) in categories {
            conn.execute(
                "INSERT OR IGNORE INTO task_categories (name, color)
                 VALUES (?1, ?2)",
                params![name, color],
            ).map_err(|e| e.to_string())?;
        }
    }

    let genres = [
        ("reading.svg", "Reading", r##"["#2563eb", "#93c5fd", "#dbeafe"]"##),
        ("writing.svg", "Writing", r##"["#7c3aed", "#c4b5fd", "#ede9fe"]"##),
        ("fitness.svg", "Fitness", r##"["#ea580c", "#fdba74", "#ffedd5"]"##),
        ("cooking.svg", "Cooking", r##"["#dc2626", "#fca5a5", "#fee2e2"]"##),
        ("gardening.svg", "Gardening", r##"["#16a34a", "#86efac", "#dcfce7"]"##),
        ("crafts.svg", "Crafts", r##"["#0891b2", "#67e8f9", "#cffafe"]"##),
    ];

    let genre_count: i64 = conn
        .query_row("SELECT COUNT(*) FROM task_genres", [], |row| row.get(0))
        .map_err(|e| e.to_string())?;

    if genre_count == 0 {
        for (icon, name, colors) in genres {
            conn.execute(
                "INSERT OR IGNORE INTO task_genres (icon, name, colors)
                 VALUES (?1, ?2, ?3)",
                params![icon, name, colors],
            ).map_err(|e| e.to_string())?;
        }
    }

    Ok(())
}

pub fn get_db_conn(app: &tauri::AppHandle) -> Connection {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .expect("failed to resolve app data directory");

    fs::create_dir_all(&app_data_dir).expect("failed to create app data directory");

    let db_path = db_path_from_dir(app_data_dir);

    Connection::open(db_path).expect("failed to open database")
}
