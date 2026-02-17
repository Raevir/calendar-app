use crate::db;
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

pub fn check_and_notify_due_tasks(app: &tauri::AppHandle) -> Result<(), String> {
    let db_path = db::get_db_path(&app);
    let conn = Connection::open(db_path).map_err(|e| e.to_string())?;
    
    let today = chrono::Local::now().naive_local().date();
    let next_week = today + chrono::Duration::days(7);
    
    // Get all uncompleted tasks with due dates in the next 7 days or past due
    let mut stmt = conn.prepare(
        "SELECT id, title, due_date, 
                julianday(due_date) - julianday(?1) as days_difference
         FROM tasks 
         WHERE due_date IS NOT NULL 
           AND completed = 0
           AND (
               date(due_date) < date(?1)  -- past due
               OR date(due_date) BETWEEN date(?1) AND date(?2)  -- next 7 days
           )
         ORDER BY due_date"
    ).map_err(|e| e.to_string())?;
    
    let rows = stmt.query_map(
        params![today.to_string(), next_week.to_string()],
        |row| {
            let days_diff: f64 = row.get(3)?;
            Ok(DueTask {
                id: row.get(0)?,
                title: row.get(1)?,
                due_date: row.get(2)?,
                days_until_due: days_diff as i64,
            })
        }
    ).map_err(|e| e.to_string())?;
    
    let mut due_tasks = Vec::new();
    for task in rows {
        due_tasks.push(task.map_err(|e| e.to_string())?);
    }
    
    if !due_tasks.is_empty() {
        // Group tasks for better notification
        let past_due: Vec<_> = due_tasks.iter().filter(|t| t.days_until_due < 0).collect();
        let upcoming: Vec<_> = due_tasks.iter().filter(|t| t.days_until_due >= 0).collect();
        
        let mut notification_body = String::new();
        
        if !past_due.is_empty() {
            notification_body.push_str(&format!("⚠️ {} past due\n", past_due.len()));
        }
        if !upcoming.is_empty() {
            notification_body.push_str(&format!("📅 {} due in next 7 days", upcoming.len()));
        }
        
        // Send notification using Tauri
        app.notification()
            .builder()
            .title("Task Due Reminder")
            .body(&notification_body)
            .show()
            .map_err(|e| e.to_string())?;
    }
    
    Ok(())
}