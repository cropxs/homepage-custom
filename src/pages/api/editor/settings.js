import { withAuth } from "utils/auth";
import { getSettings } from "utils/config/config";
import { EditorError, getEditableSettings, updateEditableSettings } from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorSettingsAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    if (req.method === "GET") {
      const settings = await getEditableSettings();
      return res.status(200).json({ settings });
    }

    if (req.method === "PUT") {
      const outcome = await updateEditableSettings(req.body);
      const { providers: _providers, ...safeSettings } = getSettings();
      const editable = await getEditableSettings();
      return res.status(200).json({
        ok: true,
        hash: outcome.hash,
        backupFile: outcome.backupFile,
        settings: safeSettings,
        editable,
      });
    }

    res.setHeader("Allow", "GET, PUT");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to update settings.yaml: %s", err?.message || err);
    return res.status(500).json({ error: "保存全局设置失败" });
  }
}

export default withAuth(handler);
