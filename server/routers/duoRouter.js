import { Router } from "express";
import db from "../db/connection.js";

const router = Router();

router.get("/api/duo/looking", (req, res) => {
    const accounts = db.prepare(`
        SELECT id, ign, rank, rating, position
        FROM game_accounts
        WHERE looking_for_duo = 1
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
            rating DESC,
            ign
    `).all();

    res.send({ data: accounts });
});

export default router;
