import 'dotenv/config';

import express from 'express';
const app = express();

import helmet from 'helmet';
app.use(helmet());

import cors from 'cors';
app.use(cors({
    origin: "http://localhost:5173",
    credentials: true
}));

import session from 'express-session';

const sessionMiddleware = session({
    secret: process.env.SESSION_KEY,
    resave: false,
    saveUninitialized: false,
    cookie: { secure: false }
});

app.use(sessionMiddleware);

/* =============================================================================== */

import { rateLimit } from 'express-rate-limit';

const limiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	limit: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes).
	standardHeaders: 'draft-8', // draft-6: `RateLimit-*` headers; draft-7 & draft-8: combined `RateLimit` header
	legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
	ipv6Subnet: 56, // Set to 60 or 64 to be less aggressive, or 52 or 48 to be more aggressive
	// store: ... , // Redis, Memcached, etc. See below.
});

app.use(limiter);

const authenticationLimiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	limit: 5, // Limit each IP to 5 requests per `window` (here, per 15 minutes).
	standardHeaders: 'draft-8', // draft-6: `RateLimit-*` headers; draft-7 & draft-8: combined `RateLimit` header
	legacyHeaders: false, // Disable the `X-RateLimit-*` headers.
	ipv6Subnet: 56, // Set to 60 or 64 to be less aggressive, or 52 or 48 to be more aggressive
	// store: ... , // Redis, Memcached, etc. See below.
	skipSuccessfulRequests: true,
	message: { error: "Too many attempts, please try again in 15 minutes" },
});

app.use('/api/auth/login', authenticationLimiter);
app.use('/api/auth/register', authenticationLimiter);

app.use(express.json());

/* =============================================================================== */

import teamsRouter from './routers/teamsRouter.js';
app.use(teamsRouter);

import scrimsRouter from './routers/scrimsRouter.js';
app.use(scrimsRouter);

import authRouter from './routers/authRouter.js';
app.use(authRouter);

import gameAccountsRouter from './routers/gameAccountsRouter.js';
app.use(gameAccountsRouter);

import invitesRouter from './routers/invitesRouter.js';
app.use(invitesRouter);

import unavailabilityRouter from './routers/unavailabilityRouter.js';
app.use(unavailabilityRouter);

import homeRouter from './routers/homeRouter.js';
app.use(homeRouter);

import duoRouter from './routers/duoRouter.js';
app.use(duoRouter);

/* =============================================================================== */

import http from 'http';
const server = http.createServer(app);

import { initSocket } from './util/socket.js';
initSocket(server, sessionMiddleware);

const PORT = process.env.PORT ?? 8080;

server.listen(PORT, (error) => {
    if (error) {
        console.log("Error starting the server", error);
        return;
    }
    console.log('Server is running on port', server.address().port);
});