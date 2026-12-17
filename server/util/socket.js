import { Server } from "socket.io";

let io;

export function initSocket(server, sessionMiddleware) {
    io = new Server(server, {
        cors: {
            origin: "http://localhost:5173",
            credentials: true
        }
    });

    io.engine.use(sessionMiddleware);

    io.on("connection", (socket) => {
        const user = socket.request.session.user;

        if (!user) {
            socket.disconnect();
            return;
        }

        socket.join(`user:${user.id}`);

    });
}

export function notifyUser(userId, event, data) {
    io.to(`user:${userId}`).emit(event, data);
};