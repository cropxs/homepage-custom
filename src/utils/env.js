export function isAuthEnabled() {
  return process.env.HOMEPAGE_AUTH_ENABLED === "true";
}

export function isWebEditEnabled() {
  return process.env.ENABLE_WEB_EDIT === "true";
}

export function getWebAccessPassword() {
  return process.env.WEB_ACCESS_PASSWORD || "";
}

export function isWebAccessPasswordEnabled() {
  return getWebAccessPassword().length > 0;
}

export function getWebSessionDays() {
  const parsed = parseInt(process.env.WEB_SESSION_DAYS || "365", 10);
  if (Number.isFinite(parsed) && parsed >= 1) {
    return parsed;
  }
  return 365;
}

// Frozen at module load, so map them before anything imports it
export function applyNextAuthEnv() {
  if (!process.env.NEXTAUTH_SECRET && process.env.HOMEPAGE_AUTH_SECRET) {
    process.env.NEXTAUTH_SECRET = process.env.HOMEPAGE_AUTH_SECRET;
  }
  if (!process.env.NEXTAUTH_URL && process.env.HOMEPAGE_EXTERNAL_URL) {
    process.env.NEXTAUTH_URL = process.env.HOMEPAGE_EXTERNAL_URL;
  }
}
