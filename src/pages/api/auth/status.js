import { withAllowedHost } from "utils/auth";
import { getWebSessionDays, isWebAccessPasswordEnabled, isWebEditEnabled } from "utils/env";
import { isWebAccessAuthorized } from "utils/web-auth";

async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const passwordRequired = isWebAccessPasswordEnabled();
  const authenticated = await isWebAccessAuthorized(req);

  return res.status(200).json({
    passwordRequired,
    authenticated,
    webEditEnabled: authenticated && isWebEditEnabled(),
    sessionDays: getWebSessionDays(),
  });
}

export default withAllowedHost(handler);
