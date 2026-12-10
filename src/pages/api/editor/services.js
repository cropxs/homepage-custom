import { withAuth } from "utils/auth";
import { servicesResponse } from "utils/config/api-response";
import {
  addService,
  deleteService,
  EditorError,
  getEditableServices,
  updateService,
} from "utils/config/editor";
import { isWebEditEnabled } from "utils/env";
import createLogger from "utils/logger";

const logger = createLogger("editorServicesAPI");

async function handler(req, res) {
  if (!isWebEditEnabled()) {
    return res.status(403).json({ error: "Web editor is disabled" });
  }

  res.setHeader("Cache-Control", "no-store");

  try {
    let outcome;
    if (req.method === "POST") {
      outcome = await addService(req.body);
    } else if (req.method === "PUT") {
      outcome = await updateService(req.body);
    } else if (req.method === "DELETE") {
      outcome = await deleteService(req.body);
    } else {
      res.setHeader("Allow", "POST, PUT, DELETE");
      return res.status(405).json({ error: "Method not allowed" });
    }

    const [services, editable] = await Promise.all([servicesResponse(), getEditableServices()]);

    return res.status(200).json({
      ok: true,
      hash: outcome.hash,
      backupFile: outcome.backupFile,
      item: outcome.result,
      services,
      editable,
    });
  } catch (err) {
    if (err instanceof EditorError) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    logger.error("Failed to update services.yaml: %s", err?.message || err);
    return res.status(500).json({ error: "保存服务配置失败" });
  }
}

export default withAuth(handler);
