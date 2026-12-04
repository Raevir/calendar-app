//! Reminders for tasks that are about to be due.
//!
//! A reminder is sent each time a task's remaining time drops below one of `THRESHOLDS_HOURS`
//! (24 h, 12 h, then every hour from 6 h down to 1 h). Sent reminders are recorded in
//! `task_reminders` together with the due time they were sent for, so moving a task's due time
//! starts its reminders over. If the app was closed or asleep while several thresholds passed,
//! only the most recent one is sent.

use chrono::{DateTime, Local, TimeDelta, Utc};
use rusqlite::{params, Connection};
use tauri::AppHandle;
use tracing::warn;

use crate::datetime::{parse_utc, to_db};
use crate::db;
use crate::error::AppError;
use crate::notification::create_notification;

/// Remaining hours at which a reminder is sent.
const THRESHOLDS_HOURS: [i64; 8] = [24, 12, 6, 5, 4, 3, 2, 1];

/// How many tasks a combined notification lists by name.
const MAX_LISTED: usize = 3;

struct DueSoon {
    id: i64,
    title: String,
    genre_name: Option<String>,
    due_db: String,
    due: DateTime<Utc>,
    threshold: i64,
}

/// Sends a reminder for every open task that crossed a new threshold since its last reminder.
/// Returns how many tasks were reminded about.
pub fn send_due_reminders(app: &AppHandle) -> Result<usize, AppError> {
    let now = Utc::now();
    let mut conn = db::get_db_conn(app);
    let tx = conn.transaction()?;

    forget_stale_reminders(&tx)?;
    let due_soon = load_tasks_needing_reminder(&tx, now)?;
    for task in &due_soon {
        tx.execute(
            "INSERT OR IGNORE INTO task_reminders (task_id, due_datetime, threshold_hours, sent_at)
             VALUES (?1, ?2, ?3, ?4)",
            params![task.id, task.due_db, task.threshold, to_db(now)],
        )?;
    }
    tx.commit()?;

    // Only notify once the reminders are recorded, so a failure can't repeat them every minute.
    if !due_soon.is_empty() {
        let (title, body) = reminder_message(&due_soon, now);
        create_notification(app, &title, &body);
    }

    Ok(due_soon.len())
}

/// Removes records for tasks that were deleted, completed or moved to another due time.
fn forget_stale_reminders(conn: &Connection) -> Result<(), AppError> {
    conn.execute(
        "DELETE FROM task_reminders
         WHERE NOT EXISTS (
             SELECT 1 FROM tasks t
             WHERE t.id = task_reminders.task_id
               AND t.due_datetime = task_reminders.due_datetime
               AND t.completed_datetime IS NULL
         )",
        [],
    )?;
    Ok(())
}

fn load_tasks_needing_reminder(conn: &Connection, now: DateTime<Utc>) -> Result<Vec<DueSoon>, AppError> {
    let mut stmt = conn.prepare(
        "SELECT t.id, t.title, g.name, t.due_datetime,
                (SELECT MIN(r.threshold_hours) FROM task_reminders r
                 WHERE r.task_id = t.id AND r.due_datetime = t.due_datetime)
         FROM tasks t
         LEFT JOIN task_genres g ON g.id = t.genre_id
         WHERE t.due_datetime IS NOT NULL
           AND t.completed_datetime IS NULL
         ORDER BY t.due_datetime",
    )?;

    let rows = stmt.query_map([], |row| {
        Ok((
            row.get::<_, i64>(0)?,
            row.get::<_, String>(1)?,
            row.get::<_, Option<String>>(2)?,
            row.get::<_, String>(3)?,
            row.get::<_, Option<i64>>(4)?,
        ))
    })?;

    let mut due_soon = Vec::new();
    for row in rows {
        let (id, title, genre_name, due_db, last_sent) = row?;
        let due = match parse_utc(&due_db) {
            Ok(due) => due,
            Err(e) => {
                warn!(task_id = id, error = %e, "Skipping task with invalid due date");
                continue;
            }
        };
        let Some(threshold) = current_threshold(due - now) else { continue };
        if is_new_threshold(threshold, last_sent) {
            due_soon.push(DueSoon { id, title, genre_name, due_db, due, threshold });
        }
    }
    Ok(due_soon)
}

/// The smallest threshold the remaining time has reached, or `None` when the task is more than
/// 24 hours away or already due.
fn current_threshold(remaining: TimeDelta) -> Option<i64> {
    if remaining <= TimeDelta::zero() {
        return None;
    }
    THRESHOLDS_HOURS
        .iter()
        .rev()
        .copied()
        .find(|&hours| remaining <= TimeDelta::hours(hours))
}

/// Whether `threshold` is closer to the due time than the last reminder sent for it.
fn is_new_threshold(threshold: i64, last_sent: Option<i64>) -> bool {
    last_sent.map_or(true, |last| threshold < last)
}

/// Remaining time rounded up to the minute: `6 h`, `1 h 30 min`, `45 min`.
fn format_remaining(remaining: TimeDelta) -> String {
    let minutes = (remaining.num_seconds().max(0) + 59) / 60;
    match (minutes / 60, minutes % 60) {
        (0, m) => format!("{m} min"),
        (h, 0) => format!("{h} h"),
        (h, m) => format!("{h} h {m} min"),
    }
}

/// Local due time, with the weekday when it isn't today.
fn format_due(due: DateTime<Utc>, now: DateTime<Utc>) -> String {
    let due = due.with_timezone(&Local);
    if due.date_naive() == now.with_timezone(&Local).date_naive() {
        due.format("%H:%M").to_string()
    } else {
        due.format("%a %H:%M").to_string()
    }
}

fn task_label(task: &DueSoon) -> String {
    match &task.genre_name {
        Some(genre) => format!("[{genre}] {}", task.title),
        None => task.title.clone(),
    }
}

fn reminder_message(tasks: &[DueSoon], now: DateTime<Utc>) -> (String, String) {
    if let [task] = tasks {
        let title = format!("⏰ {}", task_label(task));
        let body = format!(
            "Due in {} ({})",
            format_remaining(task.due - now),
            format_due(task.due, now)
        );
        return (title, body);
    }

    let title = format!("⏰ {} tasks due soon", tasks.len());
    let mut lines: Vec<String> = tasks
        .iter()
        .take(MAX_LISTED)
        .map(|task| {
            format!(
                "{}: in {} ({})",
                task_label(task),
                format_remaining(task.due - now),
                format_due(task.due, now)
            )
        })
        .collect();
    if tasks.len() > MAX_LISTED {
        lines.push(format!("... and {} more", tasks.len() - MAX_LISTED));
    }
    (title, lines.join("\n"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mins(m: i64) -> TimeDelta {
        TimeDelta::minutes(m)
    }

    #[test]
    fn threshold_is_the_smallest_one_reached() {
        assert_eq!(current_threshold(mins(25 * 60)), None);
        assert_eq!(current_threshold(mins(24 * 60)), Some(24));
        assert_eq!(current_threshold(mins(13 * 60)), Some(24));
        assert_eq!(current_threshold(mins(12 * 60)), Some(12));
        assert_eq!(current_threshold(mins(7 * 60)), Some(12));
        assert_eq!(current_threshold(mins(6 * 60)), Some(6));
        assert_eq!(current_threshold(mins(3 * 60 + 30)), Some(4));
        assert_eq!(current_threshold(mins(60)), Some(1));
        assert_eq!(current_threshold(mins(5)), Some(1));
    }

    #[test]
    fn no_threshold_once_due() {
        assert_eq!(current_threshold(TimeDelta::zero()), None);
        assert_eq!(current_threshold(mins(-10)), None);
    }

    #[test]
    fn each_threshold_is_sent_once() {
        assert!(is_new_threshold(24, None));
        assert!(is_new_threshold(12, Some(24)));
        assert!(!is_new_threshold(12, Some(12)));
        assert!(!is_new_threshold(12, Some(6)));
    }

    #[test]
    fn remaining_time_is_rounded_up_to_the_minute() {
        assert_eq!(format_remaining(TimeDelta::hours(6)), "6 h");
        assert_eq!(format_remaining(TimeDelta::hours(6) - TimeDelta::seconds(20)), "6 h");
        assert_eq!(format_remaining(mins(90)), "1 h 30 min");
        assert_eq!(format_remaining(mins(45)), "45 min");
        assert_eq!(format_remaining(TimeDelta::seconds(10)), "1 min");
    }
}
