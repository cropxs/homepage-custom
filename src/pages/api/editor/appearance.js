import { withAuth } from "utils/auth";
import { getSettings } from "utils/config/config";
import { EditorError, updateCustomAppearance } from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorAppearanceAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  if (req.method !== "PUT") {
    res.setHeader("Allow", "PUT");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const outcome = await updateCustomAppearance(req.body);
    const { providers: _providers, ...safeSettings } = getSettings();

    return res.status(200).json({
      ok: true,
      hash: outcome.hash,
      backupFile: outcome.backupFile,
      custom: outcome.result,
      settings: safeSettings,
    });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to save custom appearance: %s", err?.message || err);
    return res.status(500).json({ error: "保存外观样式失败" });
  }
}

export default withAuth(handler);
