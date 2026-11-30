
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

import {
  loginApi,
  getCurrentUserApi,
  logoutApi,
  acceptInvitationApi,
} from "../features/auth/services/auth.api";
import { refreshAccessToken } from "../api/apiClient";

const AuthContext = createContext(null);
const ACCESS_TOKEN_EXPIRY_KEY = "accessTokenExpiresAt";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpiredMessage, setSessionExpiredMessage] = useState("");
  const [tokenExpiresAt, setTokenExpiresAt] = useState(() => {
    const stored = Number(localStorage.getItem(ACCESS_TOKEN_EXPIRY_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : null;
  });

  const clearSession = useCallback((message) => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem(ACCESS_TOKEN_EXPIRY_KEY);
    localStorage.removeItem("user");
    setUser(null);
    setTokenExpiresAt(null);
    if (message) setSessionExpiredMessage(message);
  }, []);

  useEffect(() => {
    async function initializeAuth() {
      const token = localStorage.getItem("accessToken");

      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const result = await getCurrentUserApi();
        const currentUser = result?.user ?? result;

        setUser(currentUser);
        localStorage.setItem("user", JSON.stringify(currentUser));
      } catch (error) {
        clearSession();
      } finally {
        setLoading(false);
      }
    }

    initializeAuth();
  }, [clearSession]);

  useEffect(() => {
    const handleSessionExpired = (event) => {
      clearSession(
        event.detail?.message || "For your security you were logged out."
      );
    };
    const handleUserUpdated = (event) => {
      if (!event.detail) return;
      setUser(event.detail);
      localStorage.setItem("user", JSON.stringify(event.detail));
    };
    const handleTokensUpdated = (event) => {
      setTokenExpiresAt(event.detail?.expiresAt || null);
    };
    const handleStorage = (event) => {
      if (
        (event.key === "accessToken" || event.key === "refreshToken") &&
        !event.newValue
      ) {
        clearSession("For your security you were logged out.");
      } else if (event.key === ACCESS_TOKEN_EXPIRY_KEY && event.newValue) {
        setTokenExpiresAt(Number(event.newValue) || null);
      }
    };
    window.addEventListener("auth:session-expired", handleSessionExpired);
    window.addEventListener("auth:user-updated", handleUserUpdated);
    window.addEventListener("auth:tokens-updated", handleTokensUpdated);
    window.addEventListener("storage", handleStorage);
    return () => {
      window.removeEventListener("auth:session-expired", handleSessionExpired);
      window.removeEventListener("auth:user-updated", handleUserUpdated);
      window.removeEventListener("auth:tokens-updated", handleTokensUpdated);
      window.removeEventListener("storage", handleStorage);
    };
  }, [clearSession]);

  useEffect(() => {
    if (!user || !tokenExpiresAt) return undefined;

    let retryTimer;
    let cancelled = false;
    const refresh = async () => {
      try {
        await refreshAccessToken();
      } catch (error) {
        if (![400, 401, 403].includes(error.status)) {
          console.error("Scheduled session refresh failed:", error);
          if (!cancelled) {
            retryTimer = window.setTimeout(refresh, 30_000);
          }
        }
      }
    };
    const delay = Math.max(0, tokenExpiresAt - Date.now() - 60_000);
    const refreshTimer = window.setTimeout(refresh, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(refreshTimer);
      window.clearTimeout(retryTimer);
    };
  }, [user, tokenExpiresAt]);

  const establishSession = async (data) => {
    if (!data?.accessToken || !data?.refreshToken || !data?.user) {
      throw new Error("استجابة تسجيل الدخول غير مكتملة");
    }

    localStorage.setItem("accessToken", data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    const expiresAt = Date.now() + (Number(data.expiresIn) || 600) * 1000;
    localStorage.setItem(ACCESS_TOKEN_EXPIRY_KEY, String(expiresAt));
    setTokenExpiresAt(expiresAt);
    setSessionExpiredMessage("");

    let profile;
    try {
      profile = await getCurrentUserApi();
    } catch (error) {
      clearSession();
      error.authStage = "profile";
      throw error;
    }

    const currentUser = profile?.user ?? profile;
    if (!currentUser?.id || !currentUser?.role) {
      clearSession();
      const error = new Error("Unable to load account details. Please try again.");
      error.authStage = "profile";
      throw error;
    }

    localStorage.setItem("user", JSON.stringify(currentUser));
    window.dispatchEvent(
      new CustomEvent("auth:user-updated", { detail: currentUser })
    );
    setUser(currentUser);

    return currentUser;
  };

  const login = async (credentials) =>
    establishSession(await loginApi(credentials));

  const acceptInvitation = async (token, password) =>
    establishSession(await acceptInvitationApi(token, password));

  const logout = async () => {
    try {
      await logoutApi();
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      clearSession();
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        sessionExpiredMessage,
        dismissSessionExpired: () => setSessionExpiredMessage(""),
        login,
        acceptInvitation,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}
