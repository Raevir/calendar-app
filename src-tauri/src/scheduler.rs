//! Background jobs, run together once a minute on one thread.
//!
//! Recurring tasks are created before reminders are checked, so a new occurrence that is already
//! close to its due time gets its reminder in the same pass.

use std::time::Duration;

use tauri::{AppHandle, Emitter};
use tracing::{error, info, warn};

use crate::recurrences::{process_recurring_tasks, TASKS_CHANGED_EVENT};
use crate::reminders::send_due_reminders;

/// How often the background jobs run.
const CHECK_INTERVAL: Duration = Duration::from_secs(60);

/// Runs all background jobs now and then every `CHECK_INTERVAL` on a background thread.
pub fn start(app: AppHandle) {
    std::thread::spawn(move || loop {
        run_jobs(&app);
        std::thread::sleep(CHECK_INTERVAL);
    });
}

/// Runs each job once. A failing job is logged and does not stop the others.
fn run_jobs(app: &AppHandle) {
    match process_recurring_tasks(app) {
        Ok(0) => {}
        Ok(created) => {
            info!(created, "Created recurring tasks");
            if let Err(e) = app.emit(TASKS_CHANGED_EVENT, ()) {
                warn!(error = %e, "Failed to notify frontend about new tasks");
            }
        }
        Err(e) => error!(error = %e, "Recurring task processing failed"),
    }

    match send_due_reminders(app) {
        Ok(0) => {}
        Ok(sent) => info!(sent, "Sent due-task reminders"),
        Err(e) => error!(error = %e, "Due-task reminder check failed"),
    }
}
