import db from "../db/connection.js";
import { Router } from "express";
import { isLoggedIn } from "../middleware/auth.js";
import { notifyUser } from "../util/socket.js";
import { findUnavailablePlayers, findTeamMemberIds } from "../util/scrimConflicts.js";

const router = Router();

const SCRIM_SELECT = `
    SELECT scrims.*,
        requesting.name AS requesting_team_name, requesting.captain_id AS requesting_captain_id,
        invited.name AS invited_team_name, invited.captain_id AS invited_captain_id
    FROM scrims
    JOIN teams AS requesting ON requesting.id = scrims.requesting_team_id
    JOIN teams AS invited ON invited.id = scrims.invited_team_id
`;

function withConflicts(scrim) {
    return {
        ...scrim,
        requesting_conflicts: findUnavailablePlayers(scrim.requesting_team_id, scrim.date),
        invited_conflicts: findUnavailablePlayers(scrim.invited_team_id, scrim.date)
    };
}

function getScrim(id) {
    const scrim = db.prepare(`${SCRIM_SELECT} WHERE scrims.id = ?`).get(Number(id));
    return scrim ? withConflicts(scrim) : undefined;
}


function findScrim(req, res) {
    const scrim = getScrim(req.params.id);

    if (!scrim) {
        res.status(404).send({ error: "Scrim not found" });
        return null;
    }
    return scrim;
}


function validateDate(date) {
    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
        return "date must be a valid date, for example 2026-12-20T19:00";
    }
    if (parsed < new Date()) {
        return "date cannot be in the past";
    }
    return null;
}

router.get("/api/scrims", (req, res) => {
    const scrims = db.prepare(`${SCRIM_SELECT} ORDER BY scrims.date`).all();
    res.send({ data: scrims.map(withConflicts) });
});

router.get("/api/scrims/:id", (req, res) => {
    const scrim = findScrim(req, res);
    if (!scrim) {
        return;
    }
    res.send({ data: scrim });
});


router.post("/api/scrims", isLoggedIn, (req, res) => {
    const requestingTeamId = Number(req.body.requestingTeamId);
    const invitedTeamId = Number(req.body.invitedTeamId);
    const date = req.body.date;

    if (!requestingTeamId || !invitedTeamId || !date) {
        return res.status(400).send({ error: "requestingTeamId, invitedTeamId and date are required" });
    }

    if (requestingTeamId === invitedTeamId) {
        return res.status(400).send({ error: "A team cannot invite itself" });
    }

    const dateError = validateDate(date);
    if (dateError) {
        return res.status(400).send({ error: dateError });
    }

    const requestingTeam = db.prepare("SELECT * FROM teams WHERE id = ?").get(requestingTeamId);
    const invitedTeam = db.prepare("SELECT * FROM teams WHERE id = ?").get(invitedTeamId);

    if (!requestingTeam || !invitedTeam) {
        return res.status(404).send({ error: "One or both teams not found" });
    }

    if (requestingTeam.captain_id !== req.session.user.id) {
        return res.status(403).send({ error: "Only the captain can request scrims for this team" });
    }

    const result = db.prepare(`
        INSERT INTO scrims (requesting_team_id, invited_team_id, date, status) VALUES (?, ?, ?, 'pending')
    `).run(requestingTeamId, invitedTeamId, date);

    const newScrim = getScrim(result.lastInsertRowid);
    notifyUser(invitedTeam.captain_id, "server-sent-scrim-requested", newScrim);

    res.status(201).send({ data: newScrim });
});


router.patch("/api/scrims/:id", isLoggedIn, (req, res) => {
    const scrim = findScrim(req, res);

    if (!scrim) {
        return;
    }

    const { status, date } = req.body;
    const userId = req.session.user.id;

    if (!status && !date) {
        return res.status(400).send({ error: "Send a status or a date to update" });
    }

    if (scrim.status !== "pending") {
        return res.status(409).send({ error: "This scrim has already been answered and can no longer be changed" });
    }

    
    if (status) {
        if (scrim.invited_captain_id !== userId) {
            return res.status(403).send({ error: "Only the invited team's captain can answer this scrim" });
        }
        if (!["accepted", "declined"].includes(status)) {
            return res.status(400).send({ error: "status must be accepted or declined" });
        }
    }

    if (date) {
        if (scrim.requesting_captain_id !== userId) {
            return res.status(403).send({ error: "Only the requesting team's captain can change the date" });
        }

        const dateError = validateDate(date);
        if (dateError) {
            return res.status(400).send({ error: dateError });
        }
    }

    db.prepare("UPDATE scrims SET status = ?, date = ? WHERE id = ?").run(status ?? scrim.status, date ?? scrim.date, scrim.id);

    const updated = getScrim(scrim.id);
    if (status) {
        notifyUser(scrim.requesting_captain_id, "server-sent-scrim-answered", updated);
    }

    if (status === "accepted") {
        const memberIds = [
            ...findTeamMemberIds(scrim.requesting_team_id),
            ...findTeamMemberIds(scrim.invited_team_id)
        ];
        const captains = [scrim.requesting_captain_id, scrim.invited_captain_id];

        for (const memberId of new Set(memberIds)) {
            if (!captains.includes(memberId)) {
                notifyUser(memberId, "server-sent-scrim-scheduled", updated);
            }
        }
    }

    res.send({ data: updated });
});


router.delete("/api/scrims/:id", isLoggedIn, (req, res) => {
    const scrim = findScrim(req, res);
    if (!scrim) {
        return;
    }

    const userId = req.session.user.id;
    if (scrim.requesting_captain_id !== userId && scrim.invited_captain_id !== userId) {
        return res.status(403).send({ error: "Only the captains of the two teams can cancel this scrim" });
    }

    db.prepare("DELETE FROM scrims WHERE id = ?").run(scrim.id);

    const otherCaptainId = scrim.requesting_captain_id === userId ? scrim.invited_captain_id : scrim.requesting_captain_id;
    notifyUser(otherCaptainId, "server-sent-scrim-cancelled", scrim);
    
    res.send({ data: scrim });
});

export default router;