import cloudinary from "../utils/cloudinary.js";
import multer from "multer";
import { CloudinaryStorage } from "multer-storage-cloudinary";

const storage = new CloudinaryStorage({
    cloudinary,
    params: async (req, file) => {
        let folder = "AlignX/files";
        let resource_type = "auto";
        if (file.mimetype.startsWith("image")) {
            folder = "AlignX/images";
        } else if (file.mimetype.startsWith("video")) {
            folder = "AlignX/videos";
        } else if (file.mimetype.startsWith("audio")) {
            folder = "AlignX/audios";
        }
        return {
            folder,
            resource_type,
            public_id:
                Date.now() +
                "-" +
                file.originalname +
                "-" +
                Math.round(Math.random() * 1e9),
        };
    },
});

export const upload = multer({
    storage,
});
