import { asyncHandler } from "../utils/async-handler.js";
import { APIresponse } from "../utils/api-response.js";

const uploadFile = asyncHandler(async (req, res) => {
    if (!req.file) {
        return res.status(400).json(new APIresponse(400, null, "No file provided"));
    }
    const data = {
        url: req.file.path,
        name: req.file.originalname,
        size: req.file.size,
        publicId: req.file.filename || req.file.public_id,
        mimeType: req.file.mimetype,
    };
    return res.status(200).json(new APIresponse(200, data, "File uploaded"));
});

export { uploadFile };
