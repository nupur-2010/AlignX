import { Router } from "express";
import { verifyJWT } from "../middlewares/user.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";
import { uploadFile } from "../controllers/upload.controller.js";

const router = Router();

router.route("/").post(verifyJWT, upload.single("file"), uploadFile);

export default router;
