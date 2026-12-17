import { Router } from "express";
import db from "../db/connection.js";
import { isLoggedIn } from "../middleware/auth.js";
import { findUnavailablePlayers, toDateTimeText } from "../util/scrimConflicts.js";

const router = Router();

router.get("/api/home", isLoggedIn, (req, res) => {
    const userId = req.session.user.id;

    const teams = db.prepare(`
        SELECT id, name, captain_id
        FROM teams
        WHERE captain_id = ?
            OR id IN (SELECT team_id FROM game_accounts WHERE user_id = ? AND team_id IS NOT NULL)
        ORDER BY name
    `).all(userId, userId);

    const teamIds = teams.map((team) => team.id);
    if (teamIds.length === 0) {
        return res.send({ data: { teams, nextScrim: null } });
    }

    const placeholders = teamIds.map(() => "?").join(", ");

    const nextScrim = db.prepare(`
        SELECT scrims.*, requesting.name AS requesting_team_name, invited.name AS invited_team_name
        FROM scrims
        JOIN teams AS requesting ON requesting.id = scrims.requesting_team_id
        JOIN teams AS invited ON invited.id = scrims.invited_team_id
        WHERE scrims.status = 'accepted'
            AND scrims.date >= ?
            AND (scrims.requesting_team_id IN (${placeholders}) OR scrims.invited_team_id IN (${placeholders}))
        ORDER BY scrims.date
        LIMIT 1
    `).get(toDateTimeText(new Date()), ...teamIds, ...teamIds);

    if (!nextScrim) {
        return res.send({ data: { teams, nextScrim: null } });
    }

    const myTeamId = teamIds.includes(nextScrim.requesting_team_id) ? nextScrim.requesting_team_id : nextScrim.invited_team_id;
    nextScrim.my_team_id = myTeamId;
    nextScrim.conflicts = findUnavailablePlayers(myTeamId, nextScrim.date);

    res.send({ data: { teams, nextScrim } });
});

export default router;