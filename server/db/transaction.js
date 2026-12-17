import db from "./connection.js";

export function runInTransaction(work) {
    db.exec("BEGIN");
    try {
        const result = work();
        db.exec("COMMIT");
        return result;
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
}