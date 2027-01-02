import Database from 'better-sqlite3'
import { app } from 'electron'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

let db: Database.Database

export function getLessonStorageDirectory(): string {
    const directory = path.join(app.getPath('userData'), 'lessons')
    mkdirSync(directory, { recursive: true })
    return directory
}

export function initializeDatabase() {
    const databasePath = path.join(app.getPath('userData'), 'tutoring.sqlite')

    db = new Database(databasePath)

    db.pragma('foreign_keys = ON')

    db.exec(`
    CREATE TABLE IF NOT EXISTS TOPIC (
      topic_id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      parent_id INTEGER,
      FOREIGN KEY (parent_id) REFERENCES TOPIC(topic_id)
    );

    CREATE TABLE IF NOT EXISTS STUDENT (
      student_id INTEGER PRIMARY KEY AUTOINCREMENT,
      first_name TEXT NOT NULL,
      middle_name TEXT NOT NULL DEFAULT '',
      last_name TEXT NOT NULL,
      parent_first_name TEXT NOT NULL DEFAULT '',
      parent_middle_name TEXT NOT NULL DEFAULT '',
      parent_last_name TEXT NOT NULL DEFAULT '',
      email TEXT,
      is_parent_email INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      name TEXT GENERATED ALWAYS AS (
        first_name || ' ' ||
        CASE WHEN middle_name = '' THEN '' ELSE middle_name || ' ' END ||
        last_name
      ) VIRTUAL
    );

    CREATE TABLE IF NOT EXISTS LESSON (
      lesson_id INTEGER PRIMARY KEY AUTOINCREMENT,
      topic_id INTEGER,
      title TEXT NOT NULL,
      date TEXT,
      storage_location INTEGER NOT NULL DEFAULT 0,
      taught INTEGER NOT NULL DEFAULT 0,
      drive_file_id TEXT,
      FOREIGN KEY (topic_id) REFERENCES TOPIC(topic_id)
    );

    CREATE TABLE IF NOT EXISTS STUDENT_LESSONS (
      student_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      PRIMARY KEY (student_id, lesson_id),
      FOREIGN KEY (student_id) REFERENCES STUDENT(student_id)
        ON DELETE CASCADE,
      FOREIGN KEY (lesson_id) REFERENCES LESSON(lesson_id)
        ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS APP_SETTING (
    setting_key TEXT PRIMARY KEY,
    setting_value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS APP_SECRET (
    secret_key TEXT PRIMARY KEY,
    encrypted_value TEXT NOT NULL
  );
  `)

    const lessonColumns = db.pragma('table_info(LESSON)') as { name: string }[]

    if (!lessonColumns.some((column) => column.name === 'drive_file_id')) {
        db.exec('ALTER TABLE LESSON ADD COLUMN drive_file_id TEXT')
    }

    const studentColumns = db.pragma('table_info(STUDENT)') as { name: string }[]

    if (!studentColumns.some((column) => column.name === 'is_active')) {
        db.exec('ALTER TABLE STUDENT ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1')
    }

    console.log('Database initialized:', databasePath)

    getLessonStorageDirectory()

    return db
}

export function getDatabase() {
    if (!db) {
        throw new Error('Database has not been initialized')
    }

    return db
}
