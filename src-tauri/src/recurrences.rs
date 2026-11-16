use crate::db;
use crate::datetime::{calculate_next_due, calculate_next_create_at, to_create};
use crate::notification::create_notification;
use crate::error::AppError;
use rusqlite::params;
use tracing::{debug, error, info, warn};

struct RecurringTask {
    id: i64,
    title: String,
    description: Option<String>,
    due_datetime: Option<String>,
    recurrence_type: Option<String>,
    recurrence_value: Option<i64>,
    category_id: Option<i64>,
    genre_id: Option<i64>,
    background_image: Option<String>,
    created_at: String
}

pub fn process_recurring_tasks(app: tauri::AppHandle) -> Result<(), AppError> {
    info!("Starting recurring task processing");

    let mut conn = db::get_db_conn(&app);
    let tx = conn.transaction()?;
    let mut recurring_tasks: Vec<RecurringTask> = Vec::new();
    {
        let mut stmt = tx.prepare(
            "SELECT id, title, description, due_datetime, recurrence_type, recurrence_value, category_id, genre_id, background_image, created_at
            FROM tasks
            WHERE due_datetime <= datetime('now')
            AND recurrence_type IS NOT NULL
            AND recurrence_value IS NOT NULL"
        )?;

        let rows = stmt.query_map([], |row| {
            Ok(RecurringTask {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                due_datetime: row.get(3)?,
                recurrence_type: row.get(4)?,
                recurrence_value: row.get(5)?,
                category_id: row.get(6)?,
                genre_id: row.get(7)?,
                background_image: row.get(8)?,
                created_at: row.get(9)?,
            })
        })?;

        for task_result in rows {
            recurring_tasks.push(task_result?);
        }
    }

    info!(
        "Found {} recurring tasks to process",
        recurring_tasks.len()
    );

    for rt in recurring_tasks {
        info!(
            task_id = rt.id,
            title = %rt.title,
            "Processing recurring task"
        );

        let created_at = rt.created_at;
        
        let due_datetime = rt.due_datetime
            .ok_or_else(|| AppError::from("due_datetime is missing for recurring task"))?;

        let recurrence_type = rt.recurrence_type
            .ok_or_else(|| AppError::from("recurrence_type is missing for recurring task"))?;

        let recurrence_value = rt.recurrence_value
            .ok_or_else(|| AppError::from("recurrence_value is missing for recurring task"))?;

        debug!(
            task_id = rt.id,
            recurrence_type = %recurrence_type,
            recurrence_value = recurrence_value,
            "Calculating next creation date"
        );

        let create_at = calculate_next_create_at(
            &created_at,
            &recurrence_type,
            recurrence_value
        ).map_err(|e| AppError::from(format!("Failed to calculate next create datetime: {}", e)))?;

        let to_create = to_create(&create_at)
            .map_err(|e| {
                error!(
                    task_id = rt.id,
                    error = %e,
                    "Failed to determine whether task should be created"
                );

                AppError::from(format!(
                    "Failed to calculate whether to create: {}",
                    e
                ))
            })?;

        if !to_create {
            debug!(
                task_id = rt.id,
                "Task does not need to be created yet"
            );

            continue;
        }

        let new_due_time = calculate_next_due(
            &created_at,
            &due_datetime,
            &create_at,
        )
        .map_err(|e| {
            error!(
                task_id = rt.id,
                error = %e,
                "Failed to calculate next due datetime"
            );

            AppError::from(format!(
                "Failed to calculate next due: {}",
                e
            ))
        })?;

        info!(
            task_id = rt.id,
            create_at = %create_at,
            due_datetime = %new_due_time,
            "Creating recurring task"
        );

        tx.execute(
            "INSERT INTO tasks (created_at, category_id, genre_id, title, description, due_datetime, recurrence_type, recurrence_value, background_image)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                create_at,
                rt.category_id,
                rt.genre_id,
                rt.title,
                rt.description,
                new_due_time,
                recurrence_type,
                recurrence_value,
                rt.background_image,
            ],
        )?;

        info!(
            task_id = rt.id,
            title = %rt.title,
            "Recurring task created successfully"
        );

        if let Some(genre_id) = rt.genre_id {
            let mut stat = tx.prepare(
                "SELECT name FROM task_genres WHERE id = ?1"
            )?;
            
            let mut rows = stat.query(params![genre_id])?;

            if let Some(row) = rows.next()? {
                let genre_name: String = row.get(0)?;
                
                let title = format!("Task created for {}", genre_name);
                let body = format!("{} | Due: {}", rt.title, new_due_time);
                create_notification(&app, &title, &body);
            }
        }

        tx.execute(
            "UPDATE tasks SET recurrence_type = NULL, recurrence_value = NULL WHERE id = ?1",
            params![rt.id],
        )?;

        debug!(
            task_id = rt.id,
            "Recurrence removed from original task"
        );
    }

    tx.commit()?;

    info!("Recurring task processing completed");

    Ok(())
}
