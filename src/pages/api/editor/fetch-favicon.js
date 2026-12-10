import { withAuth } from "utils/auth";
import { AssetError, fetchWebsiteFavicon } from "utils/config/assets";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("fetchFaviconAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const { url } = req.body || {};
    const result = await fetchWebsiteFavicon(url);
    return res.status(200).json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof AssetError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to fetch favicon: %s", err?.message || err);
    return res.status(500).json({ error: "抓取网站图标失败" });
  }
}

export default withAuth(handler);
