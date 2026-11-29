import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCustomerHistory } from "../api/customers";
import { CustomerHistoryPage } from "../pages/CustomerHistoryPage";
import { ana, rental, renderAt } from "./fixtures";

vi.mock("../api/customers", () => ({ getCustomerHistory: vi.fn() }));

function renderPage() {
  return renderAt(
    "/customers/1/history",
    "/customers/:customerId/history",
    <CustomerHistoryPage />,
  );
}

describe("customer history page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists the rentals of the customer", async () => {
    vi.mocked(getCustomerHistory).mockResolvedValue({
      customer: { id: 1, full_name: ana.full_name, completed_rentals: 2 },
      count: 1,
      next: null,
      results: [rental],
    });

    renderPage();

    expect(await screen.findByText("ABC1D23 - Onix")).toBeInTheDocument();
    expect(screen.getByText("Devolvida")).toBeInTheDocument();
    expect(screen.getByText("R$ 435,00")).toBeInTheDocument();
    expect(screen.getByText(/Ana Silva · 2 locações concluídas/)).toBeInTheDocument();
    expect(getCustomerHistory).toHaveBeenCalledWith(1);
  });

  it("shows an empty state", async () => {
    vi.mocked(getCustomerHistory).mockResolvedValue({
      customer: { id: 1, full_name: ana.full_name, completed_rentals: 0 },
      count: 0,
      next: null,
      results: [],
    });

    renderPage();

    expect(await screen.findByText("Este cliente ainda não tem locações.")).toBeInTheDocument();
  });

  it("shows the API error", async () => {
    vi.mocked(getCustomerHistory).mockRejectedValue(new Error("Cliente não encontrado."));

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Cliente não encontrado.");
  });
});
