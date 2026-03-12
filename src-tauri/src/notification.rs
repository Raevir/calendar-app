use crate::db;
use crate::datetime;
use rusqlite::params;
use itertools::Itertools;
use serde::{Serialize, Deserialize};
use tauri_plugin_notification::NotificationExt;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DueTask {
    pub id: i64,
    pub title: String,
    pub due_datetime: String,
    pub days_until_due: i64
}

pub fn setup_notification_handlers(app: &tauri::App) {
    let app_handle = app.handle().clone();

    tauri::async_runtime::spawn(async move {
        if let Err(e) = check_and_notify_due_tasks(&app_handle) {
            eprintln!("Failed to check due tasks: {}", e);
        }
    });
}

pub fn create_notification(app: &tauri::AppHandle, title: &str, body: &str) {
    let _ = app.notification().builder()
        .title(title)
        .body(body)
        .show();
}

pub fn check_and_notify_due_tasks(app: &tauri::AppHandle) -> Result<(), String> {
    let conn = db::get_db_conn(app);
    
    let (today_str, next_week_str) = datetime::get_date_range_utc(7);
    
    let mut stmt = conn.prepare(
    "SELECT id, title, due_datetime, 
            julianday(due_datetime) - julianday(?1) as days_difference
         FROM tasks 
         WHERE due_datetime IS NOT NULL 
           AND completed_datetime IS NULL
           AND (
               date(due_datetime) < date(?1)  -- past due
               OR date(due_datetime) BETWEEN date(?1) AND date(?2)  -- next 7 days
           )
         ORDER BY due_datetime"
    ).map_err(|e| e.to_string())?;
    
    let rows = stmt.query_map(
        params![today_str, next_week_str],
        |row| {
            let days_diff: f64 = row.get(3)?;
            Ok(DueTask {
                id: row.get(0)?,
                title: row.get(1)?,
                due_datetime: row.get(2)?,
                days_until_due: days_diff as i64,
            })
        }
    ).map_err(|e| e.to_string())?;
    
    let mut due_tasks = Vec::new();
    for task in rows {
        due_tasks.push(task.map_err(|e| e.to_string())?);
    }
    
    if !due_tasks.is_empty() {
        let past_due_count = due_tasks.iter().filter(|t| t.days_until_due < 0).count();
        let due_today_count = due_tasks.iter().filter(|t| t.days_until_due == 0).count();
        let upcoming_count = due_tasks.iter().filter(|t| t.days_until_due > 0 && t.days_until_due <= 7).count();
        
        let title = format!(
            "{} {}",
            if past_due_count > 0 { "⚠️" } else { "📅" },
            if past_due_count > 0 {
                format!("{} Overdue, {} Due", past_due_count, due_today_count)
            } else if due_today_count > 0 {
                format!("{} Tasks Due Today", due_today_count)
            } else {
                format!("{} Upcoming Tasks", upcoming_count)
            }
        );
        
        let mut body = String::new();
        let mut sample_tasks: Vec<_> = due_tasks.iter()
            .sorted_by_key(|t| t.days_until_due)
            .take(3)
            .collect();
        
        for task in sample_tasks {
            let emoji = if task.days_until_due < 0 {
                "⚠️"
            } else if task.days_until_due == 0 {
                "🔴"
            } else {
                "📌"
            };
            
            let when = if task.days_until_due < 0 {
                format!("{} days overdue", -task.days_until_due)
            } else if task.days_until_due == 0 {
                "today".to_string()
            } else if task.days_until_due == 1 {
                "tomorrow".to_string()
            } else {
                format!("in {} days", task.days_until_due)
            };
            
            body.push_str(&format!("{} {} ({})\n", emoji, task.title, when));
        }
        
        if due_tasks.len() > 3 {
            body.push_str(&format!("... and {} more", due_tasks.len() - 3));
        }
            
        create_notification(app, &title, &body);

    }
    
    Ok(())
}
