import { withAuth } from "utils/auth";
import { AssetError, listUploadedAssets, saveUploadedAsset } from "utils/config/assets";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorUploadAPI");

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "15mb",
    },
  },
};

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const kind = req.query?.kind === "wallpaper" ? "wallpaper" : "uploaded";
      const items = await listUploadedAssets(kind);
      return res.status(200).json({ kind, items });
    }

    if (req.method === "POST") {
      const { kind = "uploaded", filename, dataBase64 } = req.body || {};
      const saved = await saveUploadedAsset({ kind, filename, dataBase64 });
      return res.status(200).json({ ok: true, ...saved });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    if (err instanceof AssetError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to handle asset upload: %s", err?.message || err);
    return res.status(500).json({ error: "上传图片失败" });
  }
}

export default withAuth(handler);
