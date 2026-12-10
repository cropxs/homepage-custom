import { withAuth } from "utils/auth";
import { bookmarksResponse, servicesResponse } from "utils/config/api-response";
import { getSettings } from "utils/config/config";
import {
  addGroup,
  deleteGroup,
  EditorError,
  getEditableBookmarks,
  getEditableServices,
  reorderGroups,
  updateGroupSettings,
} from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorGroupsAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const kind = req.body?.kind;
    let outcome;

    if (req.method === "POST") {
      outcome = await addGroup(kind, req.body);
    } else if (req.method === "PUT") {
      outcome = await updateGroupSettings(kind, req.body);
    } else if (req.method === "PATCH") {
      outcome = await reorderGroups(kind, req.body);
    } else if (req.method === "DELETE") {
      outcome = await deleteGroup(kind, req.body);
    } else {
      res.setHeader("Allow", "POST, PUT, PATCH, DELETE");
      return res.status(405).json({ error: "Method not allowed" });
    }

    const { providers: _providers, ...safeSettings } = getSettings();

    if (kind === "bookmarks" || kind === "bookmark") {
      const [bookmarks, editable] = await Promise.all([bookmarksResponse(), getEditableBookmarks()]);
      return res.status(200).json({
        ok: true,
        hash: outcome.hash,
        backupFile: outcome.backupFile,
        result: outcome.result,
        bookmarks,
        editable,
        settings: safeSettings,
      });
    }

    const [services, editable] = await Promise.all([servicesResponse(), getEditableServices()]);
    return res.status(200).json({
      ok: true,
      hash: outcome.hash,
      backupFile: outcome.backupFile,
      result: outcome.result,
      services,
      editable,
      settings: safeSettings,
    });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to manage groups: %s", err?.message || err);
    return res.status(500).json({ error: "分组操作失败" });
  }
}

export default withAuth(handler);
