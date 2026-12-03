//! Datetime conventions used across the app:
//!
//! - **Database:** UTC, stored as `YYYY-MM-DD HH:MM:SS` (`DB_FORMAT`, same as SQLite's
//!   `CURRENT_TIMESTAMP`).
//! - **Frontend <-> backend:** UTC, as RFC 3339 / ISO 8601 with a `Z` suffix
//!   (`2026-12-03T10:00:00Z`). The frontend converts to local time only for display and inputs.
//! - **Local wall-clock time** is used in the backend only where a rule is defined in the user's
//!   terms (recurrences, "due today" in notifications).

use chrono::{DateTime, Local, NaiveDateTime, SecondsFormat, TimeDelta, TimeZone, Utc};

/// Format of datetimes stored in the database (always UTC).
const DB_FORMAT: &str = "%Y-%m-%d %H:%M:%S";

/// Parses a UTC datetime, either as stored in the database or as an RFC 3339 string.
pub fn parse_utc(value: &str) -> Result<DateTime<Utc>, String> {
    NaiveDateTime::parse_from_str(value, DB_FORMAT)
        .map(|naive| Utc.from_utc_datetime(&naive))
        .or_else(|_| DateTime::parse_from_rfc3339(value).map(|dt| dt.with_timezone(&Utc)))
        .map_err(|_| format!("Invalid datetime '{value}'"))
}

/// Formats a UTC datetime for the database.
pub fn to_db(dt: DateTime<Utc>) -> String {
    dt.format(DB_FORMAT).to_string()
}

/// Formats a UTC datetime for the frontend (`2026-12-03T10:00:00Z`).
pub fn to_api(dt: DateTime<Utc>) -> String {
    dt.to_rfc3339_opts(SecondsFormat::Secs, true)
}

/// Converts a datetime read from the database to the frontend format.
/// A value that cannot be parsed is passed through unchanged rather than failing the whole query.
pub fn db_to_api(value: String) -> String {
    parse_utc(&value).map(to_api).unwrap_or(value)
}

/// Parses a datetime sent by the frontend (RFC 3339, normally UTC with a `Z`) into the database
/// format. Empty or missing input means "no value".
pub fn parse_frontend_datetime(input: Option<String>) -> Result<Option<String>, String> {
    match input {
        Some(s) if !s.is_empty() => DateTime::parse_from_rfc3339(&s)
            .map(|dt| Some(to_db(dt.with_timezone(&Utc))))
            .map_err(|_| format!("Unable to parse datetime '{s}': expected ISO 8601 with a time zone")),
        _ => Ok(None),
    }
}

/// Converts a UTC datetime (database or RFC 3339 format) to local wall-clock time.
pub fn utc_to_local(value: &str) -> Result<NaiveDateTime, String> {
    Ok(parse_utc(value)?.with_timezone(&Local).naive_local())
}

/// Converts local wall-clock time to UTC.
pub fn local_to_utc(local: NaiveDateTime) -> DateTime<Utc> {
    // A time skipped by a DST jump doesn't exist locally; use the hour after it instead.
    Local.from_local_datetime(&local).earliest()
        .or_else(|| Local.from_local_datetime(&(local + TimeDelta::hours(1))).earliest())
        .map(|dt| dt.with_timezone(&Utc))
        .unwrap_or_else(|| Utc.from_utc_datetime(&local))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn frontend_iso_is_stored_as_db_utc() {
        assert_eq!(
            parse_frontend_datetime(Some("2026-12-03T10:00:00.000Z".into())),
            Ok(Some("2026-12-03 10:00:00".into()))
        );
        assert_eq!(
            parse_frontend_datetime(Some("2026-12-03T11:00:00+01:00".into())),
            Ok(Some("2026-12-03 10:00:00".into()))
        );
    }

    #[test]
    fn frontend_datetime_without_zone_is_rejected() {
        assert!(parse_frontend_datetime(Some("2026-12-03T10:00".into())).is_err());
        assert!(parse_frontend_datetime(Some("2026-12-03 10:00:00".into())).is_err());
    }

    #[test]
    fn empty_frontend_datetime_is_none() {
        assert_eq!(parse_frontend_datetime(None), Ok(None));
        assert_eq!(parse_frontend_datetime(Some(String::new())), Ok(None));
    }

    #[test]
    fn db_values_are_sent_as_iso_utc() {
        assert_eq!(db_to_api("2026-12-03 10:00:00".into()), "2026-12-03T10:00:00Z");
        assert_eq!(db_to_api("2026-12-03T10:00:00Z".into()), "2026-12-03T10:00:00Z");
    }
}
