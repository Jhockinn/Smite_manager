import { Router } from 'express';
import bcrypt from 'bcrypt';
import db from '../db/connection.js';
import { sendWelcomeEmail } from '../util/email.js';
import { isLoggedIn } from '../middleware/auth.js';

const router = Router();

router.post('/api/auth/login', async (req, res) => {
    const username = req.body.username;
    const password = req.body.password;

    if (!username || !password) {
        return res.status(400).send({ error: "Username and password are required to log in" });
    }

    const foundUser = db.prepare(`SELECT * FROM users WHERE username = ?`).get(username);

    if (!foundUser) {
        return res.status(401).send({ error: "Wrong username or password" });
    }

    const isCorrect = await bcrypt.compare(password, foundUser.password);

    if (isCorrect === false) {
        return res.status(401).send({ error: "Wrong username or password" });
    }

    req.session.user = { id: foundUser.id, username: foundUser.username };

    res.send({ data: req.session.user });
});

router.post('/api/auth/logout', (req, res) => {
    req.session.destroy(() => {
        res.clearCookie('connect.sid');
        res.send({ data: "You have been logged out" });
    });
});

router.get('/api/auth/me', isLoggedIn, (req, res) => {
    res.send({ data: req.session.user });
});

router.post('/api/auth/register', async (req, res) => {
    const { email, username, password } = req.body;

    if (!email || !username || !password) {
        return res.status(400).send({ error: "You need to fill out every field" });
    }

    const existingEmail = db.prepare(`SELECT * FROM users WHERE email = ?`).get(email);
    if (existingEmail) {
        return res.status(409).send({ error: "A user with that email already exists" });
    }

    const existingUsername = db.prepare(`SELECT * FROM users WHERE username = ?`).get(username);
    if (existingUsername) {
        return res.status(409).send({ error: "A user with that username already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const result = db.prepare(`INSERT INTO users (email, username, password) VALUES (?, ?, ?)`).run(email, username, hashedPassword);

    try {
        await sendWelcomeEmail(email, username);
    } catch (error) {
        console.error("Failed to send welcome email:", error);
    }

    res.status(201).send({
        data: {
            id: result.lastInsertRowid,
            email,
            username
        }
    });
});

export default router;
