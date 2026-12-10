import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildClearCookieHeader,
  buildSessionCookieHeader,
  checkLoginRateLimit,
  clearLoginFailures,
  createWebSessionToken,
  extractWebSessionCookie,
  isHttpsRequest,
  recordLoginFailure,
  resetRateLimitStoreForTests,
  verifyWebAccessPassword,
  verifyWebSessionToken,
  WEB_SESSION_COOKIE_NAME,
} from "utils/web-auth";

describe("utils/web-auth", () => {
  beforeEach(() => {
    resetRateLimitStoreForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("verifies passwords with constant-time digest comparison", async () => {
    expect(await verifyWebAccessPassword("secret123", "secret123")).toBe(true);
    expect(await verifyWebAccessPassword("wrong", "secret123")).toBe(false);
    expect(await verifyWebAccessPassword("", "secret123")).toBe(false);
  });

  it("signs and verifies HMAC-SHA256 session tokens without storing plaintext password", async () => {
    const { token, maxAgeSeconds } = await createWebSessionToken("my-pass", 365);
    expect(maxAgeSeconds).toBe(365 * 86400);
    expect(token).not.toContain("my-pass");
    expect(await verifyWebSessionToken(token, "my-pass")).toBe(true);
    expect(await verifyWebSessionToken(token, "other-pass")).toBe(false);
    expect(await verifyWebSessionToken(`${token}tampered`, "my-pass")).toBe(false);
  });

  it("dynamically toggles Secure cookie flag based on request protocol", () => {
    expect(isHttpsRequest({ headers: { "x-forwarded-proto": "https" } })).toBe(true);
    expect(isHttpsRequest({ headers: { "x-forwarded-proto": "http" } })).toBe(false);
    expect(isHttpsRequest({ headers: {}, url: "https://example.com/" })).toBe(true);
    expect(isHttpsRequest({ headers: {}, url: "http://192.168.1.2:3000/" })).toBe(false);

    const httpCookie = buildSessionCookieHeader("tok", { maxAgeSeconds: 3600, secure: false });
    expect(httpCookie).toContain("HttpOnly");
    expect(httpCookie).toContain("SameSite=Lax");
    expect(httpCookie).not.toContain("Secure");

    const httpsCookie = buildSessionCookieHeader("tok", { maxAgeSeconds: 3600, secure: true });
    expect(httpsCookie).toContain("Secure");

    const clearHttp = buildClearCookieHeader({ secure: false });
    expect(clearHttp).toContain("Max-Age=0");
    expect(clearHttp).not.toContain("Secure");
  });

  it("extracts session cookie from both Node and Fetch-style requests", () => {
    expect(extractWebSessionCookie({ cookies: { [WEB_SESSION_COOKIE_NAME]: "abc" } })).toBe("abc");
    expect(extractWebSessionCookie({ headers: { cookie: `foo=1; ${WEB_SESSION_COOKIE_NAME}=xyz` } })).toBe("xyz");
  });

  it("locks an IP for 60s after 5 consecutive failures and resets on success", () => {
    const ip = "10.0.0.99";
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i += 1) {
      const r = recordLoginFailure(ip, t0 + i * 100);
      expect(r.locked).toBe(false);
      expect(checkLoginRateLimit(ip, t0 + i * 100).allowed).toBe(true);
    }

    const fifth = recordLoginFailure(ip, t0 + 500);
    expect(fifth.locked).toBe(true);
    expect(fifth.retryAfterSeconds).toBe(60);

    const blocked = checkLoginRateLimit(ip, t0 + 10_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(40);

    // Unlocks after 60s
    expect(checkLoginRateLimit(ip, t0 + 61_000).allowed).toBe(true);

    // Clear resets immediately
    recordLoginFailure(ip, t0 + 62_000);
    clearLoginFailures(ip);
    expect(checkLoginRateLimit(ip, t0 + 62_100).allowed).toBe(true);
  });
});
