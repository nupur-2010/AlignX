import { Router } from "express";
import { generateToken } from "../controllers/livekit.controller.js";
import { verifyJWT } from "../middlewares/user.middleware.js";

const router = Router();
router.route("/token").post(verifyJWT, generateToken);

export default router;
