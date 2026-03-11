use crate::db;
use crate::datetime::add_interval;
use crate::error::AppError;
use rusqlite::params;

struct RecurringTask {
    id: i64,
    title: String,
    description: Option<String>,
    due_datetime: Option<String>,
    recurrence_datetime: Option<String>,
    category_id: Option<i64>,
    genre_id: Option<i64>,
    background_image: Option<String>
}

pub fn process_recurring_tasks(app: tauri::AppHandle) -> Result<(), AppError> {
    let mut conn = db::get_db_conn(&app);
    let tx = conn.transaction()?;
    let mut recurring_tasks: Vec<RecurringTask> = Vec::new();
    {
        let mut stmt = tx.prepare(
            "SELECT id, title, description, due_datetime, recurrence_datetime, category_id, genre_id, background_image
            FROM tasks
            WHERE due_datetime <= datetime('now')
            AND recurrence_datetime IS NOT NULL"
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(RecurringTask {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_datetime: row.get(3)?,
                recurrence_datetime: row.get(4)?,
                category_id: row.get(5)?,
                genre_id: row.get(6)?,
                background_image: row.get(7)?
            })
        })?;
        
        for task_result in rows {
            recurring_tasks.push(task_result?);
        }
    }

    for rt in recurring_tasks {
        let recurrence = rt.recurrence_datetime.clone().unwrap();
        
        let new_due_time = recurrence.clone();
        let new_recurrence_time = add_interval(&recurrence, rt.due_datetime.as_ref().unwrap())?;

        tx.execute(
            "INSERT INTO tasks (category_id, genre_id, title, description, due_datetime, recurrence_datetime, background_image)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                rt.category_id,
                rt.genre_id,
                rt.title,
                rt.description,
                new_due_time,
                new_recurrence_time,
                rt.background_image,
            ],
        )?;

        tx.execute(
            "UPDATE tasks SET recurrence_datetime = NULL WHERE id = ?1",
            params![rt.id],
        )?;
    }

    tx.commit()?;

    Ok(())
}
