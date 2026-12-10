import { withAuth } from "utils/auth";
import { bookmarksResponse, servicesResponse } from "utils/config/api-response";
import {
  EditorError,
  getEditableBookmarks,
  getEditableServices,
  reorderItems,
} from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorReorderAPI");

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
    const kind = req.body?.kind;
    const outcome = await reorderItems(kind, req.body);

    if (kind === "bookmarks" || kind === "bookmark") {
      const [bookmarks, editable] = await Promise.all([bookmarksResponse(), getEditableBookmarks()]);
      return res.status(200).json({
        ok: true,
        hash: outcome.hash,
        backupFile: outcome.backupFile,
        bookmarks,
        editable,
      });
    }

    const [services, editable] = await Promise.all([servicesResponse(), getEditableServices()]);
    return res.status(200).json({
      ok: true,
      hash: outcome.hash,
      backupFile: outcome.backupFile,
      services,
      editable,
    });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to reorder items: %s", err?.message || err);
    return res.status(500).json({ error: "排序保存失败" });
  }
}

export default withAuth(handler);
