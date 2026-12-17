import { Router } from "express";
import db from "../db/connection.js";
import { runInTransaction } from "../db/transaction.js";
import { isLoggedIn } from "../middleware/auth.js";

const router = Router();

router.get("/api/invites", isLoggedIn, (req, res) => {
    const invites = db.prepare(`
        SELECT team_invites.id, team_invites.status,
            teams.id AS team_id, teams.name AS team_name,
            game_accounts.id AS game_account_id, game_accounts.ign
        FROM team_invites
        JOIN teams ON teams.id = team_invites.team_id
        JOIN game_accounts ON game_accounts.id = team_invites.game_account_id
        WHERE game_accounts.user_id = ? AND team_invites.status = 'pending'
    `).all(req.session.user.id);

    res.send({ data: invites });
});

router.patch("/api/invites/:id", isLoggedIn, (req, res) => {
    const invite = db.prepare(`
        SELECT team_invites.*, game_accounts.user_id, game_accounts.team_id AS current_team_id
        FROM team_invites
        JOIN game_accounts ON game_accounts.id = team_invites.game_account_id
        WHERE team_invites.id = ?
    `).get(Number(req.params.id));

    if (!invite) {
        return res.status(404).send({ error: "Invite not found" });
    }
    if (invite.user_id !== req.session.user.id) {
        return res.status(403).send({ error: "This invite is not for you" });
    }
    if (invite.status !== "pending") {
        return res.status(409).send({ error: "This invite has already been answered" });
    }

    const status = req.body.status;
    if (!["accepted", "declined"].includes(status)) {
        return res.status(400).send({ error: "status must be accepted or declined" });
    }

    if (status === "accepted" && invite.current_team_id !== null) {
        return res.status(409).send({ error: "That game account is already on a team" });
    }

    runInTransaction(() => {
        db.prepare("UPDATE team_invites SET status = ? WHERE id = ?").run(status, invite.id);

        if (status === "accepted") {
            db.prepare("UPDATE game_accounts SET team_id = ? WHERE id = ?").run(invite.team_id, invite.game_account_id);
        }
    });

    const updated = db.prepare("SELECT * FROM team_invites WHERE id = ?").get(invite.id);
    res.send({ data: updated });
});

export default router;