use crate::db;
use rusqlite::params;
use serde::Serialize;

#[derive(Serialize)]
pub struct TaskCategory {
    pub id: i64,
    pub name: String,
    pub color: String,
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
pub fn delete_category(
    app: tauri::AppHandle,
    id: i64
) -> Result<(), String> {
    let conn = db::get_db_conn(&app);

    conn.execute("DELETE FROM task_categories WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

    Ok(())
}
