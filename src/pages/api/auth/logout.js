import { withAllowedHost } from "utils/auth";
import { buildClearCookieHeader, isHttpsRequest } from "utils/web-auth";

async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const secure = isHttpsRequest(req);
  res.setHeader("Set-Cookie", buildClearCookieHeader({ secure }));
  return res.status(200).json({ ok: true });
}

export default withAllowedHost(handler);
