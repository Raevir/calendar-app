use crate::db;
use crate::genres::TaskGenre;
use crate::categories::TaskCategory;
use crate::images;
use crate::datetime;
use crate::recurrences::Recurrence;
use rusqlite::{params, params_from_iter, Connection, ToSql, Row};
use serde::{Deserialize, Serialize};

#[derive(Serialize)]
pub struct Task {
    pub id: i64,
    pub category: Option<TaskCategory>,
    pub genre: Option<TaskGenre>,
    pub title: String,
    pub description: Option<String>,
    pub due_datetime: Option<String>,
    pub recurrence_type: Option<String>,
    pub recurrence_value: Option<i64>,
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
    pub category_ids: Option<Vec<i64>>,
    pub genre_ids: Option<Vec<i64>>,
    pub completed: Option<String>,
    pub recurring: Option<String>,
    pub keyword: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UpdateTaskDto {
    pub id: i64,
    pub title: Option<String>,
    pub description: Option<String>,
    pub due_datetime: Option<String>,
    pub recurrence_type: Option<String>,
    pub recurrence_value: Option<i64>,
    pub category_id: Option<i64>,
    pub genre_id: Option<i64>,
    pub background_image: Option<String>,
    pub created_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CompleteTaskDto {
    pub id: i64,
    pub completed_datetime: Option<String>
}


enum KeywordToken {
    Title(String),
    Description(String),
    Genre(String),
    Category(String),
    Free(String)
}

#[tauri::command]
pub fn get_tasks(app: tauri::AppHandle, dto: GetTasksDto) -> Result<Vec<Task>, String> {
    let conn = db::get_db_conn(&app);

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
        match completed.as_str() {
            "completed" => conditions.push("t.completed_datetime IS NOT NULL".into()),
            "incompleted" => conditions.push("t.completed_datetime IS NULL".into()),
            "all" => {},
            _ => {}
        }
    }

    if let Some(recurring) = dto.recurring {
        match recurring.as_str() {
            "recurring" => conditions.push("t.recurrence_type IS NOT NULL".into()),
            "nonrecurring" => conditions.push("t.recurrence_type IS NULL".into()),
            "all" => {},
            _ => {}
        }
    }

    if let Some(keyword) = dto.keyword {
        let tokens = parse_keyword(&keyword);
        apply_keyword_token(tokens, &mut conditions, &mut params);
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
            g.colors,
            t.recurrence_type,
            t.recurrence_value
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
        .query_map(params_from_iter(param_refs), map_task)
        .map_err(|e| e.to_string())?;
    
    let mut tasks = Vec::new();
    for task_result in rows {
        tasks.push(task_result.map_err(|e| e.to_string())?);
    }

    Ok(tasks)
}

#[tauri::command]
pub fn create_task(app: tauri::AppHandle, dto: CreateTaskDto) -> Result<Task, String> {
    let mut conn = db::get_db_conn(&app);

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
    let conn = db::get_db_conn(&app);

    conn.execute("DELETE FROM tasks WHERE id = ?1", params![id])
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[tauri::command]
pub fn update_task(app: tauri::AppHandle, dto: UpdateTaskDto) -> Result<Task, String> {
    let mut conn = db::get_db_conn(&app);
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let mut updates: Vec<String> = Vec::new();
    let mut params: Vec<Box<dyn ToSql>> = Vec::new();

    if let Some(due_datetime) = datetime::parse_frontend_datetime(dto.due_datetime)? {
        updates.push("due_datetime = ?".into());
        params.push(Box::new(due_datetime));
    }

    match dto.recurrence_type.as_deref() {
        // An empty type turns the recurrence off.
        Some("") => updates.push("recurrence_type = NULL, recurrence_value = NULL".into()),
        Some(kind) => {
            let value = dto.recurrence_value.ok_or("A recurrence needs a value")?;
            Recurrence::parse(kind, value)?;
            updates.push("recurrence_type = ?".into());
            params.push(Box::new(kind.to_string()));
            updates.push("recurrence_value = ?".into());
            params.push(Box::new(value));
        }
        None => {}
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

    if let Some(created_at) = datetime::parse_frontend_datetime(dto.created_at)? {
        updates.push("created_at = ?".into());
        params.push(Box::new(created_at));
    }

    updates.push("description = ?".into());
    params.push(Box::new(dto.description));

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
pub fn complete_task(app: tauri::AppHandle, dto: CompleteTaskDto) -> Result<Task, String> {
    let mut conn = db::get_db_conn(&app);
    let tx = conn.transaction().map_err(|e| e.to_string())?;

    let completed_datetime = datetime::parse_frontend_datetime(dto.completed_datetime)?;

    tx.execute(
        "UPDATE tasks SET completed_datetime = ? WHERE id = ?",
        rusqlite::params![completed_datetime, dto.id],
    )
    .map_err(|e| e.to_string())?;

    let task = fetch_task_with_relations(&tx, dto.id)?;
    tx.commit().map_err(|e| e.to_string())?;

    Ok(task)
}

pub fn fetch_task_with_relations(conn: &Connection, task_id: i64) -> Result<Task, String> {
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
                g.colors,
                t.recurrence_type,
                t.recurrence_value
            FROM tasks t
            LEFT JOIN task_categories c ON t.category_id = c.id
            LEFT JOIN task_genres g ON t.genre_id = g.id
            WHERE t.id = ?1
            "#,
        )
        .map_err(|e| e.to_string())?;

    let task = stmt
        .query_row(params![task_id], map_task)
        .map_err(|e| e.to_string())?;

    Ok(task)
}

fn map_task(row: &Row) -> rusqlite::Result<Task> {
    let category_id: Option<i64> = row.get(7)?;
    let category = match category_id {
        Some(id) => Some(TaskCategory {
            id,
            name: row.get(8)?,
            color: row.get(9)?
        }),
        None => None
    };

    let genre_id: Option<i64> = row.get(10)?;
    let genre = match genre_id {
        Some(id) => Some(TaskGenre {
            id,
            icon: row.get(11)?,
            name: row.get(12)?,
            colors: row.get(13)?,
        }),
        None => None
    };

    let due_datetime: Option<String> = row.get(3)?;
    let completed_datetime: Option<String> = row.get(4)?;
    let created_at: String = row.get(6)?;

    Ok(Task {
        id: row.get(0)?,
        title: row.get(1)?,
        description: row.get(2)?,
        due_datetime: due_datetime.map(datetime::db_to_api),
        recurrence_type: row.get(14)?,
        recurrence_value: row.get(15)?,
        completed_datetime: completed_datetime.map(datetime::db_to_api),
        background_image: row.get(5)?,
        created_at: datetime::db_to_api(created_at),
        category,
        genre
    })
}

fn parse_keyword(input: &str) -> Vec<KeywordToken> {
    input
        .split_whitespace()
        .filter_map(|token| {
            if let Some((key, value)) = token.split_once(':') {
                let value = value.trim().to_lowercase();

                match key {
                    "title" => Some(KeywordToken::Title(value)),
                    "description" => Some(KeywordToken::Description(value)),
                    "genre" => Some(KeywordToken::Genre(value)),
                    "category" => Some(KeywordToken::Category(value)),
                    _ => None,
                }
            } else {
                Some(KeywordToken::Free(token.to_lowercase()))
            }
        })
        .collect()
}

fn apply_keyword_token(tokens: Vec<KeywordToken>, conditions: &mut Vec<String>, params: &mut Vec<Box<dyn ToSql>>) {
    for token in tokens {
        match token {
            KeywordToken::Title(value) => {
                conditions.push("LOWER(t.title) LIKE ?".into());
                params.push(Box::new(format!("%{}%", value)));
            }

            KeywordToken::Description(value) => {
                conditions.push("LOWER(t.description) LIKE ?".into());
                params.push(Box::new(format!("%{}%", value)));
            }

            KeywordToken::Genre(value) => {
                conditions.push("LOWER(g.name) LIKE ?".into());
                params.push(Box::new(format!("%{}%", value)));
            }
            
            KeywordToken::Category(value) => {
                conditions.push("LOWER(c.name) LIKE ?".into());
                params.push(Box::new(format!("%{}%", value)));
            }

            KeywordToken::Free(value) => {
                conditions.push("(LOWER(t.title) LIKE ? OR LOWER(t.description) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(g.name) LIKE ?)".into());

                let like = format!("%{}%", value);

                params.push(Box::new(like.clone()));
                params.push(Box::new(like.clone()));
                params.push(Box::new(like.clone()));
                params.push(Box::new(like));
            }
        }
    }
}
