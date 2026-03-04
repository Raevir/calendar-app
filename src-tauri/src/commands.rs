use crate::db;
use crate::datetime;
use crate::images;
use tauri::Manager;
use rusqlite::{params, params_from_iter, Connection, ToSql};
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
    pub completed_datetime: Option<String>,
    pub background_image: Option<String>,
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
pub struct GetTasksDto {
    pub completed: Option<bool>,
    pub category_ids: Option<Vec<i64>>,
    pub genre_ids: Option<Vec<i64>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateTaskDto {
    pub id: i64,
    pub title: Option<String>,
    pub description: Option<String>,
    pub due_datetime: Option<String>,
    pub completed_datetime: Option<String>,
    pub category_id: Option<i64>,
    pub genre_id: Option<i64>,
    pub background_image: Option<String>,
    pub created_at: Option<String>,
}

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
                t.completed_datetime,
                t.background_image,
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
            let category_id: Option<i64> = row.get(7)?;
            let category = match category_id {
                Some(id) => Some(TaskCategory {
                    id,
                    name: row.get(8)?,
                    color: row.get(9)?,
                }),
                None => None,
            };

            let genre_id: Option<i64> = row.get(10)?;
            let genre = match genre_id {
                Some(id) => Some(TaskGenre {
                    id,
                    icon: row.get(11)?,
                    name: row.get(12)?,
                    colors: row.get(13)?,
                }),
                None => None,
            };

            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_datetime: row.get(3)?,
                completed_datetime: row.get(4)?,
                background_image: row.get(5)?,
                created_at: row.get(6)?,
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
pub fn get_tasks(app: tauri::AppHandle, dto: GetTasksDto) -> Result<Vec<Task>, String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;

    let mut conditions: Vec<String> = Vec::new();
    let mut params: Vec<Box<dyn ToSql>> = Vec::new();

    if let Some(category_ids) = dto.category_ids {
        if !category_ids.is_empty() {
            let placeholders: Vec<String> = (0..category_ids.len())
                .map(|i| format!("?{}", params.len() + i + 1))
                .collect();
            conditions.push(format!(
                "t.category_id IN ({})", 
                placeholders.join(", ")
            ));
            for id in category_ids {
                params.push(Box::new(id));
            }
        }
    }

    if let Some(genre_ids) = dto.genre_ids {
        if !genre_ids.is_empty() {
            let placeholders: Vec<String> = (0..genre_ids.len())
                .map(|i| format!("?{}", params.len() + i + 1))
                .collect();
            conditions.push(format!(
                "t.genre_id IN ({})", 
                placeholders.join(", ")
            ));
            for id in genre_ids {
                params.push(Box::new(id));
            }
        }
    }
    
    if let Some(completed) = dto.completed {
        if completed {
            conditions.push("t.completed_datetime IS NOT NULL".into());
        } else {
            conditions.push("t.completed_datetime IS NULL".into());
        }
    }

    let where_clause = if conditions.is_empty() {
        String::new()
    } else {
        format!("WHERE {}", conditions.join(" AND "))
    };

    let query = format!(
        r#"
        SELECT
            t.id,
            t.title,
            t.description,
            t.due_datetime,
            t.completed_datetime,
            t.background_image,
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
        {}
        ORDER BY 
            CASE 
                WHEN t.due_datetime IS NULL THEN 1 
                ELSE 0 
            END,
            t.due_datetime ASC,
            t.created_at DESC
        "#,
        where_clause
    );
    
    let mut stmt = conn
        .prepare(&query)
        .map_err(|e| e.to_string())?;

    let param_refs: Vec<&dyn ToSql> = params.iter().map(|p| p.as_ref()).collect();

    let rows = stmt
        .query_map(params_from_iter(param_refs), |row| {
            let category_id: Option<i64> = row.get(7)?;
            let category = match category_id {
                Some(id) => Some(TaskCategory {
                    id,
                    name: row.get(8)?,
                    color: row.get(9)?,
                }),
                None => None,
            };

            let genre_id: Option<i64> = row.get(10)?;
            let genre = match genre_id {
                Some(id) => Some(TaskGenre {
                    id,
                    icon: row.get(11)?,
                    name: row.get(12)?,
                    colors: row.get(13)?,
                }),
                None => None,
            };

            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_datetime: row.get(3)?,
                completed_datetime: row.get(4)?,
                background_image: row.get(5)?,
                created_at: row.get(6)?,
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

    let mut updates: Vec<String> = Vec::new();
    let mut params: Vec<Box<dyn ToSql>> = Vec::new();

    if let Some(due_datetime) = datetime::parse_frontend_datetime(dto.due_datetime)? {
        updates.push("due_datetime = ?".into());
        params.push(Box::new(due_datetime.to_string()));
    }

    if let Some(category_id) = dto.category_id {
        updates.push("category_id = ?".into());
        params.push(Box::new(category_id));
    }

    if let Some(genre_id) = dto.genre_id {
        updates.push("genre_id = ?".into());
        params.push(Box::new(genre_id));
    }

    if let Some(title) = dto.title {
        updates.push("title = ?".into());
        params.push(Box::new(title));
    }

    updates.push("description = ?".into());
    params.push(Box::new(dto.description));

    if let Some(completed_datetime) = datetime::parse_frontend_datetime(dto.completed_datetime)? {
        updates.push("completed_datetime = ?".into());
        params.push(Box::new(completed_datetime.to_string()));
    } else {
        updates.push("completed_datetime = NULL".into());
    }

    if let Some(background_image) = dto.background_image {
        let image_path =
            images::save_background_image(&app, &background_image, &dto.id)
                .map_err(|e| format!("Failed to save background image: {}", e))?;

        updates.push("background_image = ?".into());
        params.push(Box::new(image_path));
    }

    // Nothing to update
    if updates.is_empty() {
        return fetch_task_with_relations(&tx, dto.id);
    }

    let query = format!(
        "UPDATE tasks SET {} WHERE id = ?",
        updates.join(", ")
    );

    // Convert boxed params into refs
    let mut stmt_params: Vec<&dyn ToSql> =
        params.iter().map(|p| p.as_ref() as &dyn ToSql).collect();

    stmt_params.push(&dto.id);

    tx.execute(&query, stmt_params.as_slice())
        .map_err(|e| e.to_string())?;

    let task = fetch_task_with_relations(&tx, dto.id)?;
    tx.commit().map_err(|e| e.to_string())?;

    Ok(task)
}
#[tauri::command]
pub fn get_image_path(app: tauri::AppHandle, image_path: String) -> Result<String, String> {
    let base_dir = app
            .path()
            .app_data_dir()
            .map_err(|e| format!("Failed to get app data directory: {}", e))?;

    let full_path = base_dir.join(&image_path);
    
    if !full_path.exists() {
        return Err("Image not found".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        Ok(full_path.to_string_lossy().to_string())    }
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
                t.completed_datetime,
                t.background_image,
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
            let category_id: Option<i64> = row.get(7)?;
            let category = match category_id {
                Some(id) => Some(TaskCategory {
                    id,
                    name: row.get(8)?,
                    color: row.get(9)?,
                }),
                None => None,
            };

            let genre_id: Option<i64> = row.get(10)?;
            let genre = match genre_id {
                Some(id) => Some(TaskGenre {
                    id,
                    icon: row.get(11)?,
                    name: row.get(12)?,
                    colors: row.get(13)?,
                }),
                None => None,
            };

            Ok(Task {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_datetime: row.get(3)?,
                completed_datetime: row.get(4)?,
                background_image: row.get(5)?,
                created_at: row.get(6)?,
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
