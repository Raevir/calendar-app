use rusqlite::{Connection, Result};
use std::env;
use std::fs;
use std::path::PathBuf;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().collect();
    
    if args.len() < 2 {
        eprint!("usage: cargo run --bin migrate <migration_id> <db_path?>");
        std::process::exit(1);
    }

    let migration_id = &args[1];

    let db_path = if args.len() > 2 {
        PathBuf::from(&args[2])
    } else {
        get_default_db_path()
    };

    println!("Applying migration: {}", migration_id);
    println!("Using database: {}", db_path.display());
    
    let mut conn = Connection::open(&db_path)?;

    let migrations_dir = PathBuf::from("src/migrations");

    let migration_prefix = format!("{:03}", migration_id.parse::<u32>()?);

    let migration_file = fs::read_dir(&migrations_dir)?
        .filter_map(|entry| entry.ok())
        .map(|entry| entry.path())
        .find(|path| {
            path.file_name()
                .and_then(|n| n.to_str())
                .map(|name| name.starts_with(&migration_prefix))
                .unwrap_or(false)
        })
        .expect("Migration file not found");
    
    println!("Found migration file: {}", migration_file.display());
    
    let migration_sql  = fs::read_to_string(&migration_file)?;

    let tx = conn.transaction()?;
    tx.execute_batch(&migration_sql)?;
    tx.commit()?;

    println!("Migration applied successfully");

    Ok(())
}

fn get_default_db_path() -> PathBuf {
    let mut dir = dirs::data_dir().expect("failed to get data dir");
    dir.push("local.calendar.app");
    dir.push("calendar.sqlite");

    if !dir.exists() {
        println!("Data dir does not exist: {}", dir.display());
        std::process::exit(1);
    }

    println!("Reading data dir: {}", dir.display());

    dir
}
