import { User } from "../models/user.model.js";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import {
    sendEmail,
    verifyMailgenContent,
    forgotPasswordMailgenContent,
} from "../utils/mail.js";
import jwt from "jsonwebtoken";
import crypto from "crypto";

const generateAccessRefreshTokens = async (usedId) => {
    try {
        const user = await User.findById(usedId);
        const accessToken = user.generateAccessToken();
        const refreshToken = user.generateRefreshToken();
        user.refreshToken = refreshToken;
        await user.save({ validateBeforeSave: false });
        return { accessToken, refreshToken };
    } catch (error) {
        throw new APIerror(
            500,
            "Something went wrong while generating access and refresh tokens",
        );
    }
};

const registerUser = asyncHandler(async (req, res) => {
    const { username, fullname, email, password } = req.body;
    const userExists = await User.findOne({
        $or: [{ username }, { email }],
    });
    if (userExists) {
        throw new APIerror(409, "User already exists");
    }
    const otp = Math.floor(Math.random() * 900000 + 100000).toString();
    const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
    const user = await User.create({ username, fullname, email, password });
    user.otp = hashedOtp;
    user.otpExpire = new Date(Date.now() + 5 * 60 * 1000);
    user.lastOtpSentAt = new Date();
    user.otpAttempts = user.otpAttempts + 1;
    await user.save({ validateBeforeSave: false });
    await sendEmail({
        email: user?.email,
        subject: "Verify your email",
        mailgenContent: verifyMailgenContent(user?.username, otp),
    });
    const userCreated = await User.findById(user._id).select(
        "-password -refreshToken",
    );
    if (!userCreated) {
        throw new APIerror(
            500,
            "Something went wrong while registering the user",
        );
    }
    return res
        .status(201)
        .json(
            new APIresponse(
                201,
                { user: userCreated },
                "User registered successfully and verification email has been sent",
            ),
        );
});

const loginUser = asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
        throw new APIerror(400, "User is not registered");
    }
    if (!user.isEmailVerified) {
        throw new APIerror(403, "Email not verified");
    }
    const validPassword = await user.isPasswordCorrect(password);
    if (!validPassword) {
        throw new APIerror(400, "Invalid password");
    }
    const { accessToken, refreshToken } = await generateAccessRefreshTokens(
        user._id,
    );
    const userLoggedIn = await User.findById(user._id).select(
        "-password -refreshToken",
    );
    const options = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
    };
    return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new APIresponse(
                200,
                { user: userLoggedIn, accessToken, refreshToken },
                "User logged in successfully",
            ),
        );
});

const logoutUser = asyncHandler(async (req, res) => {
    await User.findByIdAndUpdate(
        req.user._id,
        {
            $set: {
                refreshToken: "",
            },
        },
        {
            new: true,
        },
    );
    const options = {
        httpOnly: true,
        secure: true,
        sameSite: "none",
    };
    res.status(200)
        .clearCookie("accessToken", options)
        .clearCookie("refreshToken", options)
        .json(new APIresponse(200, {}, "User logged out successfully"));
});

const getUser = asyncHandler(async (req, res) => {
    return res
        .status(200)
        .json(
            new APIresponse(200, { user: req.user }, "User found successfully"),
        );
});

const verifyEmail = asyncHandler(async (req, res) => {
    const { email, otp } = req.body;
    if (!otp || otp.trim() === "") {
        throw new APIerror(400, "OTP is required");
    }
    const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
    const user = await User.findOne({ email });
    if (!user) {
        throw new APIerror(400, "Incorrect email");
    }
    if (user.isEmailVerified) {
        throw new APIerror(400, "Email already verified");
    }
    if (user.otpExpire.getTime() < Date.now()) {
        throw new APIerror(400, "OTP has expired");
    }
    if (user.otp !== hashedOtp) {
        throw new APIerror(400, "Incorrect OTP");
    }
    user.isEmailVerified = true;
    user.otp = undefined;
    user.otpExpire = undefined;
    user.lastOtpSentAt = undefined;
    user.otpAttempts = undefined;
    user.otpBlockedTill = undefined;
    await user.save({ validateBeforeSave: false });
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                { isEmailVerified: true },
                "Email verified successfully",
            ),
        );
});

const resendOtp = asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
        throw new APIerror(400, "Incorrect email");
    }
    if (user.isEmailVerified) {
        throw new APIerror(400, "Email already verified");
    }
    if (user.otpBlockedTill && Date.now() < user.otpBlockedTill) {
        throw new APIerror(400, "OTP is blocked");
    }
    if (
        user.lastOtpSentAt &&
        Date.now() - user.lastOtpSentAt.getTime() < 30 * 1000
    ) {
        throw new APIerror(429, "Wait for sending another OTP");
    }
    const otp = Math.floor(Math.random() * 900000 + 100000).toString();
    const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
    user.otp = hashedOtp;
    user.otpExpire = new Date(Date.now() + 5 * 60 * 1000);
    user.lastOtpSentAt = new Date();
    user.otpAttempts = user.otpAttempts + 1;
    if (user.otpAttempts >= 5) {
        user.otpBlockedTill = new Date(Date.now() + 10 * 60 * 1000);
        user.otpAttempts = 0;
    }
    await user.save({ validateBeforeSave: false });
    await sendEmail({
        email: user.email,
        subject: "Verify your email",
        mailgenContent: verifyMailgenContent(user.username, otp),
    });
    res.status(200).json(
        new APIresponse(200, {}, "New OTP has been sent to your email"),
    );
});

const refreshAccessToken = asyncHandler(async (req, res) => {
    const incomingRefreshToken =
        req.cookies.refreshToken || req.body.refreshToken;
    if (!incomingRefreshToken) {
        throw new APIerror(401, "Unauthorized access");
    }
    try {
        const decodedToken = jwt.verify(
            incomingRefreshToken,
            process.env.REFRESH_TOKEN_SECRET,
        );
        const user = await User.findById(decodedToken._id).select(
            "+refreshToken",
        );
        if (!user) {
            throw new APIerror(401, "Invalid refresh token");
        }
        if (incomingRefreshToken !== user.refreshToken) {
            throw new APIerror(401, "Refresh token has expired");
        }
        const { accessToken, refreshToken } = await generateAccessRefreshTokens(
            user._id,
        );
        const options = {
            httpOnly: true,
            secure: true,
            sameSite: "none",
        };
        return res
            .status(200)
            .cookie("accessToken", accessToken, options)
            .cookie("refreshToken", refreshToken, options)
            .json(
                new APIresponse(
                    200,
                    { accessToken, refreshToken },
                    "Access token refreshed successfully",
                ),
            );
    } catch (error) {
        throw new APIerror(401, "Invalid refresh token");
    }
});

const getSocketToken = asyncHandler(async (req, res) => {
    // ── Try access token first ──
    const incomingAccessToken = req.cookies.accessToken;
    if (incomingAccessToken) {
        try {
            const decoded = jwt.verify(incomingAccessToken, process.env.ACCESS_TOKEN_SECRET);
            const user = await User.findById(decoded._id).select("-password -refreshToken");
            if (user) {
                const socketToken = user.generateSocketToken();
                return res.status(200).json(
                    new APIresponse(200, { socketToken }, "Socket token generated"),
                );
            }
        } catch { /* access token expired/invalid — fall through */ }
    }

    // ── Fallback: use refresh token ──
    const incomingRefreshToken = req.cookies.refreshToken;
    if (!incomingRefreshToken) {
        throw new APIerror(401, "No valid session");
    }

    try {
        const decoded = jwt.verify(incomingRefreshToken, process.env.REFRESH_TOKEN_SECRET);
        const user = await User.findById(decoded._id).select("+refreshToken");
        if (!user || incomingRefreshToken !== user.refreshToken) {
            throw new APIerror(401, "Invalid refresh token");
        }
        const { accessToken, refreshToken } = await generateAccessRefreshTokens(user._id);
        const socketToken = user.generateSocketToken();
        const cookieOptions = { httpOnly: true, secure: true, sameSite: "none" };
        return res
            .status(200)
            .cookie("accessToken", accessToken, cookieOptions)
            .cookie("refreshToken", refreshToken, cookieOptions)
            .json(
                new APIresponse(200, { socketToken }, "Socket token generated"),
            );
    } catch (error) {
        throw new APIerror(401, "Invalid refresh token");
    }
});

const forgotPasswordRequest = asyncHandler(async (req, res) => {
    const { email } = req.body;
    const user = await User.findOne({ email });
    if (!user) {
        throw new APIerror(404, "User does not exist");
    }
    const { unhashedToken, hashedToken, expiryTime } =
        user.generateTemporaryToken();
    user.forgotPasswordToken = hashedToken;
    user.forgotPasswordExpiry = expiryTime;
    await user.save({ validateBeforeSave: false });
    await sendEmail({
        email: user.email,
        subject: "Password reset request",
        mailgenContent: forgotPasswordMailgenContent(
            user.username,
            `${process.env.FORGOT_PASSWORD_REDIRECT_URL}/${unhashedToken}`,
        ),
    });
    return res
        .status(200)
        .json(
            new APIresponse(200, {}, "Reset password email sent successfully"),
        );
});

const resetPassword = asyncHandler(async (req, res) => {
    const { password } = req.body;
    const hashedToken = crypto
        .createHash("sha256")
        .update(req.params.unhashedToken)
        .digest("hex");
    const user = await User.findOne({
        forgotPasswordToken: hashedToken,
        forgotPasswordExpiry: { $gt: Date.now() },
    });
    if (!user) {
        throw new APIerror(
            400,
            "Forgot password token is invalid or has expired",
        );
    }
    user.password = password;
    await user.save();
    return res
        .status(200)
        .json(new APIresponse(200, {}, "Password reset successful"));
});

const changeProfile = asyncHandler(async (req, res) => {
    const { bio, location } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) {
        throw new APIerror(404, "User not found");
    }
    if (req.file) user.profilePhoto = req.file.path;
    if (bio !== undefined) user.bio = bio;
    if (location !== undefined) user.location = location;
    user.isProfileCompleted = true;
    await user.save({ validateBeforeSave: false });
    return res
        .status(200)
        .json(new APIresponse(200, { user }, "Profile completed successfully"));
});

export {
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
};
