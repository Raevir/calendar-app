use crate::db;
use rusqlite::{params, Connection, ToSql};
use serde::{Deserialize, Serialize};

#[derive(Serialize)]
pub struct TaskCategory {
    pub id: i64,
    pub name: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateTaskCategoryDto {
    pub id: i64,
    pub name: Option<String>,
    pub color: Option<String>,
}

#[tauri::command]
pub fn get_all_categories(app: tauri::AppHandle) -> Result<Vec<TaskCategory>, String> {
    let conn = db::get_db_conn(&app);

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
    let conn = db::get_db_conn(&app);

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
pub fn update_category(app: tauri::AppHandle, dto: UpdateTaskCategoryDto) -> Result<TaskCategory, String> {
    let mut conn = db::get_db_conn(&app);
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut updates = Vec::new();
    let mut params: Vec<&dyn ToSql> = Vec::new();

    if let Some(name) = &dto.name {
        updates.push("name = ?");
        params.push(name as &dyn ToSql);
    }

    if let Some(color) = &dto.color {
        updates.push("color = ?");
        params.push(color as &dyn ToSql);
    }

    if updates.is_empty() {
        return fetch_task_category(&tx, dto.id);
    }

    let query = format!("UPDATE task_categories SET {} WHERE id = ?", updates.join(", "));

    params.push(&dto.id as &dyn ToSql);

    tx.execute(&query, params.as_slice())
        .map_err(|e| e.to_string())?;

    let task_category = fetch_task_category(&tx, dto.id)?;
    tx.commit().map_err(|e| e.to_string())?;

    Ok(task_category)
}

#[tauri::command]
pub fn delete_category(
    app: tauri::AppHandle,
    id: i64
) -> Result<(), String> {
    let conn = db::get_db_conn(&app);

    conn.execute("DELETE FROM task_categories WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

    Ok(())
}

fn fetch_task_category(conn: &Connection, task_category_id: i64) -> Result<TaskCategory, String> {
    let mut stmt = conn
        .prepare(
            r#"
            SELECT id, name, color
            FROM task_categories
            WHERE id = ?1
            "#,
        )
        .map_err(|e| e.to_string())?;

    let task_category = stmt
        .query_row(params![task_category_id], |row| {
            Ok(TaskCategory {
                id: row.get(0)?,
                name: row.get(1)?,
                color: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?;

    Ok(task_category)
}
