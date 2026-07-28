import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

const app = express();

app.use(express.json({ limit: "16mb" }));
app.use(express.urlencoded({ extended: true, limit: "16kb" }));
app.use(express.static("public"));
app.use(
    cors({
        origin: true,
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Authorization", "Content-Type"],
    }),
);
app.use(cookieParser());

// ROUTES
import userRouter from "./routes/user.routes.js";
import friendRouter from "./routes/friendRequest.route.js";
import chatRouter from "./routes/chat.route.js";
import messageRouter from "./routes/message.route.js";
import callRouter from "./routes/call.route.js";
import boardRouter from "./routes/board.route.js";
import livekitRouter from "./routes/livekit.route.js";
import meetingRouter from "./routes/meeting.route.js";

app.use("/api/v1/user", userRouter);
app.use("/api/v1/friend", friendRouter);
app.use("/api/v1/chat", chatRouter);
app.use("/api/v1/message", messageRouter);
app.use("/api/v1/call", callRouter);
app.use("/api/v1/board", boardRouter);
app.use("/api/v1/livekit", livekitRouter);
app.use("/api/v1/meeting", meetingRouter);

const frontendDist = path.join(__dirname, "../../frontend/dist");

app.use(express.static(frontendDist));

app.get("*", (req, res) => {
    res.sendFile(path.join(frontendDist, "index.html"));
});

export default app;
