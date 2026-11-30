import { fireEvent, render, screen } from "@testing-library/react";
import Activate from "./Activate";
import { AuthProvider } from "../context/AuthContext";
import {
  acceptInvitationApi,
  getCurrentUserApi,
} from "../features/auth/services/auth.api";
import { getInvitationApi } from "../features/auth/services/invitations.api";

jest.mock("react-router-dom", () => ({
  useNavigate: () => jest.fn(),
  useParams: () => ({ token: "invite-token" }),
  useSearchParams: () => [new URLSearchParams()],
}));

jest.mock("../features/auth/services/invitations.api", () => ({
  getInvitationApi: jest.fn(),
  acceptInvitationApi: jest.fn(),
}));

jest.mock("../features/auth/services/auth.api", () => {
  const invitationApi = jest.requireMock(
    "../features/auth/services/invitations.api"
  );
  return {
    loginApi: jest.fn(),
    getCurrentUserApi: jest.fn(),
    logoutApi: jest.fn(),
    acceptInvitationApi: invitationApi.acceptInvitationApi,
  };
});

const invitation = {
  fullName: "Ahmed Hassan",
  role: "Admin",
  email: "ahmed@example.com",
  username: "ahmed.h",
  nurseryName: "Little Garden Nursery",
  invitedBy: "Mona Saleh",
  expiresAt: "2026-12-01T09:30:00Z",
};

function renderActivation() {
  return render(
    <AuthProvider>
      <Activate />
    </AuthProvider>
  );
}

beforeEach(() => {
  localStorage.clear();
  getInvitationApi.mockReset();
  acceptInvitationApi.mockReset();
  getCurrentUserApi.mockReset();
});

test("shows invitation details, accepts a valid password, and activates the session", async () => {
  getInvitationApi.mockResolvedValue(invitation);
  acceptInvitationApi.mockResolvedValue({
    accessToken: "access",
    expiresIn: 600,
    refreshToken: "refresh",
    user: { id: 8, fullName: invitation.fullName, role: "Admin" },
  });
  getCurrentUserApi.mockResolvedValue({
    id: 8,
    fullName: invitation.fullName,
    role: "Admin",
    privileges: ["DASHBOARD_VIEW"],
  });

  renderActivation();

  expect(
    await screen.findByRole("heading", { name: "Welcome, Ahmed!" })
  ).toBeInTheDocument();
  expect(screen.getByText(invitation.email)).toBeInTheDocument();
  expect(screen.getByText(invitation.username)).toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  fireEvent.change(screen.getByLabelText("New password"), {
    target: { value: "Garden#2026" },
  });
  fireEvent.change(screen.getByLabelText("Confirm password"), {
    target: { value: "Garden#2026" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create password" }));

  expect(
    await screen.findByRole("heading", { name: "Your account is active" })
  ).toBeInTheDocument();
  expect(acceptInvitationApi).toHaveBeenCalledWith(
    "invite-token",
    "Garden#2026"
  );
  expect(localStorage.getItem("refreshToken")).toBe("refresh");

  fireEvent.click(screen.getByRole("button", { name: "Continue to dashboard" }));
});

test("shows the expired-link screen for a used or expired invitation", async () => {
  getInvitationApi.mockRejectedValue(
    Object.assign(new Error("Invitation expired"), {
      status: 410,
      data: { detail: "The invitation expired." },
    })
  );

  renderActivation();

  expect(
    await screen.findByRole("heading", {
      name: "This invitation has expired or was already used",
    })
  ).toBeInTheDocument();
  expect(screen.getByText("The invitation expired.")).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Go to sign in" })
  ).toBeInTheDocument();
});
