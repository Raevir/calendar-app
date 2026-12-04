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

        -- Due-soon reminders already sent (see reminders.rs). Keyed by the due time they were
        -- sent for, so moving a task's due time starts its reminders over.
        CREATE TABLE IF NOT EXISTS task_reminders (
            task_id INTEGER NOT NULL,
            due_datetime TEXT NOT NULL,
            threshold_hours INTEGER NOT NULL,
            sent_at TEXT NOT NULL,
            PRIMARY KEY (task_id, due_datetime, threshold_hours)
        );
        "#,
    )?;

    Ok(())
}

#[tauri::command]
pub fn seed_reference_data(app: tauri::AppHandle) -> Result<(), String> {
    let conn = get_db_conn(&app);
    let categories = [
        ("Main Story", "#ca3500"),
        ("Side Story", "#155dfc"),
        ("Exploration", "#4caf50"),
        ("Leisure", "#6a0dad"),
        ("Combat", "#dc143c"),
        ("Version", "#ffd700"),
        ("Banner", "#1cd38d"),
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
        ("ak.png", "AK",  r##"["#0FBAE5", "#5E4A3E", "#43B3D2", "#243C5C", "#55959C", "#FDF1DB"]"##),
        ("ake.webp", "AKE", r##"["#E8E100", "#DFD8C4", "#B9B19A", "#A5C2D9", "#3B3431"]"##),
        ("gi.webp", "GI",  r##"["#F9F9F4", "#E3E9D2", "#1347A4", "#0A1342", "#F6E06D", "#FBCEC1"]"##),
        ("hsr.png", "HSR", r##"["#FFFFFF", "#E7C5D9", "#77EBFB", "#C15ED4", "#62CCFF"]"##),
        ("zzz.png", "ZZZ", r##"["#F58A27", "#E1E8E9", "#AABAC1", "#F7C93F", "#2C3E25"]"##),
        ("nte.png", "NTE",  r##"["#1B1C22", "#8D92A1", "#3B5291", "#99B4D1", "#EAEAEA", "#F2D7C5"]"##),
        ("ww.webp", "WW",  r##"["#1B1C22", "#8D92A1", "#3B5291", "#99B4D1", "#EAEAEA", "#F2D7C5"]"##)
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
