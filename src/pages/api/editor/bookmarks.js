import { withAuth } from "utils/auth";
import { bookmarksResponse } from "utils/config/api-response";
import {
  addBookmark,
  deleteBookmark,
  EditorError,
  getEditableBookmarks,
  updateBookmark,
} from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorBookmarksAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    let outcome;
    if (req.method === "POST") {
      outcome = await addBookmark(req.body);
    } else if (req.method === "PUT") {
      outcome = await updateBookmark(req.body);
    } else if (req.method === "DELETE") {
      outcome = await deleteBookmark(req.body);
    } else {
      res.setHeader("Allow", "POST, PUT, DELETE");
      return res.status(405).json({ error: "Method not allowed" });
    }

    const [bookmarks, editable] = await Promise.all([bookmarksResponse(), getEditableBookmarks()]);

    return res.status(200).json({
      ok: true,
      hash: outcome.hash,
      backupFile: outcome.backupFile,
      item: outcome.result,
      bookmarks,
      editable,
    });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to update bookmarks.yaml: %s", err?.message || err);
    return res.status(500).json({ error: "保存书签配置失败" });
  }
}

export default withAuth(handler);
