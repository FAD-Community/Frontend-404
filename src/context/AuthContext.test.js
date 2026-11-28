import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider, useAuth } from "./AuthContext";
import {
  getCurrentUserApi,
  loginApi,
} from "../features/auth/services/auth.api";

jest.mock("../features/auth/services/auth.api", () => ({
  loginApi: jest.fn(),
  getCurrentUserApi: jest.fn(),
  logoutApi: jest.fn(),
}));

function AuthStatus() {
  const { user, login } = useAuth();

  return (
    <>
      <button
        type="button"
        onClick={() => login({ login: "admin", password: "secret" })}
      >
        Sign in
      </button>
      <div>{user ? `${user.role}:${user.privileges.join(",")}` : "Signed out"}</div>
    </>
  );
}

test("loads the full current-user profile immediately after sign-in", async () => {
  localStorage.clear();
  loginApi.mockResolvedValue({
    accessToken: "access",
    expiresIn: 600,
    refreshToken: "refresh",
    user: { id: 2, fullName: "Admin", role: "Admin" },
  });
  getCurrentUserApi.mockResolvedValue({
    id: 2,
    fullName: "Admin",
    role: "Admin",
    privileges: ["DASHBOARD_VIEW"],
  });

  render(
    <AuthProvider>
      <AuthStatus />
    </AuthProvider>
  );

  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => {
    expect(screen.getByText("Admin:DASHBOARD_VIEW")).toBeInTheDocument();
  });
  expect(getCurrentUserApi).toHaveBeenCalledTimes(1);
  expect(JSON.parse(localStorage.getItem("user"))).toMatchObject({
    id: 2,
    privileges: ["DASHBOARD_VIEW"],
  });
});
