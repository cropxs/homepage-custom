import { withAuth } from "utils/auth";
import { getIconCacheStats, refreshAllCachedIcons } from "utils/config/assets";
import { getEditableBookmarks, getEditableServices } from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("iconCacheManageAPI");

function collectServiceIconUrls(groups, acc = []) {
  for (const g of groups || []) {
    for (const item of g.items || []) {
      if (item.icon && /^https?:\/\//i.test(item.icon)) {
        acc.push(item.icon);
      }
    }
    if (g.groups?.length) {
      collectServiceIconUrls(g.groups, acc);
    }
  }
  return acc;
}

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const stats = await getIconCacheStats();
      return res.status(200).json(stats);
    }

    if (req.method === "POST") {
      const [bookmarks, services] = await Promise.all([getEditableBookmarks(), getEditableServices()]);
      const urls = [];
      for (const g of bookmarks.groups || []) {
        for (const item of g.items || []) {
          if (item.icon && /^https?:\/\//i.test(item.icon)) {
            urls.push(item.icon);
          }
        }
      }
      collectServiceIconUrls(services.groups || [], urls);

      const summary = await refreshAllCachedIcons(urls);
      return res.status(200).json({ ok: true, ...summary });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    logger.error("Icon cache management error: %s", err?.message || err);
    return res.status(500).json({ error: "图标缓存操作失败" });
  }
}

export default withAuth(handler);
