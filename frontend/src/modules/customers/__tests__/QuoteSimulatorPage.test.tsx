import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listCustomers, listInsurances, simulateQuote } from "../api/customers";
import { QuoteSimulatorPage } from "../pages/QuoteSimulatorPage";

vi.mock("../api/customers", () => ({
  listCustomers: vi.fn(),
  listInsurances: vi.fn(),
  simulateQuote: vi.fn(),
}));

const quote = {
  days: 7,
  daily_rate: "120.00",
  insurance_daily_cost: "25.00",
  subtotal: "1015.00",
  duration_discount_percent: "10.00",
  loyalty_discount_percent: "5.00",
  discount_percent: "15.00",
  discount_amount: "152.25",
  total: "862.75",
};

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("option", { name: "Ana Silva" });
  await user.selectOptions(screen.getByLabelText("Cliente"), "1");
  await user.type(screen.getByLabelText("Diária (R$)"), "120");
  await user.type(screen.getByLabelText("Dias de locação"), "7");
  await user.click(screen.getByRole("button", { name: "Simular orçamento" }));
}

describe("quote simulator page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCustomers).mockResolvedValue({
      count: 1,
      next: null,
      results: [
        {
          id: 1,
          full_name: "Ana Silva",
          national_id: "11111111111",
          email: "ana@example.test",
          phone: "11990000000",
          birth_date: "1990-05-10",
          status: "ACTIVE",
        },
      ],
    });
    vi.mocked(listInsurances).mockResolvedValue({
      count: 1,
      next: null,
      results: [
        {
          id: 2,
          name: "Básico",
          daily_cost: "25.00",
          deductible: "3000.00",
          coverage_limit: "5000.00",
          insurance_type: "BASIC",
        },
      ],
    });
  });

  it("loads customers and insurances into the selects", async () => {
    render(<QuoteSimulatorPage />);

    expect(
      await screen.findByRole("option", { name: "Ana Silva" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("option", { name: /Básico/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Sem seguro" }),
    ).toBeInTheDocument();
  });

  it("shows the discounts and the total", async () => {
    const user = userEvent.setup();
    vi.mocked(simulateQuote).mockResolvedValue(quote);

    render(<QuoteSimulatorPage />);
    await fillAndSubmit(user);

    await waitFor(() =>
      expect(simulateQuote).toHaveBeenCalledWith({
        customer_id: 1,
        daily_rate: "120",
        days: 7,
        insurance_id: null,
      }),
    );
    expect(await screen.findByText("R$ 862,75")).toBeInTheDocument();
    expect(screen.getByText("R$ 1.015,00")).toBeInTheDocument();
    expect(
      screen.getByText("Desconto (10% por duração + 5% de fidelidade)"),
    ).toBeInTheDocument();
  });

  it("hides the discount line when there is no discount", async () => {
    const user = userEvent.setup();
    vi.mocked(simulateQuote).mockResolvedValue({
      ...quote,
      days: 3,
      subtotal: "435.00",
      duration_discount_percent: "0.00",
      loyalty_discount_percent: "0.00",
      discount_percent: "0.00",
      discount_amount: "0.00",
      total: "435.00",
    });

    render(<QuoteSimulatorPage />);
    await fillAndSubmit(user);

    expect(
      await screen.findByLabelText("Resumo do orçamento"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^Desconto \(/)).not.toBeInTheDocument();
  });

  it("shows the API error message", async () => {
    const user = userEvent.setup();
    vi.mocked(simulateQuote).mockRejectedValue(
      new Error("Cliente não encontrado."),
    );

    render(<QuoteSimulatorPage />);
    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Cliente não encontrado.",
    );
  });
});
