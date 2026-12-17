import db from "../db/connection.js";
import { Router } from "express";
import { isLoggedIn } from "../middleware/auth.js";
import { runInTransaction } from "../db/transaction.js";
import { notifyUser } from "../util/socket.js";
import { findUnavailablePlayers } from "../util/scrimConflicts.js";


const router = Router();

const VALID_POSITIONS = ["solo", "jungle", "mid", "adc", "support"];


function findTeam (req, res) {
    const team = db.prepare(`
        SELECT teams.*, users.username AS captain_name
        FROM teams
        JOIN users ON users.id = teams.captain_id
        WHERE teams.id = ?
    `).get(Number(req.params.id));

    if (!team) {
        res.status(404).send({ error: "Team not found" });
        return null;
    }
    return team;
}

function isCaptain(team, req, res) {
    if (team.captain_id !== req.session.user.id) {
        res.status(403).send({ error: "Only the team captain can do this" });
        return false;
    }
    return true;
};

function isTeamMember(team, userId) {
    if (team.captain_id === userId) {
        return true;
    };
    const account = db.prepare("SELECT id FROM game_accounts WHERE team_id = ? AND user_id = ?").get(team.id, userId);
    return account !== undefined;
}

function monthRange(month) {
    const [year, monthNumber] = month.split("-").map(Number);

    const next = new Date(year, monthNumber, 1);
    const nextMonth = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, "0")}`;

    return { start: `${month}-01T00:00`, end: `${nextMonth}-01T00:00`}
};


router.get("/api/teams", (req, res) => {
    const missing = req.query.missing;

    if (!missing) {
        const teams = db.prepare(`
            SELECT teams.*, users.username AS captain_name, COUNT(game_accounts.id) AS player_count
            FROM teams
            JOIN users ON users.id = teams.captain_id
            LEFT JOIN game_accounts ON game_accounts.team_id = teams.id
            GROUP BY teams.id
            ORDER BY teams.name
        `).all();

        return res.send({ data: teams });
    }

    if (!VALID_POSITIONS.includes(missing)) {
        return res.status(400).send({ error: `missing must be one of: ${VALID_POSITIONS.join(", ")}`});
    }

    const teams = db.prepare(`
        SELECT teams.*, users.username AS captain_name, COUNT(game_accounts.id) AS player_count
        FROM teams
        JOIN users ON users.id = teams.captain_id
        LEFT JOIN game_accounts ON game_accounts.team_id = teams.id
        WHERE teams.id NOT IN (
            SELECT team_id FROM game_accounts
            WHERE position = ? AND team_id IS NOT NULL
        )
        GROUP BY teams.id
        HAVING player_count < 5
        ORDER BY teams.name
    `).all(missing);

    res.send({ data: teams });
});

router.get("/api/teams/:id", (req, res) => {
    const team = findTeam(req, res);
    if (!team) {
        return;
    }

    team.players = db.prepare(`
        SELECT game_accounts.id, game_accounts.ign, game_accounts.rank, game_accounts.rating, game_accounts.position, users.username
        FROM game_accounts
        JOIN users ON users.id = game_accounts.user_id
        WHERE game_accounts.team_id = ?
        ORDER BY game_accounts.position
    `).all(team.id);

    res.send({ data: team });
});

router.get("/api/teams/:id/scrims", (req, res) => {
    const team = findTeam(req, res);
    if (!team) {
        return;
    }

    const teamScrims = db.prepare(`
        SELECT scrims.*, requesting.name AS requesting_team_name, invited.name AS invited_team_name
        FROM scrims
        JOIN teams AS requesting ON requesting.id = scrims.requesting_team_id
        JOIN teams AS invited ON invited.id = scrims.invited_team_id
        WHERE scrims.requesting_team_id = ? OR scrims.invited_team_id = ?
        ORDER BY scrims.date
    `).all(team.id, team.id);

    res.send({ data: teamScrims });
});

router.get("/api/teams/:id/calendar", isLoggedIn, (req, res) => {
    const team = findTeam(req, res);
    if (!team) {
        return;
    }

    if (!isTeamMember(team, req.session.user.id)) {
        return res.status(403).send({ error: "Only members of the team can see its calendar" });
    }

    const month = req.query.month;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? "")) {
        return res.status(400).send({ error: "month must look like 2027-02" });
    }

    const { start, end } = monthRange(month);

    const scrims = db.prepare(`
        SELECT scrims.*, requesting.name AS requesting_team_name, invited.name AS invited_team_name
        FROM scrims
        JOIN teams AS requesting ON requesting.id = scrims.requesting_team_id
        JOIN teams AS invited ON invited.id = scrims.invited_team_id
        WHERE (scrims.requesting_team_id = ? OR scrims.invited_team_id = ?)
            AND scrims.status != 'declined'
            AND scrims.date >= ? AND scrims.date < ?
        ORDER BY scrims.date
    `).all(team.id, team.id, start, end);

    const unavailability = db.prepare(`
        SELECT unavailability.*, users.username
        FROM unavailability
        JOIN users ON users.id = unavailability.user_id
        WHERE unavailability.user_id IN (
            SELECT user_id FROM game_accounts WHERE team_id = ?
        )
            AND unavailability.starts_at < ? AND ? < unavailability.ends_at
        ORDER BY unavailability.starts_at
    `).all(team.id, end, start);

    const scrimsWithConflicts = scrims.map((scrim) => ({
        ...scrim,
        conflicts: findUnavailablePlayers(team.id, scrim.date)
    }));

    res.send({ data: { scrims: scrimsWithConflicts, unavailability } });
});


router.post("/api/teams", isLoggedIn, (req, res) => {
    const name = req.body.name?.trim();

    if (!name) {
        return res.status(400).send({ error: "name is required" });
    }

    const existingTeam = db.prepare("SELECT id FROM teams WHERE name = ?").get(name);
    if (existingTeam) {
        return res.status(409).send({ error: "A team with that name already exists" });
    }

    const result = db.prepare("INSERT INTO teams (name, captain_id) VALUES (?, ?)").run(name, req.session.user.id);

    const newTeam = db.prepare("SELECT * FROM teams WHERE id = ?").get(result.lastInsertRowid);
    res.status(201).send({ data: newTeam });
});

router.post("/api/teams/:id/invites", isLoggedIn, (req, res) => {
    const team = findTeam(req, res);
    if (!team || !isCaptain(team, req, res)) {
        return;
    }

    const ign = req.body.ign;
    if (!ign) {
        return res.status(400).send({ error: "ign is required" });
    }

    const account = db.prepare("SELECT * FROM game_accounts WHERE ign = ?").get(ign);
    if (!account) {
        return res.status(404).send({ error: "No game account with that IGN" });
    }
    if (account.team_id !== null) {
        return res.status(409).send({ error: "That game account is already on a team" });
    }

    const existingInvite = db.prepare(`
        SELECT id FROM team_invites WHERE team_id = ? AND game_account_id = ? AND status = 'pending'
    `).get(team.id, account.id);
    if (existingInvite) {
        return res.status(409).send({ error: "That player already has a pending invite from this team" });
    }

    const result = db.prepare("INSERT INTO team_invites (team_id, game_account_id) VALUES (?, ?)").run(team.id, account.id);

    const invite = db.prepare("SELECT * FROM team_invites WHERE id = ?").get(result.lastInsertRowid);

    notifyUser(account.user_id, "server-sent-team-invite", {
        team_name: team.name,
        ign: account.ign
    });

    res.status(201).send({ data: invite });
});

router.patch("/api/teams/:id", isLoggedIn, (req, res) => {
    const team = findTeam(req, res);
    if (!team || !isCaptain(team, req, res)) {
        return;
    }

    const name = req.body.name?.trim();
    if (!name) {
        return res.status(400).send({ error: "name is required" });
    }

    const nameTaken = db.prepare("SELECT id FROM teams WHERE name = ? AND id != ?").get(name, team.id);
    if (nameTaken) {
        return res.status(409).send({ error: "A team with that name already exists" });
    }

    db.prepare("UPDATE teams SET name = ? WHERE id = ?").run(name, team.id);

    const updated = db.prepare("SELECT * FROM teams WHERE id = ?").get(team.id);
    res.send({ data: updated });
});

router.delete("/api/teams/:id", isLoggedIn, (req, res) => {
    const team = findTeam(req, res);
    if (!team || !isCaptain(team, req, res)) {
        return;
    }

    runInTransaction(() => {
        db.prepare("DELETE FROM team_invites WHERE team_id = ?").run(team.id);
        db.prepare("DELETE FROM scrims WHERE requesting_team_id = ? OR invited_team_id = ?").run(team.id, team.id);
        db.prepare("UPDATE game_accounts SET team_id = NULL WHERE team_id = ?").run(team.id);
        db.prepare("DELETE FROM teams WHERE id = ?").run(team.id);
    });

    res.send({ data: team });
});

router.delete("/api/teams/:id/players/:accountId", isLoggedIn, (req, res) => {
    const team = findTeam(req, res);
    if (!team) {
        return;
    }

    const account = db.prepare("SELECT * FROM game_accounts WHERE id = ? AND team_id = ?").get(Number(req.params.accountId), team.id);
    if (!account) {
        return res.status(404).send({ error: "That game account is not on this team" });
    }

    const userId = req.session.user.id;
    if (team.captain_id !== userId && account.user_id !== userId) {
        return res.status(403).send({ error: "Only the captain or the player can remove this player" });
    }

    db.prepare("UPDATE game_accounts SET team_id = NULL WHERE id = ?").run(account.id);

    res.send({ data: account });
});


export default router;