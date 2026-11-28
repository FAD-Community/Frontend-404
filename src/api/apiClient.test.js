import { refreshAccessToken } from "./apiClient";

const originalFetch = global.fetch;

afterEach(() => {
  global.fetch = originalFetch;
  localStorage.clear();
});

test("refresh rotates and persists both tokens and the expiry time", async () => {
  const responseData = {
    accessToken: "new-access",
    refreshToken: "new-refresh",
    expiresIn: 600,
  };
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => responseData,
  });
  localStorage.setItem("refreshToken", "old-refresh");

  await expect(refreshAccessToken()).resolves.toBe("new-access");

  expect(JSON.parse(global.fetch.mock.calls[0][1].body)).toEqual({
    refreshToken: "old-refresh",
  });
  expect(localStorage.getItem("accessToken")).toBe("new-access");
  expect(localStorage.getItem("refreshToken")).toBe("new-refresh");
  expect(Number(localStorage.getItem("accessTokenExpiresAt"))).toBeGreaterThan(
    Date.now()
  );
});

test("a revoked refresh token clears the session and reports the security message", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: false,
    status: 401,
    json: async () => ({ detail: "session.revoked" }),
  });
  localStorage.setItem("refreshToken", "revoked-refresh");
  let expiredEvent;
  const handleExpired = (event) => {
    expiredEvent = event;
  };
  window.addEventListener("auth:session-expired", handleExpired);

  try {
    await expect(refreshAccessToken()).rejects.toMatchObject({ status: 401 });
    expect(localStorage.getItem("refreshToken")).toBeNull();
    expect(expiredEvent.detail.message).toBe(
      "For your security you were logged out."
    );
  } finally {
    window.removeEventListener("auth:session-expired", handleExpired);
  }
});

test("uses a newer access token instead of rotating a token another tab already refreshed", async () => {
  const locksDescriptor = Object.getOwnPropertyDescriptor(navigator, "locks");
  localStorage.setItem("accessToken", "expired-access");
  localStorage.setItem("refreshToken", "already-rotated-refresh");
  global.fetch = jest.fn();
  Object.defineProperty(navigator, "locks", {
    configurable: true,
    value: {
      request: async (_name, callback) => {
        localStorage.setItem("accessToken", "rotated-access");
        return callback();
      },
    },
  });

  try {
    await expect(refreshAccessToken("expired-access")).resolves.toBe(
      "rotated-access"
    );
    expect(global.fetch).not.toHaveBeenCalled();
  } finally {
    if (locksDescriptor) {
      Object.defineProperty(navigator, "locks", locksDescriptor);
    } else {
      delete navigator.locks;
    }
  }
});
