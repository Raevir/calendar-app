// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

use crate::db;
use rusqlite::{params, Connection};
use std::path::PathBuf;
use serde::{Deserialize, Serialize};

#[derive(Serialize)]
pub struct TaskCategory {
    pub id: i64,
    pub name: String,
    pub color: String,
}

#[derive(Serialize)]
pub struct TaskGenre {
    pub id: i64,
    pub icon: Option<String>,
    pub name: String,
    pub color: String,
}

#[derive(Serialize)]
pub struct Task {
    pub id: i64,
    pub category: Option<TaskCategory>,
    pub genre: Option<TaskGenre>,
    pub title: String,
    pub description: Option<String>,
    pub due_date: Option<String>,
    pub completed_date: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateTaskDto {
    pub title: String,
    pub description: Option<String>,
    pub due_date: Option<String>,
    pub category_id: Option<i64>,
    pub genre_id: Option<i64>,
}

// For updating - exactly like TypeScript's Partial<Task> but with IDs
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateTaskDto {
    pub id: i64,
    pub title: Option<String>,
    pub description: Option<String>,
    pub due_date: Option<String>,
    pub completed_date: Option<String>,
    pub category_id: Option<i64>,
    pub genre_id: Option<i64>,
    pub created_at: Option<String>,
}

#[tauri::command]
pub fn add_sample_task(app: tauri::AppHandle) -> Result<(), String> {
    let db_path = db::get_db_path(&app);

    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    conn.execute(
        "INSERT INTO tasks (title, description, category_id, genre_id)
         VALUES (?1, ?2, ?3, ?4)",
        params![
            "Sample 2 task",
            Some("This is a sample 2 calendar task."),
            1,
            1
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn seed_reference_data(app: tauri::AppHandle) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    // A few example categories.
    let categories = [
        ("Exploration", "#4CAF50"),
        ("Main Story", "#FFB347"),
        ("Side Story", "#87CEEB"),
        ("Combat", "#DC143C"),
        ("Events", "#6A0DAD"),
        ("Other", "#9E9E9E")
    ];

    for (name, color) in categories {
        conn.execute(
            "INSERT OR IGNORE INTO task_categories (name, color)
             VALUES (?1, ?2)",
            params![name, color],
        )
        .map_err(|e| e.to_string())?;
    }

    // A few example genres.
    let genres = [
        ("ak.png", "AK", "#3c77d6"),
        ("ake.png", "AKE", "#cdc4b5"),
        ("gi.png", "GI", "#fbfbfb"),
        ("hsr.png", "HSR", "#c07a9f"),
        ("zzz.png", "ZZZ", "#fed866"),
        ("ww.png", "WW", "#524f59")
    ];

    for (icon, name, color) in genres {
        conn.execute(
            "INSERT OR IGNORE INTO task_genres (icon, name, color)
             VALUES (?1, ?2, ?3)",
            params![icon, name, color],
        )
        .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub fn get_all_tasks(app: tauri::AppHandle) -> Result<Vec<Task>, String> {
    let db_path = db::get_db_path(&app);

    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            r#"
            SELECT
                t.id,
                t.title,
                t.description,
                t.due_date,
                t.completed_date,
                t.created_at,
                c.id,
                c.name,
                c.color,
                g.id,
                g.icon,
                g.name,
                g.color
            FROM tasks t
            LEFT JOIN task_categories c ON t.category_id = c.id
            LEFT JOIN task_genres g ON t.genre_id = g.id
            ORDER BY t.due_date IS NULL, t.due_date, t.created_at
            "#,
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            let category_id: Option<i64> = row.get(6)?;
            let category = match category_id {
                Some(id) => Some(TaskCategory {
                    id,
                    name: row.get(7)?,
                    color: row.get(8)?,
                }),
                None => None,
            };

            let genre_id: Option<i64> = row.get(9)?;
            let genre = match genre_id {
                Some(id) => Some(TaskGenre {
                    id,
                    icon: row.get(10)?,
                    name: row.get(11)?,
                    color: row.get(12)?,
                }),
                None => None,
            };

            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_date: row.get(3)?,
                completed_date: row.get(4)?,
                created_at: row.get(5)?,
                category,
                genre,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut tasks = Vec::new();
    for task_result in rows {
        tasks.push(task_result.map_err(|e| e.to_string())?);
    }

    Ok(tasks)
}

#[tauri::command]
pub fn get_all_categories(app: tauri::AppHandle) -> Result<Vec<TaskCategory>, String> {
    let db_path = db::get_db_path(&app);

    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, name, color
             FROM task_categories",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(TaskCategory {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?
            })
        })
        .map_err(|e| e.to_string())?;

    let mut tasks_categories = Vec::new();
    for task_categories_result in rows {
        tasks_categories.push(task_categories_result.map_err(|e| e.to_string())?);
    }

    Ok(tasks_categories)
}

#[tauri::command]
pub fn get_all_genres(app: tauri::AppHandle) -> Result<Vec<TaskGenre>, String> {
    let db_path = db::get_db_path(&app);

    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, icon, name, color
             FROM task_genres",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(TaskGenre {
                id: row.get(0)?,
                icon: row.get(1)?,
                name: row.get(2)?,
                color: row.get(3)?
            })
        })
        .map_err(|e| e.to_string())?;

    let mut tasks_genres = Vec::new();
    for task_genres_result in rows {
        tasks_genres.push(task_genres_result.map_err(|e| e.to_string())?);
    }

    Ok(tasks_genres)
}

#[tauri::command]
pub fn create_category(app: tauri::AppHandle, name: String, color: String) -> Result<TaskCategory, String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    let id = conn.execute(
        "INSERT INTO task_categories (name, color) VALUES (?1, ?2)",
        params![name, color],
    ).map_err(|e| e.to_string())?;
    
    Ok(TaskCategory {
        id: id as i64,
        name,
        color,
    })
}

#[tauri::command]
pub fn create_genre(
    app: tauri::AppHandle, 
    name: String, 
    color: String, 
    icon: Option<String>
) -> Result<TaskGenre, String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    let id = conn.execute(
        "INSERT INTO task_genres (name, color, icon) VALUES (?1, ?2, ?3)",
        params![name, color, icon],
    ).map_err(|e| e.to_string())?;
    
    Ok(TaskGenre {
        id: id as i64,
        name,
        color,
        icon,
    })
}

#[tauri::command]
pub fn delete_category(app: tauri::AppHandle, id: i64) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    conn.execute(
        "DELETE FROM task_categories WHERE id = ?1",
        params![id],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
pub fn delete_genre(app: tauri::AppHandle, id: i64) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    conn.execute(
        "DELETE FROM task_genres WHERE id = ?1",
        params![id],
    ).map_err(|e| e.to_string())?;
    
    Ok(())
}

#[tauri::command]
pub fn get_available_icons(_app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let mut icons = Vec::new();
    
    #[cfg(debug_assertions)]
    {
        let dev_path = PathBuf::from("../public/icons");
        println!("Dev mode: reading from {:?}", dev_path);
        
        if dev_path.exists() {
            if let Ok(entries) = std::fs::read_dir(dev_path) {
                for entry in entries.flatten() {
                    if let Some(ext) = entry.path().extension() {
                        if ext == "png" || ext == "svg" || ext == "ico" || ext == "webp" {
                            if let Some(name) = entry.file_name().to_str() {
                                icons.push(name.to_string());
                            }
                        }
                    }
                }
            }
        }
    }
    
    #[cfg(not(debug_assertions))]
    {
        let mut prod_path = app.path()
            .app_data_dir()
            .map_err(|e| e.to_string())?;
        prod_path.push("icons");
        
        println!("Production mode: reading from {:?}", prod_path);
        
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
    }
    
    Ok(icons)
}

#[tauri::command]
pub fn create_task(app: tauri::AppHandle, dto: CreateTaskDto) -> Result<Task, String> {
    let db_path = db::get_db_path(&app);
    let mut conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    let now = chrono::Local::now().to_rfc3339();

    let tx = conn.transaction().map_err(|e| e.to_string())?;

    tx.execute(
        "INSERT INTO tasks (category_id, genre_id, title, description, due_date, created_at) 
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            dto.category_id,
            dto.genre_id,
            dto.title,
            dto.description,
            dto.due_date,
            now,
        ],
    ).map_err(|e| e.to_string())?;
    
    let id = tx.last_insert_rowid();
    
    // Fetch the complete task with category and genre details
    let task = fetch_task_with_relations(&tx, id)?;
    
    tx.commit().map_err(|e| e.to_string())?;
    
    Ok(task)
}

#[tauri::command]
pub fn update_task(app: tauri::AppHandle, dto: UpdateTaskDto) -> Result<Task, String> {
    let db_path = db::get_db_path(&app);
    let mut conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    tx.execute(
        "UPDATE tasks SET 
            category_id = ?1,
            genre_id = ?2,
            title = ?3,
            description = ?4,
            due_date = ?5,
            completed_date = ?6
         WHERE id = ?7",
        params![
            dto.category_id,
            dto.genre_id,
            dto.title,
            dto.description,
            dto.due_date,
            dto.completed_date,
            dto.id
        ],
    ).map_err(|e| e.to_string())?;
    
    // Fetch the updated task with relations
    let task = fetch_task_with_relations(&tx, dto.id)?;
    
    tx.commit().map_err(|e| e.to_string())?;
    
    Ok(task)
}

fn fetch_task_with_relations(conn: &Connection, task_id: i64) -> Result<Task, String> {
    let mut stmt = conn
        .prepare(
            r#"
            SELECT
                t.id,
                t.title,
                t.description,
                t.due_date,
                t.completed_date,
                t.created_at,
                c.id,
                c.name,
                c.color,
                g.id,
                g.icon,
                g.name,
                g.color
            FROM tasks t
            LEFT JOIN task_categories c ON t.category_id = c.id
            LEFT JOIN task_genres g ON t.genre_id = g.id
            WHERE t.id = ?1
            "#,
        )
        .map_err(|e| e.to_string())?;

    let task = stmt
        .query_row(params![task_id], |row| {
            let category_id: Option<i64> = row.get(6)?;
            let category = match category_id {
                Some(id) => Some(TaskCategory {
                    id,
                    name: row.get(7)?,
                    color: row.get(8)?,
                }),
                None => None,
            };

            let genre_id: Option<i64> = row.get(9)?;
            let genre = match genre_id {
                Some(id) => Some(TaskGenre {
                    id,
                    icon: row.get(10)?,
                    name: row.get(11)?,
                    color: row.get(12)?,
                }),
                None => None,
            };

            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_date: row.get(3)?,
                completed_date: row.get(4)?,
                created_at: row.get(5)?,
                category,
                genre,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(task)
}
