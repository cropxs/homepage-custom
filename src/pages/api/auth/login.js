import { withAllowedHost } from "utils/auth";
import { getWebSessionDays, isWebAccessPasswordEnabled } from "utils/env";
import createLogger from "utils/logger";
import {
  buildSessionCookieHeader,
  checkLoginRateLimit,
  clearLoginFailures,
  createWebSessionToken,
  getClientIp,
  isHttpsRequest,
  recordLoginFailure,
  verifyWebAccessPassword,
} from "utils/web-auth";

const logger = createLogger("webAuthLogin");

async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!isWebAccessPasswordEnabled()) {
    return res.status(200).json({ ok: true, required: false });
  }

  const clientIp = getClientIp(req);
  const limit = checkLoginRateLimit(clientIp);
  if (!limit.allowed) {
    res.setHeader("Retry-After", String(limit.retryAfterSeconds));
    return res.status(429).json({
      error: `密码错误次数过多，请 ${limit.retryAfterSeconds} 秒后再试`,
      retryAfter: limit.retryAfterSeconds,
    });
  }

  const password = typeof req.body?.password === "string" ? req.body.password : "";
  const matched = await verifyWebAccessPassword(password);

  if (!matched) {
    logger.warn("Failed web access password attempt from %s", clientIp);
    const failure = recordLoginFailure(clientIp);
    if (failure.locked) {
      res.setHeader("Retry-After", String(failure.retryAfterSeconds));
      return res.status(429).json({
        error: `连续输错 5 次，已锁定 ${failure.retryAfterSeconds} 秒`,
        retryAfter: failure.retryAfterSeconds,
      });
    }
    return res.status(401).json({
      error: `访问密码错误，还可尝试 ${failure.remainingAttempts} 次`,
      remainingAttempts: failure.remainingAttempts,
    });
  }

  clearLoginFailures(clientIp);
  const sessionDays = getWebSessionDays();
  const { token, maxAgeSeconds } = await createWebSessionToken(undefined, sessionDays);
  const secure = isHttpsRequest(req);
  res.setHeader("Set-Cookie", buildSessionCookieHeader(token, { maxAgeSeconds, secure }));

  return res.status(200).json({ ok: true, sessionDays });
}

export default withAllowedHost(handler);
