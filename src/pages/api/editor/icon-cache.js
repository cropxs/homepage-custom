import { withAuth } from "utils/auth";
import { AssetError, getOrFetchCachedIcon, validateRemoteImageUrl } from "utils/config/assets";
import { isAuthEnabled, isWebAccessPasswordEnabled } from "utils/env";

async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const rawUrl = typeof req.query?.url === "string" ? req.query.url : "";
  let normalizedUrl;
  try {
    normalizedUrl = validateRemoteImageUrl(rawUrl);
  } catch (err) {
    return res.status(400).json({ error: err.message });
  }

  try {
    const asset = await getOrFetchCachedIcon(normalizedUrl);
    res.setHeader("Content-Type", asset.contentType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (asset.isSvg) {
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    }
    const cacheHeader =
      isAuthEnabled() || isWebAccessPasswordEnabled()
        ? "private, max-age=86400"
        : "public, max-age=604800, immutable";
    res.setHeader("Cache-Control", cacheHeader);
    return res.status(200).send(asset.buffer);
  } catch (err) {
    if (err instanceof AssetError && err.statusCode === 400) {
      return res.status(400).json({ error: err.message });
    }
    // Graceful fallback: redirect browser to the original URL
    res.setHeader("Cache-Control", "no-store");
    return res.redirect(302, normalizedUrl);
  }
}

export default withAuth(handler);
