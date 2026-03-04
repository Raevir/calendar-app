use crate::db;
use crate::datetime;
use rusqlite::{params, Connection};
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

pub fn check_and_notify_due_tasks(app: &tauri::AppHandle) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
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
        let past_due: Vec<_> = due_tasks.iter().filter(|t| t.days_until_due < 0).collect();
        let upcoming: Vec<_> = due_tasks.iter().filter(|t| t.days_until_due >= 0).collect();
        
        let mut notification_body = String::new();
        
        if !past_due.is_empty() {
            notification_body.push_str(&format!("⚠️ {} past due\n", past_due.len()));
        }
        if !upcoming.is_empty() {
            notification_body.push_str(&format!("📅 {} due in next 7 days", upcoming.len()));
        }
        
        app.notification()
            .builder()
            .title("Task Due Reminder")
            .body(&notification_body)
            .show()
            .map_err(|e| e.to_string())?;
    }
    
    Ok(())
}
