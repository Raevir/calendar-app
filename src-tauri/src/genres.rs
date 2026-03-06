use crate::db;
use rusqlite::{params, Connection, ToSql};
use serde::{Deserialize, Serialize};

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

#[tauri::command]
pub fn get_all_genres(app: tauri::AppHandle) -> Result<Vec<TaskGenre>, String> {
    let conn = db::get_db_conn(&app);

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
    let conn = db::get_db_conn(&app);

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
    let mut conn = db::get_db_conn(&app);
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
    let conn = db::get_db_conn(&app);

    conn.execute("DELETE FROM task_genres WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

    Ok(())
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
