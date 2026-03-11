use chrono::{DateTime, Local, Duration, NaiveDateTime, TimeZone, Utc};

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

pub fn add_interval(date1: &str, date2: &str) -> Result<String, String> {
    let dt1 = NaiveDateTime::parse_from_str(&date1, "%Y-%m-%d %H:%M:%S")
        .map_err(|e| format!("Failed to parse date1: {}", e))?;
    let dt2 = NaiveDateTime::parse_from_str(&date2, "%Y-%m-%d %H:%M:%S")
        .map_err(|e| format!("Failed to parse date2: {}", e))?;

    let interval = dt1 - dt2;

    let new_dt = dt1 + interval;

    Ok(new_dt.format("%Y-%m-%d %H:%M:%S").to_string())
}