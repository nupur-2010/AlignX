import { AssetUtil, T } from "@tldraw/editor";

export const fileAssetProps = {
  name: T.string,
  size: T.number,
  mimeType: T.string.nullable(),
  src: T.srcUrl.nullable(),
};

export class FileAssetUtil extends AssetUtil {
  static type = "file";
  static props = fileAssetProps;

  acceptsMimeType(mimeType) {
    if (typeof mimeType !== "string") return false;
    if (mimeType.startsWith("image/")) return false;
    if (mimeType.startsWith("video/")) return false;
    return true;
  }

  getDefaultProps() {
    return { name: "", size: 0, mimeType: null, src: null };
  }

  async getAssetFromFile(file, assetId) {
    return {
      id: assetId,
      type: "file",
      typeName: "asset",
      props: {
        name: file.name,
        size: file.size,
        mimeType: file.type,
        src: "",
      },
      meta: {},
    };
  }
}
