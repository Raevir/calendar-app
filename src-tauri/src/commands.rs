use crate::db;
use crate::datetime;
use rusqlite::{params, Connection, ToSql};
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
    pub colors: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateTaskGenreDto {
    pub id: i64,
    pub icon: Option<String>,
    pub name: Option<String>,
    pub colors: Option<String>
}

#[derive(Serialize)]
pub struct Task {
    pub id: i64,
    pub category: Option<TaskCategory>,
    pub genre: Option<TaskGenre>,
    pub title: String,
    pub description: Option<String>,
    pub due_datetime: Option<String>,
    pub completed: Option<bool>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreateTaskDto {
    pub title: String,
    pub description: Option<String>,
    pub due_datetime: Option<String>,
    pub category_id: Option<i64>,
    pub genre_id: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateTaskDto {
    pub id: i64,
    pub title: Option<String>,
    pub description: Option<String>,
    pub due_datetime: Option<String>,
    pub completed: Option<bool>,
    pub category_id: Option<i64>,
    pub genre_id: Option<i64>,
    pub created_at: Option<String>,
}

#[tauri::command]
pub fn get_available_icons(app: tauri::AppHandle) -> Result<Vec<String>, String> {
    let mut icons = Vec::new();

    #[cfg(debug_assertions)]
    {
        let dev_path = std::path::PathBuf::from("../public/icons");
        println!("Dev mode: reading icons from {:?}", dev_path);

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
        let mut prod_path = tauri::Manager::path(&app).app_data_dir().map_err(|e: tauri::Error| e.to_string())?;
        prod_path.push("icons");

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
    }

    Ok(icons)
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
                color: row.get(2)?,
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
pub fn create_category(
    app: tauri::AppHandle,
    name: String,
    color: String,
) -> Result<TaskCategory, String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let id = conn
        .execute(
            "INSERT INTO task_categories (name, color) VALUES (?1, ?2)",
            params![name, color],
        )
        .map_err(|e| e.to_string())?;

    Ok(TaskCategory {
        id: id as i64,
        name,
        color,
    })
}

#[tauri::command]
pub fn delete_category(app: tauri::AppHandle, id: i64) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    conn.execute("DELETE FROM task_categories WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn get_all_genres(app: tauri::AppHandle) -> Result<Vec<TaskGenre>, String> {
    let db_path = db::get_db_path(&app);

    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let mut stmt = conn
        .prepare(
            "SELECT id, icon, name, colors
             FROM task_genres",
        )
        .map_err(|e| e.to_string())?;

    let rows = stmt
        .query_map([], |row| {
            Ok(TaskGenre {
                id: row.get(0)?,
                icon: row.get(1)?,
                name: row.get(2)?,
                colors: row.get(3)?,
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
pub fn create_genre(
    app: tauri::AppHandle,
    name: String,
    colors: String,
    icon: Option<String>,
) -> Result<TaskGenre, String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let id = conn
        .execute(
            "INSERT INTO task_genres (name, colors, icon) VALUES (?1, ?2, ?3)",
            params![name, colors, icon],
        )
        .map_err(|e| e.to_string())?;

    Ok(TaskGenre {
        id: id as i64,
        name,
        colors,
        icon,
    })
}

#[tauri::command]
pub fn update_genre(app: tauri::AppHandle, dto: UpdateTaskGenreDto) -> Result<TaskGenre, String> {
    let db_path = db::get_db_path(&app);
    let mut conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut updates = Vec::new();
    let mut params: Vec<&dyn ToSql> = Vec::new();

    if let Some(icon) = &dto.icon {
        updates.push("icon = ?");
        params.push(icon as &dyn ToSql);
    }

    if let Some(name) = &dto.name {
        updates.push("name = ?");
        params.push(name as &dyn ToSql);
    }

    if let Some(colors) = &dto.colors {
        updates.push("colors = ?");
        params.push(colors as &dyn ToSql);
    }

    if updates.is_empty() {
        return fetch_task_genre(&tx, dto.id);
    }

    let query = format!("UPDATE task_genres SET {} WHERE id = ?", updates.join(", "));

    params.push(&dto.id as &dyn ToSql);

    tx.execute(&query, params.as_slice())
        .map_err(|e| e.to_string())?;

    let task_genre = fetch_task_genre(&tx, dto.id)?;
    tx.commit().map_err(|e| e.to_string())?;

    Ok(task_genre)
}

#[tauri::command]
pub fn delete_genre(app: tauri::AppHandle, id: i64) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    conn.execute("DELETE FROM task_genres WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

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
                t.due_datetime,
                t.completed,
                t.created_at,
                c.id,
                c.name,
                c.color,
                g.id,
                g.icon,
                g.name,
                g.colors
            FROM tasks t
            LEFT JOIN task_categories c ON t.category_id = c.id
            LEFT JOIN task_genres g ON t.genre_id = g.id
            ORDER BY t.due_datetime IS NULL, t.due_datetime, t.created_at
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
                    colors: row.get(12)?,
                }),
                None => None,
            };

            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_datetime: row.get(3)?,
                completed: row.get(4)?,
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
pub fn create_task(app: tauri::AppHandle, dto: CreateTaskDto) -> Result<Task, String> {
    let db_path = db::get_db_path(&app);
    let mut conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let due_datetime_utc = datetime::parse_frontend_datetime(dto.due_datetime)?;
    
    tx.execute(
        "INSERT INTO tasks (category_id, genre_id, title, description, due_datetime) 
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![
            dto.category_id,
            dto.genre_id,
            dto.title,
            dto.description,
            due_datetime_utc,
        ],
    )
    .map_err(|e| e.to_string())?;

    let id = tx.last_insert_rowid();

    let task = fetch_task_with_relations(&tx, id)?;

    tx.commit().map_err(|e| e.to_string())?;

    Ok(task)
}

#[tauri::command]
pub fn delete_task(app: tauri::AppHandle, id: i64) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    conn.execute("DELETE FROM tasks WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn update_task(app: tauri::AppHandle, dto: UpdateTaskDto) -> Result<Task, String> {
    let db_path = db::get_db_path(&app);
    let mut conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut updates = Vec::new();
    let mut params: Vec<&dyn ToSql> = Vec::new();

    let due_datetime_utc = datetime::parse_frontend_datetime(dto.due_datetime)?;

    if due_datetime_utc.is_some() {
        updates.push("due_datetime = ?");
        params.push(&due_datetime_utc);
    }

    if let Some(category_id) = &dto.category_id {
        updates.push("category_id = ?");
        params.push(category_id as &dyn ToSql);
    }

    if let Some(genre_id) = &dto.genre_id {
        updates.push("genre_id = ?");
        params.push(genre_id as &dyn ToSql);
    }

    if let Some(title) = &dto.title {
        updates.push("title = ?");
        params.push(title as &dyn ToSql);
    }

    if let Some(description) = &dto.description {
        updates.push("description = ?");
        params.push(description as &dyn ToSql);
    }

    if let Some(completed) = &dto.completed {
        updates.push("completed = ?");
        params.push(completed as &dyn ToSql);
    }

    if updates.is_empty() {
        return fetch_task_with_relations(&tx, dto.id);
    }

    let query = format!("UPDATE tasks SET {} WHERE id = ?", updates.join(", "));

    params.push(&dto.id as &dyn ToSql);

    tx.execute(&query, params.as_slice())
        .map_err(|e| e.to_string())?;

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
                t.due_datetime,
                t.completed,
                t.created_at,
                c.id,
                c.name,
                c.color,
                g.id,
                g.icon,
                g.name,
                g.colors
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
                    colors: row.get(12)?,
                }),
                None => None,
            };

            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_datetime: row.get(3)?,
                completed: row.get(4)?,
                created_at: row.get(5)?,
                category,
                genre,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(task)
}

fn fetch_task_genre(conn: &Connection, task_genre_id: i64) -> Result<TaskGenre, String> {
    let mut stmt = conn
        .prepare(
            r#"
            SELECT id, icon, name, colors
            FROM task_genres
            WHERE id = ?1
            "#,
        )
        .map_err(|e| e.to_string())?;

    let task_genre = stmt
        .query_row(params![task_genre_id], |row| {
            Ok(TaskGenre {
                id: row.get(0)?,
                icon: row.get(1)?,
                name: row.get(2)?,
                colors: row.get(3)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(task_genre)
}
