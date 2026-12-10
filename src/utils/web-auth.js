import { getWebAccessPassword, getWebSessionDays, isWebAccessPasswordEnabled } from "utils/env";

export const WEB_SESSION_COOKIE_NAME = "homepage_web_access";

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 60 * 1000;
const rateLimitStore = new Map();

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(str) {
  const padded = str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function timingSafeEqualBytes(a, b) {
  if (!(a instanceof Uint8Array) || !(b instanceof Uint8Array) || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256Bytes(str) {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", textEncoder.encode(str));
  return new Uint8Array(digest);
}

async function deriveSigningKey(password) {
  const material = await sha256Bytes(`homepage-web-access-v1:${password}`);
  return globalThis.crypto.subtle.importKey(
    "raw",
    material,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

async function signPayload(encodedPayload, password) {
  const key = await deriveSigningKey(password);
  const sig = await globalThis.crypto.subtle.sign("HMAC", key, textEncoder.encode(encodedPayload));
  return bytesToBase64Url(new Uint8Array(sig));
}

export async function verifyWebAccessPassword(candidate, expected = getWebAccessPassword()) {
  if (typeof candidate !== "string" || typeof expected !== "string" || !expected.length) {
    return false;
  }
  const [a, b] = await Promise.all([sha256Bytes(candidate), sha256Bytes(expected)]);
  return timingSafeEqualBytes(a, b);
}

export async function createWebSessionToken(password = getWebAccessPassword(), sessionDays = getWebSessionDays()) {
  const now = Date.now();
  const maxAgeSeconds = Math.max(1, sessionDays) * 86400;
  const payload = {
    v: 1,
    iat: now,
    exp: now + maxAgeSeconds * 1000,
  };
  const encodedPayload = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const signature = await signPayload(encodedPayload, password);
  return {
    token: `${encodedPayload}.${signature}`,
    maxAgeSeconds,
  };
}

export async function verifyWebSessionToken(token, password = getWebAccessPassword()) {
  if (!token || typeof token !== "string" || !password) {
    return false;
  }
  const parts = token.split(".");
  if (parts.length !== 2) {
    return false;
  }
  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) {
    return false;
  }

  try {
    const expectedSig = await signPayload(encodedPayload, password);
    const sigMatch = timingSafeEqualBytes(base64UrlToBytes(providedSig), base64UrlToBytes(expectedSig));
    if (!sigMatch) {
      return false;
    }
    const payload = JSON.parse(textDecoder.decode(base64UrlToBytes(encodedPayload)));
    if (!payload || payload.v !== 1 || typeof payload.exp !== "number") {
      return false;
    }
    return payload.exp > Date.now();
  } catch {
    return false;
  }
}

function getHeaderValue(req, name) {
  if (!req?.headers) return "";
  if (typeof req.headers.get === "function") {
    return req.headers.get(name) || "";
  }
  const lower = name.toLowerCase();
  return req.headers[lower] || req.headers[name] || "";
}

export function isHttpsRequest(req) {
  const forwardedProto = getHeaderValue(req, "x-forwarded-proto");
  if (forwardedProto) {
    const firstProto = String(forwardedProto).split(",")[0].trim().toLowerCase();
    return firstProto === "https";
  }
  if (req?.nextUrl?.protocol) {
    return req.nextUrl.protocol === "https:";
  }
  if (typeof req?.url === "string" && req.url.toLowerCase().startsWith("https://")) {
    return true;
  }
  if (req?.socket?.encrypted || req?.connection?.encrypted) {
    return true;
  }
  return false;
}

export function extractWebSessionCookie(req) {
  if (req?.cookies) {
    if (typeof req.cookies.get === "function") {
      return req.cookies.get(WEB_SESSION_COOKIE_NAME)?.value || "";
    }
    if (typeof req.cookies[WEB_SESSION_COOKIE_NAME] === "string") {
      return req.cookies[WEB_SESSION_COOKIE_NAME];
    }
  }

  const cookieHeader = getHeaderValue(req, "cookie");
  if (!cookieHeader) return "";

  const pairs = String(cookieHeader).split(";");
  for (const pair of pairs) {
    const eqIndex = pair.indexOf("=");
    if (eqIndex === -1) continue;
    const key = pair.slice(0, eqIndex).trim();
    if (key === WEB_SESSION_COOKIE_NAME) {
      return decodeURIComponent(pair.slice(eqIndex + 1).trim());
    }
  }
  return "";
}

export async function isWebAccessAuthorized(req) {
  if (!isWebAccessPasswordEnabled()) {
    return true;
  }
  const token = extractWebSessionCookie(req);
  if (!token) {
    return false;
  }
  return verifyWebSessionToken(token);
}

export function buildSessionCookieHeader(token, { maxAgeSeconds, secure = false }) {
  const attrs = [
    `${WEB_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure) {
    attrs.push("Secure");
  }
  return attrs.join("; ");
}

export function buildClearCookieHeader({ secure = false } = {}) {
  const attrs = [
    `${WEB_SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (secure) {
    attrs.push("Secure");
  }
  return attrs.join("; ");
}

export function getClientIp(req) {
  const xff = getHeaderValue(req, "x-forwarded-for");
  if (xff) {
    return String(xff).split(",")[0].trim() || "unknown";
  }
  const realIp = getHeaderValue(req, "x-real-ip");
  if (realIp) {
    return String(realIp).trim();
  }
  return req?.socket?.remoteAddress || req?.connection?.remoteAddress || "unknown";
}

function pruneExpiredRateLimits(now) {
  if (rateLimitStore.size < 200) return;
  for (const [ip, entry] of rateLimitStore.entries()) {
    if (entry.lockedUntil && entry.lockedUntil <= now && now - entry.lastAttempt > LOCKOUT_MS * 2) {
      rateLimitStore.delete(ip);
    }
  }
}

export function checkLoginRateLimit(ip, now = Date.now()) {
  const entry = rateLimitStore.get(ip);
  if (!entry) {
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }
  if (entry.lockedUntil && entry.lockedUntil <= now) {
    rateLimitStore.delete(ip);
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function recordLoginFailure(ip, now = Date.now()) {
  pruneExpiredRateLimits(now);
  const existing = rateLimitStore.get(ip);
  const failures = (existing && (!existing.lockedUntil || existing.lockedUntil <= now) ? existing.failures : 0) + 1;

  if (failures >= MAX_FAILED_ATTEMPTS) {
    const lockedUntil = now + LOCKOUT_MS;
    rateLimitStore.set(ip, { failures, lockedUntil, lastAttempt: now });
    return {
      locked: true,
      retryAfterSeconds: Math.ceil(LOCKOUT_MS / 1000),
      remainingAttempts: 0,
    };
  }

  rateLimitStore.set(ip, { failures, lockedUntil: 0, lastAttempt: now });
  return {
    locked: false,
    retryAfterSeconds: 0,
    remainingAttempts: MAX_FAILED_ATTEMPTS - failures,
  };
}

export function clearLoginFailures(ip) {
  rateLimitStore.delete(ip);
}

export function resetRateLimitStoreForTests() {
  rateLimitStore.clear();
}
