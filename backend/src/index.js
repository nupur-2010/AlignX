import "./config/env.js";
import app from "./app.js";
import { connectDB } from "./db/db.js";
import http from "http";
import { Server } from "socket.io";
import { socketAuth } from "./socket/socketAuth.js";
import { setupSocket } from "./socket/socketHandler.js";
import { setupBoardSocket } from "./socket/boardSocketHandler.js";
import { initMusicManager } from "./socket/musicManager.js";

const port = process.env.PORT || 3000;

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: process.env.CORS_ORIGIN || "https://align-x-git-main-nupur-maheshwaris-projects.vercel.app",
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    },
    transports: ["websocket", "polling"],
    maxHttpBufferSize: 1e8,
});

io.use(socketAuth);

// Set global.io before setting up socket handlers
global.io = io;

app.use((req, res, next) => {
    req.io = io;
    next();
});

setupSocket(io);

// ── Error handler — send JSON instead of HTML ─────────────────────
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  res.status(status).json({
    success: false,
    message: err.message || "Internal server error",
    errors: err.errors || [],
    data: null,
    statusCode: status,
  });
});

// ── Board Namespace ──────────────────────────────────────────────
const boardIo = io.of("/board");
boardIo.use(socketAuth);
setupBoardSocket(boardIo);

connectDB()
    .then(async () => {
        await initMusicManager();
        server.listen(port, () => {
            console.log(`Server running on http://localhost:${port}`);
        });
    })
    .catch((error) => {
        console.error("MongoDB Error:", error);
        process.exit(1);
    });
