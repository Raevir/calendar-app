CREATE TABLE tasks_new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER,
    genre_id INTEGER,
    title TEXT NOT NULL,
    description TEXT,
    due_datetime TEXT,
    completed_datetime TEXT DEFAULT NULL,
    background_image TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES task_categories(id),
    FOREIGN KEY (genre_id) REFERENCES task_genres(id)
);

INSERT INTO tasks_new (
    id,
    category_id,
    genre_id,
    title,
    description,
    due_datetime,
    completed_datetime,
    background_image,
    created_at
)
SELECT 
    id,
    category_id,
    genre_id,
    title,
    description,
    due_datetime,
    CASE 
        WHEN completed = 1 THEN strftime('%Y-%m-%d %H:%M:%S', 'now')
        ELSE NULL
    END as completed_datetime,
    background_image,
    created_at
FROM tasks;

DROP TABLE tasks;

ALTER TABLE tasks_new RENAME TO tasks;