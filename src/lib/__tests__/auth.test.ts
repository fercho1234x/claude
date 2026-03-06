// @vitest-environment node
import { test, expect, vi, beforeEach, afterEach } from "vitest";
import { jwtVerify, SignJWT } from "jose";

// Mock "server-only" to prevent it from throwing in test environment
vi.mock("server-only", () => ({}));

// Mock next/headers cookies
const mockSet = vi.fn();
const mockGet = vi.fn();
const mockDelete = vi.fn();

vi.mock("next/headers", () => ({
  cookies: vi.fn(() =>
    Promise.resolve({
      set: mockSet,
      get: mockGet,
      delete: mockDelete,
    })
  ),
}));

const JWT_SECRET = new TextEncoder().encode("development-secret-key");

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("JWT_SECRET", undefined as unknown as string);
});

afterEach(() => {
  vi.unstubAllEnvs();
});

test("sets a cookie named 'auth-token'", async () => {
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  expect(mockSet).toHaveBeenCalledOnce();
  expect(mockSet.mock.calls[0][0]).toBe("auth-token");
});

test("cookie value is a valid JWT token", async () => {
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const token = mockSet.mock.calls[0][1] as string;
  expect(typeof token).toBe("string");

  // Should decode without throwing
  const { payload } = await jwtVerify(token, JWT_SECRET);
  expect(payload).toBeDefined();
});

test("JWT payload contains userId and email", async () => {
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const token = mockSet.mock.calls[0][1] as string;
  const { payload } = await jwtVerify(token, JWT_SECRET);

  expect(payload.userId).toBe("user-123");
  expect(payload.email).toBe("user@example.com");
});

test("JWT payload contains expiresAt approximately 7 days from now", async () => {
  const before = Date.now();
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const after = Date.now();
  const token = mockSet.mock.calls[0][1] as string;
  const { payload } = await jwtVerify(token, JWT_SECRET);

  const expiresAt = new Date(payload.expiresAt as string).getTime();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  expect(expiresAt).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
  expect(expiresAt).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
});

test("cookie options include httpOnly: true", async () => {
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const options = mockSet.mock.calls[0][2] as Record<string, unknown>;
  expect(options.httpOnly).toBe(true);
});

test("cookie options include sameSite: 'lax'", async () => {
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const options = mockSet.mock.calls[0][2] as Record<string, unknown>;
  expect(options.sameSite).toBe("lax");
});

test("cookie options include path: '/'", async () => {
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const options = mockSet.mock.calls[0][2] as Record<string, unknown>;
  expect(options.path).toBe("/");
});

test("cookie expires in approximately 7 days", async () => {
  const before = Date.now();
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const after = Date.now();
  const options = mockSet.mock.calls[0][2] as Record<string, unknown>;
  const expires = (options.expires as Date).getTime();
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

  expect(expires).toBeGreaterThanOrEqual(before + sevenDaysMs - 1000);
  expect(expires).toBeLessThanOrEqual(after + sevenDaysMs + 1000);
});

test("cookie secure is false outside production", async () => {
  vi.stubEnv("NODE_ENV", "development");
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const options = mockSet.mock.calls[0][2] as Record<string, unknown>;
  expect(options.secure).toBe(false);
});

test("cookie secure is true in production", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const { createSession } = await import("@/lib/auth");

  await createSession("user-123", "user@example.com");

  const options = mockSet.mock.calls[0][2] as Record<string, unknown>;
  expect(options.secure).toBe(true);
});

test("works with different userId and email values", async () => {
  const { createSession } = await import("@/lib/auth");

  await createSession("another-user-456", "another@domain.org");

  const token = mockSet.mock.calls[0][1] as string;
  const { payload } = await jwtVerify(token, JWT_SECRET);

  expect(payload.userId).toBe("another-user-456");
  expect(payload.email).toBe("another@domain.org");
});

// --- getSession ---

async function makeToken(
  payload: object,
  expirationTime: string = "7d"
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setExpirationTime(expirationTime)
    .setIssuedAt()
    .sign(JWT_SECRET);
}

test("getSession returns null when no cookie is present", async () => {
  mockGet.mockReturnValue(undefined);
  const { getSession } = await import("@/lib/auth");

  const result = await getSession();

  expect(result).toBeNull();
});

test("getSession returns null when cookie has no value", async () => {
  mockGet.mockReturnValue({});
  const { getSession } = await import("@/lib/auth");

  const result = await getSession();

  expect(result).toBeNull();
});

test("getSession returns null when token is invalid", async () => {
  mockGet.mockReturnValue({ value: "not-a-valid-jwt" });
  const { getSession } = await import("@/lib/auth");

  const result = await getSession();

  expect(result).toBeNull();
});

test("getSession returns null when token is expired", async () => {
  const token = await makeToken(
    { userId: "user-123", email: "user@example.com", expiresAt: new Date() },
    "1ms"
  );
  await new Promise((r) => setTimeout(r, 10));
  mockGet.mockReturnValue({ value: token });
  const { getSession } = await import("@/lib/auth");

  const result = await getSession();

  expect(result).toBeNull();
});

test("getSession returns SessionPayload for a valid token", async () => {
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const token = await makeToken({
    userId: "user-123",
    email: "user@example.com",
    expiresAt,
  });
  mockGet.mockReturnValue({ value: token });
  const { getSession } = await import("@/lib/auth");

  const result = await getSession();

  expect(result).not.toBeNull();
  expect(result!.userId).toBe("user-123");
  expect(result!.email).toBe("user@example.com");
});

test("getSession reads the 'auth-token' cookie", async () => {
  mockGet.mockReturnValue(undefined);
  const { getSession } = await import("@/lib/auth");

  await getSession();

  expect(mockGet).toHaveBeenCalledWith("auth-token");
});
