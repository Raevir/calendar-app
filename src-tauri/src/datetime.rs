use chrono::{DateTime, Duration, Local, NaiveDateTime, TimeDelta, TimeZone, Utc};

/// Format of datetimes stored in the database (always UTC).
const DB_FORMAT: &str = "%Y-%m-%d %H:%M:%S";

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

/// Converts a UTC datetime as stored in the database to local wall-clock time.
pub fn db_utc_to_local(value: &str) -> Result<NaiveDateTime, String> {
    let utc = NaiveDateTime::parse_from_str(value, DB_FORMAT)
        .map_err(|e| format!("Invalid datetime '{}': {}", value, e))?;
    Ok(Utc.from_utc_datetime(&utc).with_timezone(&Local).naive_local())
}

/// Converts local wall-clock time to the UTC format stored in the database.
pub fn local_to_db_utc(local: NaiveDateTime) -> String {
    // A time skipped by a DST jump doesn't exist locally; use the hour after it instead.
    let resolved = Local.from_local_datetime(&local).earliest()
        .or_else(|| Local.from_local_datetime(&(local + TimeDelta::hours(1))).earliest());

    match resolved {
        Some(dt) => dt.with_timezone(&Utc).format(DB_FORMAT).to_string(),
        None => local.format(DB_FORMAT).to_string(),
    }
}
