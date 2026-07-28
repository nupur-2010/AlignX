import { Router } from "express";
import {
    registerUser,
    loginUser,
    logoutUser,
    getUser,
    verifyEmail,
    resendOtp,
    refreshAccessToken,
    getSocketToken,
    forgotPasswordRequest,
    resetPassword,
    changeProfile,
} from "../controllers/user.controller.js";
import {
    registerValidator,
    loginValidator,
    forgotPasswordValidator,
    resetPasswordValidator,
} from "../validators/index.js";
import { validate } from "../middlewares/validator.middleware.js";
import { verifyJWT } from "../middlewares/user.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";

const router = Router();

router.route("/register").post(registerValidator(), validate, registerUser);
router.route("/login").post(loginValidator(), validate, loginUser);
router.route("/logout").post(verifyJWT, logoutUser);
router.route("/me").get(verifyJWT, getUser);
router.route("/verify-email").post(verifyEmail);
router.route("/resend-otp").post(resendOtp);
router.route("/refresh-token").post(refreshAccessToken);
router.route("/socket-token").get(getSocketToken);
router
    .route("/forgot-password")
    .post(forgotPasswordValidator(), validate, forgotPasswordRequest);
router
    .route("/reset-password/:unhashedToken")
    .post(resetPasswordValidator(), validate, resetPassword);
router.route("/profile").post(verifyJWT, upload.single("photo"), changeProfile);

export default router;
