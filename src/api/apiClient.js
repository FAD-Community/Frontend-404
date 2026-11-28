
const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/+$/, "");
const ACCESS_TOKEN_EXPIRY_KEY = "accessTokenExpiresAt";

let refreshRequest;

function isAuthEndpoint(url) {
  return /\/auth\/(login|refresh|logout)(?:\?|$)/i.test(url);
}

function expireSession(message = "For your security you were logged out.") {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem(ACCESS_TOKEN_EXPIRY_KEY);
  localStorage.removeItem("user");
  window.dispatchEvent(
    new CustomEvent("auth:session-expired", { detail: { message } })
  );
}

async function refreshAccessToken(staleAccessToken) {
  const refreshToken = localStorage.getItem("refreshToken");
  if (!refreshToken) {
    expireSession();
    return null;
  }

  if (!refreshRequest) {
    const refreshWithLatestToken = async () => {
      const currentAccessToken = localStorage.getItem("accessToken");
      if (staleAccessToken && currentAccessToken !== staleAccessToken) {
        return currentAccessToken;
      }

      const currentRefreshToken = localStorage.getItem("refreshToken");

      if (!currentRefreshToken) {
        expireSession();
        return null;
      }

      // Another tab may already have rotated this one-time token.
      if (currentRefreshToken !== refreshToken) {
        return localStorage.getItem("accessToken");
      }

      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: currentRefreshToken }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const error = new Error(
          data?.detail || data?.title || `Token refresh failed: ${response.status}`
        );
        error.status = response.status;
        if (response.status === 403) {
          expireSession("Your account is inactive. Please contact an administrator.");
        } else if ([400, 401].includes(response.status)) {
          expireSession();
        }
        throw error;
      }

      if (!data?.accessToken || !data?.refreshToken) {
        expireSession();
        throw new Error("The token refresh response did not include both tokens.");
      }

      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("refreshToken", data.refreshToken);
      const expiresAt = Date.now() + (Number(data.expiresIn) || 600) * 1000;
      localStorage.setItem(ACCESS_TOKEN_EXPIRY_KEY, String(expiresAt));
      window.dispatchEvent(
        new CustomEvent("auth:tokens-updated", { detail: { expiresAt } })
      );
      if (data.user) {
        localStorage.setItem("user", JSON.stringify(data.user));
        window.dispatchEvent(new CustomEvent("auth:user-updated", { detail: data.user }));
      }

      return data.accessToken;
    };

    refreshRequest = (async () => {
      if (navigator.locks?.request) {
        return navigator.locks.request(
          "kidoo-auth-refresh",
          refreshWithLatestToken
        );
      }
      return refreshWithLatestToken();
    })().finally(() => {
      refreshRequest = null;
    });
  }

  return refreshRequest;
}

export { refreshAccessToken };

export async function authenticatedFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = localStorage.getItem("accessToken");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(url, { ...options, headers });
  if (response.status !== 401 || isAuthEndpoint(url)) return response;

  const nextToken = await refreshAccessToken(token);
  if (!nextToken) return response;

  const retryHeaders = new Headers(options.headers || {});
  retryHeaders.set("Authorization", `Bearer ${nextToken}`);
  const retried = await fetch(url, { ...options, headers: retryHeaders });

  if (retried.status === 401) expireSession();
  return retried;
}

export async function apiRequest(endpoint, options = {}) {
  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  let response;

  try {
    response = await authenticatedFetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (error) {
    if (error?.name === "AbortError" || error?.status) throw error;
    throw new Error("تعذر الاتصال بالسيرفر. تحقق من الإنترنت.");
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(
      data?.title || data?.message || "حدث خطأ أثناء تنفيذ الطلب"
    );

    error.status = response.status;
    error.code = data?.code;
    error.data = data;

    throw error;
  }

  return data;
}
