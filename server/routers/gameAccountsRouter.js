import { Router } from "express";
import db from "../db/connection.js";
import { runInTransaction } from "../db/transaction.js";
import { isLoggedIn } from "../middleware/auth.js";

const router = Router();

const VALID_POSITIONS = ["solo", "jungle", "mid", "adc", "support"];
const VALID_RANKS = ["unranked", "bronze", "silver", "gold", "platinum", "diamond", "master"];

function isEmpty(value) {
    return value === undefined || value === null || value === "";
}

function validatePosition(position) {
    if (!VALID_POSITIONS.includes(position)) {
        return `position must be one of: ${VALID_POSITIONS.join(", ")}`;
    }
    return null;
}


function validateRank(rank, rating) {
    if (!VALID_RANKS.includes(rank)) {
        return `rank must be one of: ${VALID_RANKS.join(", ")}`;
    }

    if (rank === "master") {
        const parsedRating = Number(rating);
        if (isEmpty(rating) || !Number.isInteger(parsedRating) || parsedRating < 0) {
            return "master accounts need a rating that is a whole number of 0 or more";
        }
    } else if (!isEmpty(rating)) {
        return "only master accounts can have a rating";
    }

    return null;
}


function findOwnAccount(req, res) {
    const account = db.prepare("SELECT * FROM game_accounts WHERE id = ?").get(Number(req.params.id));

    if (!account) {
        res.status(404).send({ error: "Game account not found" });
        return null;
    }
    if (account.user_id !== req.session.user.id) {
        res.status(403).send({ error: "This is not your game account" });
        return null;
    }
    return account;
}


function clearOtherMains(userId) {
    db.prepare("UPDATE game_accounts SET is_main = 0 WHERE user_id = ?").run(userId);
}

router.get("/api/game-accounts", isLoggedIn, (req, res) => {
    const accounts = db.prepare(`
        SELECT game_accounts.*, teams.name AS team_name
        FROM game_accounts
        LEFT JOIN teams ON teams.id = game_accounts.team_id
        WHERE game_accounts.user_id = ?
        ORDER BY game_accounts.is_main DESC, game_accounts.ign
    `).all(req.session.user.id);

    res.send({ data: accounts });
});

router.post("/api/game-accounts", isLoggedIn, (req, res) => {
    const { ign, position, isMain } = req.body;
    const rank = req.body.rank ?? "unranked";
    const rating = req.body.rating;

    if (!ign || !position) {
        return res.status(400).send({ error: "ign and position are required" });
    }

    const validationError = validatePosition(position) || validateRank(rank, rating);
    if (validationError) {
        return res.status(400).send({ error: validationError });
    }

    const existing = db.prepare("SELECT id FROM game_accounts WHERE ign = ?").get(ign);
    if (existing) {
        return res.status(409).send({ error: "A game account with that IGN already exists" });
    }

    const userId = req.session.user.id;

    const hasAccounts = db.prepare("SELECT id FROM game_accounts WHERE user_id = ?").get(userId);
    const makeMain = isMain || !hasAccounts;

    const newId = runInTransaction(() => {
        if (makeMain) {
            clearOtherMains(userId);
        }
        const result = db.prepare(`
            INSERT INTO game_accounts (user_id, ign, rank, rating, position, is_main) VALUES (?, ?, ?, ?, ?, ?)
        `).run(userId, ign, rank, rank === "master" ? Number(rating) : null, position, makeMain ? 1 : 0);
        return result.lastInsertRowid;
    });

    const newAccount = db.prepare("SELECT * FROM game_accounts WHERE id = ?").get(newId);
    res.status(201).send({ data: newAccount });
});

router.patch("/api/game-accounts/:id", isLoggedIn, (req, res) => {
    const account = findOwnAccount(req, res);
    if (!account) {
        return;
    }

    const ign = req.body.ign ?? account.ign;
    const position = req.body.position ?? account.position;
    const rank = req.body.rank ?? account.rank;
    const isMain = req.body.isMain ?? Boolean(account.is_main);
    const lookingForDuo = req.body.lookingForDuo ?? Boolean(account.looking_for_duo);

    
    let rating = req.body.rating;
    if (rating === undefined && rank === "master") {
        rating = account.rating;
    }

    const validationError = validatePosition(position) || validateRank(rank, rating);
    if (validationError) {
        return res.status(400).send({ error: validationError });
    }

    const ignTaken = db.prepare("SELECT id FROM game_accounts WHERE ign = ? AND id != ?").get(ign, account.id);
    if (ignTaken) {
        return res.status(409).send({ error: "A game account with that IGN already exists" });
    }

    runInTransaction(() => {
        if (isMain) {
            clearOtherMains(account.user_id);
        }
        db.prepare(`
            UPDATE game_accounts SET ign = ?, rank = ?, rating = ?, position = ?, is_main = ?, looking_for_duo = ? WHERE id = ?
        `).run(ign, rank, rank === "master" ? Number(rating) : null, position, isMain ? 1 : 0, lookingForDuo ? 1 : 0, account.id);
    });

    const updated = db.prepare("SELECT * FROM game_accounts WHERE id = ?").get(account.id);
    res.send({ data: updated });
});

router.delete("/api/game-accounts/:id", isLoggedIn, (req, res) => {
    const account = findOwnAccount(req, res);
    if (!account) {
        return;
    }

    runInTransaction(() => {
        db.prepare("DELETE FROM team_invites WHERE game_account_id = ?").run(account.id);
        db.prepare("DELETE FROM game_accounts WHERE id = ?").run(account.id);

        if (account.is_main) {
            db.prepare(`
                UPDATE game_accounts SET is_main = 1
                WHERE id = (
                    SELECT id FROM game_accounts
                    WHERE user_id = ?
                    ORDER BY
                        CASE rank
                            WHEN 'master' THEN 6
                            WHEN 'diamond' THEN 5
                            WHEN 'platinum' THEN 4
                            WHEN 'gold' THEN 3
                            WHEN 'silver' THEN 2
                            WHEN 'bronze' THEN 1
                            ELSE 0
                        END DESC,
                        rating DESC
                    LIMIT 1
                )
            `).run(account.user_id);
        }
    });

    res.send({ data: account });
});

export default router;