use crate::db;
use crate::datetime;
use crate::images;
use tauri::Manager;
use rusqlite::{params, params_from_iter, Connection, ToSql};
use serde::{Deserialize, Serialize};

#[derive(Serialize)]
pub struct Reccurence {
    pub id: i64,
    pub create_datetime: Option<String>,
    pub due_datetime: Option<String>
}

#[tauri::command]
pub fn create_recurrence(app: tauri::AppHandle) {

}

#[tauri::command]
pub fn delete_recurrence() {

}

#[tauri::command]
pub fn update_recurrence() {

}
