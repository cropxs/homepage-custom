import { withAuth } from "utils/auth";
import { AssetError, readAssetFile } from "utils/config/assets";

async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const filename = typeof req.query?.filename === "string" ? req.query.filename : "";

  try {
    const asset = await readAssetFile("wallpaper", filename);
    if (!asset) {
      return res.status(404).json({ error: "Not found" });
    }
    res.setHeader("Content-Type", asset.contentType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (asset.isSvg) {
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    }
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    return res.status(200).send(asset.buffer);
  } catch (err) {
    if (err instanceof AssetError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return res.status(500).json({ error: "读取壁纸失败" });
  }
}

// Allow public read when a specific wallpaper filename is requested so the login screen can render the background.
export default withAuth(handler, { public: (req) => Boolean(req.query?.filename) });
