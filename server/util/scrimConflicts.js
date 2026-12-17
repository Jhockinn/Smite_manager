import db from "../db/connection.js";

export const SCRIM_LENGTH_HOURS = 3;

export function toDateTimeText(date) {
    const twoDigits = (number) => String(number).padStart(2, "0");
    return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}T${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}`;
}

export function addHours(dateText, hours) {
    const date = new Date(dateText);
    date.setHours(date.getHours() + hours);
    return toDateTimeText(date);
}

export function findUnavailablePlayers(teamId, scrimDate) {
    const scrimEnd = addHours(scrimDate, SCRIM_LENGTH_HOURS);

    const rows = db.prepare(`
        SELECT DISTINCT users.username
        FROM unavailability
        JOIN users ON users.id = unavailability.user_id
        WHERE unavailability.user_id IN (
            SELECT user_id FROM game_accounts WHERE team_id = ?
        )
            AND unavailability.starts_at < ? AND ? < unavailability.ends_at
        ORDER BY users.username
    `).all(teamId, scrimEnd, scrimDate);

    return rows.map((row) => row.username)
}

export function findTeamMemberIds(teamId) {
    const rows = db.prepare(`
        SELECT captain_id AS user_id FROM teams WHERE id = ?
        UNION
        SELECT user_id FROM game_accounts WHERE team_id = ?
    `).all(teamId, teamId);

    return rows.map((row) => row.user_id);
}