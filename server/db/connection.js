import { DatabaseSync } from 'node:sqlite';

const db = new DatabaseSync('scrim_manager.db');

db.exec("PRAGMA foreign_keys = ON");

export default db;