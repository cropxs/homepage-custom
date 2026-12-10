import { withAuth } from "utils/auth";
import { EditorError, getEditableBookmarks, getEditableServices } from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorConfigAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    const type = req.query?.type || "all";

    if (type === "bookmarks") {
      const bookmarks = await getEditableBookmarks();
      return res.status(200).json({ bookmarks });
    }

    if (type === "services") {
      const services = await getEditableServices();
      return res.status(200).json({ services });
    }

    if (type === "all") {
      const [bookmarks, services] = await Promise.all([getEditableBookmarks(), getEditableServices()]);
      return res.status(200).json({ bookmarks, services });
    }

    return res.status(400).json({ error: `Unsupported config type: ${type}` });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to read editable config: %s", err?.message || err);
    return res.status(500).json({ error: "读取可编辑配置失败" });
  }
}

export default withAuth(handler);
