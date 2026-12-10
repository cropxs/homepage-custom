import { withAuth } from "utils/auth";
import { bookmarksResponse, servicesResponse } from "utils/config/api-response";
import { getSettings } from "utils/config/config";
import {
  EditorError,
  getEditableBookmarks,
  getEditableServices,
  listBackups,
  restoreBackup,
} from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorBackupsAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const backups = await listBackups();
      return res.status(200).json({ backups });
    }

    if (req.method === "POST") {
      const { filename } = req.body || {};
      const outcome = await restoreBackup(filename);
      const [bookmarks, services, editableBookmarks, editableServices, backups] = await Promise.all([
        bookmarksResponse(),
        servicesResponse(),
        getEditableBookmarks(),
        getEditableServices(),
        listBackups(),
      ]);
      const { providers: _providers, ...safeSettings } = getSettings();

      return res.status(200).json({
        ok: true,
        ...outcome,
        bookmarks,
        services,
        editable: {
          bookmarks: editableBookmarks,
          services: editableServices,
        },
        settings: safeSettings,
        backups,
      });
    }

    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Backup management error: %s", err?.message || err);
    return res.status(500).json({ error: "备份操作失败" });
  }
}

export default withAuth(handler);
