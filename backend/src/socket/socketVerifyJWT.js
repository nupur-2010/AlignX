import { User } from "../models/user.model.js";
import jwt from "jsonwebtoken";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";

export const socketVerifyJWT = async (token) => {
    if (!token) {
        throw new APIerror(404, "No token provided");
    }
    try {
        const decoded = jwt.verify(token, process.env.SOCKET_TOKEN_SECRET);
        const user = await User.findById(decoded._id).select(
            "-password -refreshToken",
        );
        if (!user) {
            throw new APIerror(401, "Invalid token");
        }
        return user;
    } catch (error) {
        throw new APIerror(401, "Invalid token");
    }
};
