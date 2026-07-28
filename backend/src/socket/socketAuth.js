import { socketVerifyJWT } from "./socketVerifyJWT.js";

export const socketAuth = async (socket, next) => {
    try {
        const token =
            socket.handshake.auth?.token ||
            socket.handshake.headers?.authorization?.replace("Bearer ", "");
        const user = await socketVerifyJWT(token);
        socket.user = user;
        next();
    } catch (error) {
        next(new Error("Unauthorized"));
    }
};
