//! Recurring tasks.
//!
//! A recurring task describes one period: it starts at `created_at` and is due at `due_datetime`.
//! When the next period's start time arrives, a copy of the task is inserted for that period and
//! the recurrence moves to the copy (the original task becomes a normal, one-off task).
//!
//! All date maths happens in local wall-clock time, so "every 7 days at 18:00" and
//! "on day 1 of the month" mean what the user sees, regardless of UTC offset or DST.

use std::time::Duration;

use chrono::{Datelike, Days, Local, Months, NaiveDate, NaiveDateTime};
use rusqlite::{params, Transaction};
use tauri::{AppHandle, Emitter};
use tracing::{error, info, warn};

use crate::datetime::{local_to_utc, to_api, to_db, utc_to_local};
use crate::db;
use crate::error::AppError;
use crate::notification::create_notification;
use crate::tasks::{get_tasks, GetTasksDto, Task};

/// How often the scheduler checks for recurring tasks to create.
const CHECK_INTERVAL: Duration = Duration::from_secs(60);

/// Event emitted to the frontend when new tasks were created in the background.
pub const TASKS_CHANGED_EVENT: &str = "tasks-changed";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Recurrence {
    /// Every N days after the previous start.
    EveryDays(u32),
    /// On this day of every month (clamped to the month's last day, e.g. 31 -> Feb 28).
    DayOfMonth(u32),
}

/// One period of a recurring task, in local wall-clock time.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Occurrence {
    pub start: NaiveDateTime,
    pub due: Option<NaiveDateTime>,
}

impl Recurrence {
    /// Builds a rule from the `recurrence_type` / `recurrence_value` columns.
    pub fn parse(kind: &str, value: i64) -> Result<Self, String> {
        match kind {
            "days" => u32::try_from(value)
                .ok()
                .filter(|days| *days >= 1)
                .map(Recurrence::EveryDays)
                .ok_or_else(|| format!("'days' recurrence needs a positive number, got {value}")),
            "month" => u32::try_from(value)
                .ok()
                .filter(|day| (1..=31).contains(day))
                .map(Recurrence::DayOfMonth)
                .ok_or_else(|| format!("'month' recurrence needs a day between 1 and 31, got {value}")),
            _ => Err(format!("Unknown recurrence type '{kind}'")),
        }
    }

    /// The period directly after `current`. The start always moves strictly forward.
    pub fn next(self, current: &Occurrence) -> Option<Occurrence> {
        match self {
            Recurrence::EveryDays(n) => {
                let step = Days::new(n.into());
                Some(Occurrence {
                    start: current.start.checked_add_days(step)?,
                    due: match current.due {
                        Some(due) => Some(due.checked_add_days(step)?),
                        None => None,
                    },
                })
            }
            Recurrence::DayOfMonth(day) => {
                let date = current.start.date();
                let this_month = clamped_date(date.year(), date.month(), day)?;
                let start_date = if date.day() < this_month.day() {
                    this_month
                } else {
                    let next_month = date.with_day(1)?.checked_add_months(Months::new(1))?;
                    clamped_date(next_month.year(), next_month.month(), day)?
                };

                Some(Occurrence {
                    start: start_date.and_time(current.start.time()),
                    // Same day of month and time as the previous due date, one month later.
                    due: match current.due {
                        Some(due) => Some(due.checked_add_months(Months::new(1))?),
                        None => None,
                    },
                })
            }
        }
    }
}

/// The most recent period after `current` that has already started, skipping any periods missed
/// while the app was closed. `None` if the next period hasn't started yet.
pub fn latest_started_occurrence(
    rule: Recurrence,
    current: &Occurrence,
    now: NaiveDateTime,
) -> Option<Occurrence> {
    let mut latest = rule.next(current).filter(|o| o.start <= now)?;
    while let Some(next) = rule.next(&latest).filter(|o| o.start <= now) {
        latest = next;
    }
    Some(latest)
}

fn clamped_date(year: i32, month: u32, day: u32) -> Option<NaiveDate> {
    let first = NaiveDate::from_ymd_opt(year, month, 1)?;
    let last_day = first.checked_add_months(Months::new(1))?.pred_opt()?.day();
    first.with_day(day.min(last_day))
}

/// Runs `process_recurring_tasks` now and then every `CHECK_INTERVAL` on a background thread.
pub fn start_scheduler(app: AppHandle) {
    std::thread::spawn(move || loop {
        match process_recurring_tasks(&app) {
            Ok(0) => {}
            Ok(created) => {
                info!(created, "Created recurring tasks");
                if let Err(e) = app.emit(TASKS_CHANGED_EVENT, ()) {
                    warn!(error = %e, "Failed to notify frontend about new tasks");
                }
            }
            Err(e) => error!(error = %e, "Recurring task processing failed"),
        }
        std::thread::sleep(CHECK_INTERVAL);
    });
}

struct RecurringTask {
    id: i64,
    title: String,
    description: Option<String>,
    created_at: String,
    due_datetime: Option<String>,
    recurrence_type: String,
    recurrence_value: i64,
    category_id: Option<i64>,
    genre_id: Option<i64>,
    genre_name: Option<String>,
    background_image: Option<String>,
}

struct CreatedTask {
    title: String,
    genre_name: Option<String>,
    due: Option<NaiveDateTime>,
}

/// Creates the successor of every recurring task whose next period has started.
/// Returns how many tasks were created.
pub fn process_recurring_tasks(app: &AppHandle) -> Result<usize, AppError> {
    let now = Local::now().naive_local();
    let mut conn = db::get_db_conn(app);
    let tx = conn.transaction()?;

    let mut created = Vec::new();
    for task in load_recurring_tasks(&tx)? {
        let next = match successor_of(&task, now) {
            Ok(Some(next)) => next,
            Ok(None) => continue,
            Err(e) => {
                warn!(task_id = task.id, error = %e, "Skipping invalid recurring task");
                continue;
            }
        };

        insert_successor(&tx, &task, &next)?;
        info!(task_id = task.id, title = %task.title, "Created next occurrence of recurring task");

        created.push(CreatedTask {
            title: task.title,
            genre_name: task.genre_name,
            due: next.due,
        });
    }

    tx.commit()?;

    // Only notify once the new tasks are actually saved.
    for task in &created {
        let title = match &task.genre_name {
            Some(genre) => format!("Task created for {genre}"),
            None => "Recurring task created".to_string(),
        };
        let body = match task.due {
            Some(due) => format!("{} | Due: {}", task.title, due.format("%Y-%m-%d %H:%M")),
            None => task.title.clone(),
        };
        create_notification(app, &title, &body);
    }

    Ok(created.len())
}

fn load_recurring_tasks(tx: &Transaction) -> Result<Vec<RecurringTask>, AppError> {
    let mut stmt = tx.prepare(
        "SELECT t.id, t.title, t.description, t.created_at, t.due_datetime,
                t.recurrence_type, t.recurrence_value,
                t.category_id, t.genre_id, g.name, t.background_image
         FROM tasks t
         LEFT JOIN task_genres g ON t.genre_id = g.id
         WHERE t.recurrence_type IS NOT NULL
           AND t.recurrence_value IS NOT NULL",
    )?;

    let tasks = stmt
        .query_map([], |row| {
            Ok(RecurringTask {
                id: row.get(0)?,
                title: row.get(1)?,
                description: row.get(2)?,
                created_at: row.get(3)?,
                due_datetime: row.get(4)?,
                recurrence_type: row.get(5)?,
                recurrence_value: row.get(6)?,
                category_id: row.get(7)?,
                genre_id: row.get(8)?,
                genre_name: row.get(9)?,
                background_image: row.get(10)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(tasks)
}

fn occurrence_from_db(created_at: &str, due_datetime: Option<&str>) -> Result<Occurrence, String> {
    Ok(Occurrence {
        start: utc_to_local(created_at)?,
        due: due_datetime.map(utc_to_local).transpose()?,
    })
}

fn successor_of(task: &RecurringTask, now: NaiveDateTime) -> Result<Option<Occurrence>, String> {
    let rule = Recurrence::parse(&task.recurrence_type, task.recurrence_value)?;
    let current = occurrence_from_db(&task.created_at, task.due_datetime.as_deref())?;
    Ok(latest_started_occurrence(rule, &current, now))
}

/// Previews the task that the scheduler will create next for a recurring task (nothing is saved).
/// The preview keeps the source task's id. Returns `None` for non-recurring tasks.
fn preview_next(task: Task, now: NaiveDateTime) -> Result<Option<Task>, String> {
    let (Some(kind), Some(value)) = (task.recurrence_type.as_deref(), task.recurrence_value) else {
        return Ok(None);
    };
    let rule = Recurrence::parse(kind, value)?;
    let current = occurrence_from_db(&task.created_at, task.due_datetime.as_deref())?;

    // Normally the next period; if its start has already passed (the scheduler hasn't run yet),
    // the one that will actually be created.
    let next = latest_started_occurrence(rule, &current, now).or_else(|| rule.next(&current));

    Ok(next.map(|next| Task {
        created_at: to_api(local_to_utc(next.start)),
        due_datetime: next.due.map(|due| to_api(local_to_utc(due))),
        completed_datetime: None,
        ..task
    }))
}

/// The tasks that recurring tasks will create next, using the same filters as `get_tasks`.
#[tauri::command]
pub fn get_upcoming_tasks(app: AppHandle, dto: GetTasksDto) -> Result<Vec<Task>, String> {
    let dto = GetTasksDto {
        recurring: Some("recurring".into()),
        // Completed tasks still recur, so don't let the completion filter hide them.
        completed: Some("all".into()),
        ..dto
    };
    let now = Local::now().naive_local();

    let mut upcoming = Vec::new();
    for task in get_tasks(app, dto)? {
        let id = task.id;
        match preview_next(task, now) {
            Ok(Some(preview)) => upcoming.push(preview),
            Ok(None) => {}
            Err(e) => warn!(task_id = id, error = %e, "Cannot preview recurring task"),
        }
    }

    upcoming.sort_by(|a, b| {
        (a.due_datetime.is_none(), &a.due_datetime, &a.created_at)
            .cmp(&(b.due_datetime.is_none(), &b.due_datetime, &b.created_at))
    });

    Ok(upcoming)
}

/// Inserts the copy for the new period and moves the recurrence from the old task to it.
fn insert_successor(tx: &Transaction, task: &RecurringTask, next: &Occurrence) -> Result<(), AppError> {
    tx.execute(
        "INSERT INTO tasks (created_at, due_datetime, category_id, genre_id, title, description,
                            recurrence_type, recurrence_value, background_image)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            to_db(local_to_utc(next.start)),
            next.due.map(|due| to_db(local_to_utc(due))),
            task.category_id,
            task.genre_id,
            task.title,
            task.description,
            task.recurrence_type,
            task.recurrence_value,
            task.background_image,
        ],
    )?;

    tx.execute(
        "UPDATE tasks SET recurrence_type = NULL, recurrence_value = NULL WHERE id = ?1",
        params![task.id],
    )?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn dt(s: &str) -> NaiveDateTime {
        NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M").unwrap()
    }

    fn occ(start: &str, due: Option<&str>) -> Occurrence {
        Occurrence { start: dt(start), due: due.map(dt) }
    }

    #[test]
    fn parse_validates_values() {
        assert_eq!(Recurrence::parse("days", 7), Ok(Recurrence::EveryDays(7)));
        assert_eq!(Recurrence::parse("month", 31), Ok(Recurrence::DayOfMonth(31)));
        assert!(Recurrence::parse("days", 0).is_err());
        assert!(Recurrence::parse("month", 32).is_err());
        assert!(Recurrence::parse("week", 1).is_err());
    }

    #[test]
    fn every_days_moves_start_and_due() {
        let next = Recurrence::EveryDays(7).next(&occ("2026-01-01 10:00", Some("2026-01-03 18:00")));
        assert_eq!(next, Some(occ("2026-01-08 10:00", Some("2026-01-10 18:00"))));
    }

    #[test]
    fn day_of_month_goes_to_next_month_when_day_passed() {
        let next = Recurrence::DayOfMonth(1).next(&occ("2026-01-15 09:00", Some("2026-01-20 18:00")));
        assert_eq!(next, Some(occ("2026-02-01 09:00", Some("2026-02-20 18:00"))));
    }

    #[test]
    fn day_of_month_stays_in_month_when_day_ahead() {
        let next = Recurrence::DayOfMonth(20).next(&occ("2026-01-05 09:00", Some("2026-01-10 18:00")));
        assert_eq!(next, Some(occ("2026-01-20 09:00", Some("2026-02-10 18:00"))));
    }

    #[test]
    fn day_of_month_clamps_to_short_months() {
        let rule = Recurrence::DayOfMonth(31);
        let feb = rule.next(&occ("2026-01-31 09:00", None)).unwrap();
        assert_eq!(feb.start, dt("2026-02-28 09:00"));
        let mar = rule.next(&feb).unwrap();
        assert_eq!(mar.start, dt("2026-03-31 09:00"));
    }

    #[test]
    fn nothing_created_before_next_start() {
        let current = occ("2026-01-01 10:00", None);
        let rule = Recurrence::EveryDays(7);
        assert_eq!(latest_started_occurrence(rule, &current, dt("2026-01-08 09:59")), None);
        assert!(latest_started_occurrence(rule, &current, dt("2026-01-08 10:00")).is_some());
    }

    #[test]
    fn missed_periods_are_skipped() {
        let current = occ("2026-01-01 10:00", Some("2026-01-02 10:00"));
        let latest = latest_started_occurrence(Recurrence::EveryDays(7), &current, dt("2026-01-30 12:00"));
        assert_eq!(latest, Some(occ("2026-01-29 10:00", Some("2026-01-30 10:00"))));
    }
}
