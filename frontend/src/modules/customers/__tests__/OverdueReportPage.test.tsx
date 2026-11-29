import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getOverdueReport } from "../api/customers";
import { OverdueReportPage } from "../pages/OverdueReportPage";
import { overdue, renderAt } from "./fixtures";

vi.mock("../api/customers", () => ({ getOverdueReport: vi.fn() }));

describe("overdue report page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("lists the overdue rentals with the customer contact", async () => {
    vi.mocked(getOverdueReport).mockResolvedValue({
      count: 1,
      next: null,
      results: [overdue],
    });

    renderAt("/customers/overdue", "/customers/overdue", <OverdueReportPage />);

    expect(await screen.findByText("Ana Silva")).toBeInTheDocument();
    expect(screen.getByText("11990000000 · ana@example.test")).toBeInTheDocument();
    expect(screen.getByText("R$ 180,00")).toBeInTheDocument();
    expect(screen.getByText("ABC1D23 - Onix")).toBeInTheDocument();
  });

  it("shows an empty state when nothing is overdue", async () => {
    vi.mocked(getOverdueReport).mockResolvedValue({ count: 0, next: null, results: [] });

    renderAt("/customers/overdue", "/customers/overdue", <OverdueReportPage />);

    expect(await screen.findByText("Nenhuma locação atrasada.")).toBeInTheDocument();
  });

  it("shows the API error", async () => {
    vi.mocked(getOverdueReport).mockRejectedValue(new Error("Falha de rede"));

    renderAt("/customers/overdue", "/customers/overdue", <OverdueReportPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha de rede");
  });
});
