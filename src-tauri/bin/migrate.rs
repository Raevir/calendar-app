use rusqlite::{Connection, Result};
use std::env;
use std::fs;
use std::path::{PathBuf};

fn main() -> Result<()> {
    let args: Vec<String> = env::args().collect();
    
    let db_path = if args.len() > 1 {
        PathBuf::from(&args[1])
    } else {
        std::process::exit(1);
    };
    
    println!("Using database at: {}", db_path.display());
    
    if !db_path.exists() {
        eprintln!("Database file not found: {}", db_path.display());
        std::process::exit(1);
    }
    
    let mut conn = Connection::open(&db_path)?;
    
    let migration_sql = fs::read_to_string("migrations/01_tasks__add__completed_datetime.sql")
        .expect("Failed to read migration file");
    
    let tx = conn.transaction()?;
    
    tx.execute_batch(&migration_sql)?;
    
    tx.commit()?;
    
    println!("Migration completed successfully!");
    Ok(())
}