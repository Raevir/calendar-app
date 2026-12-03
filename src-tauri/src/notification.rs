use crate::db;
use crate::datetime;
use chrono::{Days, Local, NaiveTime};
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

    // Days are counted in local time: "due today" means today on the user's calendar.
    let today = Local::now().date_naive();
    let end_of_window = today
        .checked_add_days(Days::new(8))
        .ok_or("Date out of range")?
        .and_time(NaiveTime::MIN);
    let end_of_window_utc = datetime::to_db(datetime::local_to_utc(end_of_window));

    let mut stmt = conn.prepare(
        "SELECT id, title, due_datetime
         FROM tasks
         WHERE due_datetime IS NOT NULL
           AND completed_datetime IS NULL
           AND due_datetime < ?1  -- overdue, or due within the next 7 days
         ORDER BY due_datetime"
    ).map_err(|e| e.to_string())?;

    let rows = stmt.query_map(params![end_of_window_utc], |row| {
        Ok((row.get::<_, i64>(0)?, row.get::<_, String>(1)?, row.get::<_, String>(2)?))
    }).map_err(|e| e.to_string())?;

    let mut due_tasks = Vec::new();
    for row in rows {
        let (id, title, due_datetime) = row.map_err(|e| e.to_string())?;
        let due_date = datetime::utc_to_local(&due_datetime)?.date();
        due_tasks.push(DueTask {
            id,
            title,
            due_datetime: datetime::db_to_api(due_datetime),
            days_until_due: (due_date - today).num_days(),
        });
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
        let sample_tasks: Vec<_> = due_tasks.iter()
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
