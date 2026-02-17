use chrono::{Local, Duration, NaiveDateTime, TimeZone, Utc};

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

    let datetime_str = input
        .replace('T', " ")
        .trim()
        .to_string();

    let naive = if datetime_str.contains(':') {
        if datetime_str.len() <= 10 {
            NaiveDateTime::parse_from_str(
                &format!("{} 00:00:00", datetime_str),
                "%Y-%m-%d %H:%M:%S"
            )
        } else if datetime_str.len() <= 16 {
            NaiveDateTime::parse_from_str(
                &format!("{}:00", datetime_str),
                "%Y-%m-%d %H:%M:%S"
            )
        } else {
            NaiveDateTime::parse_from_str(&datetime_str, "%Y-%m-%d %H:%M:%S")
        }
    } else {
        NaiveDateTime::parse_from_str(
            &format!("{} 00:00:00", datetime_str),
            "%Y-%m-%d %H:%M:%S"
        )
    }.map_err(|e| format!("Invalid datetime format '{}': {}", input, e))?;

    let local = Local.from_local_datetime(&naive)
        .single()
        .ok_or_else(|| format!("Ambiguous local time: {}", naive))?;
    
    let utc = local.with_timezone(&Utc);
    
    Ok(Some(utc.format("%Y-%m-%d %H:%M:%S").to_string()))
}
