import { Router } from "express";
import {
    getFriends,
    getRecommendedUsers,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    getIncomingFriendRequests,
    getOutgoingFriendRequests,
    getAcceptedFriendRequests,
    blockUser,
    unblockUser,
} from "../controllers/friendRequest.controller.js";
import { verifyJWT } from "../middlewares/user.middleware.js";

const router = Router();

router.route("/get-all-friends").get(verifyJWT, getFriends);
router.route("/get-recommended-users").get(verifyJWT, getRecommendedUsers);
router.route("/send-request/:receiverId").post(verifyJWT, sendFriendRequest);
router
    .route("/accept-request/:friendRequestId")
    .put(verifyJWT, acceptFriendRequest);
router
    .route("/reject-request/:friendRequestId")
    .put(verifyJWT, rejectFriendRequest);
router.route("/incoming-requests").get(verifyJWT, getIncomingFriendRequests);
router.route("/outgoing-requests").get(verifyJWT, getOutgoingFriendRequests);
router.route("/accepted-requests").get(verifyJWT, getAcceptedFriendRequests);
router.route("/block/:blockedUserId").post(verifyJWT, blockUser);
router.route("/unblock/:unblockedUserId").post(verifyJWT, unblockUser);

export default router;
