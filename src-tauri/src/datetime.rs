use chrono::{DateTime, Local, Duration, NaiveDateTime, TimeZone, Utc, NaiveDate, Datelike};
use thiserror::Error;
#[derive(Error, Debug)]
pub enum RecurrenceError {
    #[error("Invalid datetime format: {0}")]
    InvalidDateTime(String),
    #[error("Invalid recurrence type: {0}")]
    InvalidRecurrenceType(String),
    #[error("Invalid recurrence value: {0}")]
    InvalidRecurrenceValue(String),
    #[error("Date calculation error: {0}")]
    CalculationError(String),
}

pub fn get_date_range_utc(days_ahead: i64) -> (String, String) {
    let today = Utc::now().date_naive();
    let future = today + Duration::days(days_ahead);
    (
        today.format("%Y-%m-%d").to_string(),
        future.format("%Y-%m-%d").to_string()
    )
}

pub fn parse_frontend_datetime(input: Option<String>) -> Result<Option<String>, String> {
    let input = match input {
        Some(s) if !s.is_empty() => s,
        _ => return Ok(None),
    };

    let utc_datetime = 
        DateTime::parse_from_rfc3339(&input)
            .map(|dt| dt.with_timezone(&Utc))
            .or_else(|_| NaiveDateTime::parse_from_str(&input, "%Y-%m-%dT%H:%M")
                .map(|dt| Local.from_local_datetime(&dt).unwrap().with_timezone(&Utc)))
            .or_else(|_| DateTime::parse_from_str(&input, "%Y-%m-%dT%H:%M:%S%.3fZ")
                .map(|dt| dt.with_timezone(&Utc)))
            .or_else(|_| DateTime::parse_from_str(&input, "%Y-%m-%dT%H:%M:%SZ")
                .map(|dt| dt.with_timezone(&Utc)))
            .map_err(|_| format!("Unable to parse datetime: '{}'", input))?;

    Ok(Some(utc_datetime.format("%Y-%m-%d %H:%M:%S").to_string()))
}

pub fn calculate_next_due(due_datetime: &str, recurrence_type: &str, recurrence_value: i64) -> Result<String, RecurrenceError> {
    let current_due = NaiveDateTime::parse_from_str(due_datetime, "%Y-%m-%d %H:%M:%S")
        .map_err(|e| RecurrenceError::InvalidDateTime(e.to_string()))?;
    
    match recurrence_type {
        "days" | "month" => {},
        _ => return Err(RecurrenceError::InvalidRecurrenceType(
            format!("Recurrence type must be 'days' or 'month', got '{}'", recurrence_type)
        )),
    }
    
    let next_due = match recurrence_type {
        "days" => calculate_days_recurrence(current_due, recurrence_value)?,
        "month" => calculate_month_recurrence(current_due, recurrence_value)?,
        _ => unreachable!(),
    };
    
    Ok(next_due.format("%Y-%m-%d %H:%M:%S").to_string())
}

fn calculate_days_recurrence(
    current_due: NaiveDateTime,
    days: i64,
) -> Result<NaiveDateTime, RecurrenceError> {
    if days <= 0 {
        return Err(RecurrenceError::InvalidRecurrenceValue(
            format!("Days recurrence value must be positive, got {}", days)
        ));
    }
    
    match chrono::Duration::try_days(days) {
        Some(duration) => Ok(current_due + duration),
        None => Err(RecurrenceError::CalculationError(
            format!("Failed to add {} days to date", days)
        )),
    }
}

fn calculate_month_recurrence(
    current_due: NaiveDateTime,
    target_day: i64,
) -> Result<NaiveDateTime, RecurrenceError> {
    if target_day < 1 || target_day > 31 {
        return Err(RecurrenceError::InvalidRecurrenceValue(
            format!("Day of month must be between 1 and 31, got {}", target_day)
        ));
    }
    
    let target_day = target_day as u32;
    let current_date = current_due.date();
    let current_year = current_date.year();
    let current_month = current_date.month();
    let current_day = current_date.day();
    
    let (next_year, next_month) = if current_day >= target_day {
        if current_month == 12 {
            (current_year + 1, 1)
        } else {
            (current_year, current_month + 1)
        }
    } else {
        (current_year, current_month)
    };
    
    let valid_day = get_last_valid_day(next_year, next_month, target_day)
        .ok_or_else(|| RecurrenceError::CalculationError(
            format!("Could not determine valid day for {}-{}-{}", next_year, next_month, target_day)
        ))?;
    
    let next_date = NaiveDate::from_ymd_opt(next_year, next_month, valid_day)
        .ok_or_else(|| RecurrenceError::CalculationError(
            format!("Invalid date: {}-{}-{}", next_year, next_month, valid_day)
        ))?;
    
    Ok(NaiveDateTime::new(next_date, current_due.time()))
}

fn get_last_valid_day(year: i32, month: u32, target_day: u32) -> Option<u32> {
    if NaiveDate::from_ymd_opt(year, month, target_day).is_some() {
        Some(target_day)
    } else {
        for day in (28..=31).rev() {
            if NaiveDate::from_ymd_opt(year, month, day).is_some() {
                return Some(day);
            }
        }
        unreachable!()
    }
}
