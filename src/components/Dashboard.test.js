import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import Dashboard from "./Dashboard";
import { AuthProvider } from "../context/AuthContext";
import { useDashboardSummary } from "../features/dashboard/hooks/useDashboardSummary";

jest.mock("../features/dashboard/hooks/useDashboardSummary", () => ({
  useDashboardSummary: jest.fn(),
}));

const dashboardData = {
  totals: {},
  fever: { items: [], count: 0 },
  noLunch: { students: 0 },
  classesWithoutTeacher: { items: [], count: 0 },
  teachersWithoutClass: [],
  mealsByClass: [],
  parentsWithoutChild: 0,
  expiredInvitations: 0,
};

test("changing the dashboard date filter refetches the selected range", async () => {
  localStorage.clear();
  useDashboardSummary.mockReturnValue({
    data: dashboardData,
    loading: false,
    error: "",
    refetch: jest.fn(),
  });

  render(
    <AuthProvider>
      <Dashboard />
    </AuthProvider>
  );

  fireEvent.click(
    screen.getByRole("button", { name: /^▦\s*Today$/i })
  );
  fireEvent.click(screen.getByRole("button", { name: /yesterday/i }));

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const expectedDate = [
    yesterday.getFullYear(),
    String(yesterday.getMonth() + 1).padStart(2, "0"),
    String(yesterday.getDate()).padStart(2, "0"),
  ].join("-");

  await waitFor(() => {
    expect(useDashboardSummary).toHaveBeenLastCalledWith(
      expectedDate,
      expectedDate
    );
  });
});
