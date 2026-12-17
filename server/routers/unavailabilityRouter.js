import { Router } from "express";
import db from "../db/connection.js";
import { isLoggedIn } from "../middleware/auth.js";

const router = Router();

const DATETIME_FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function validatePeriod(startsAt, endsAt) {
    if (!DATETIME_FORMAT.test(startsAt) || !DATETIME_FORMAT.test(endsAt)) {
        return "startsAt and endsAt must look like 2027-02-20T18:00";
    }
    if (endsAt <= startsAt) {
        return "endsAt must be after startsAt";
    }
    if (new Date(endsAt) < new Date()) {
        return "the period cannot be in the past";
    }
    return null;
}

router.get("/api/unavailability", isLoggedIn, (req, res) => {
    const periods = db.prepare(`
        SELECT * FROM unavailability WHERE user_id = ? ORDER BY starts_at
    `).all(req.session.user.id);

    res.send({ data: periods });
});

router.post("/api/unavailability", isLoggedIn, (req, res) => {
    const { startsAt, endsAt } = req.body;

    const periodError = validatePeriod(startsAt, endsAt);
    if (periodError) {
        return res.status(400).send({ error: periodError });
    }

    const userId = req.session.user.id;

    // To perioder overlapper, hvis hver af dem starter før den anden slutter
    const overlapping = db.prepare(`
        SELECT id FROM unavailability WHERE user_id = ? AND starts_at < ? AND ? < ends_at
    `).get(userId, endsAt, startsAt);
    if (overlapping) {
        return res.status(409).send({ error: "You already have unavailability in that period" });
    }

    const result = db.prepare(`
        INSERT INTO unavailability (user_id, starts_at, ends_at) VALUES (?, ?, ?)
    `).run(userId, startsAt, endsAt);

    const period = db.prepare("SELECT * FROM unavailability WHERE id = ?").get(result.lastInsertRowid);
    res.status(201).send({ data: period });
});

router.delete("/api/unavailability/:id", isLoggedIn, (req, res) => {
    const period = db.prepare("SELECT * FROM unavailability WHERE id = ?").get(Number(req.params.id));

    if (!period) {
        return res.status(404).send({ error: "Unavailability not found" });
    }
    if (period.user_id !== req.session.user.id) {
        return res.status(403).send({ error: "This is not your unavailability" });
    }

    db.prepare("DELETE FROM unavailability WHERE id = ?").run(period.id);
    res.send({ data: period });
});

export default router;