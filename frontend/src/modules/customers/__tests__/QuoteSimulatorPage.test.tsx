import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chooseSelector, openSelector } from "../../../shared/test/astryx";
import { listCustomers, listInsurances, simulateQuote } from "../api/customers";
import { QuoteSimulatorPage } from "../pages/QuoteSimulatorPage";
import { ana, basic, renderAt } from "./fixtures";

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

function renderPage() {
  return renderAt("/customers/quote", "/customers/quote", <QuoteSimulatorPage />);
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await chooseSelector(user, "Cliente", "Ana Silva");
  await user.type(screen.getByLabelText("Diária (R$)"), "120");
  await user.type(screen.getByLabelText("Dias de locação"), "7");
  await user.click(screen.getByRole("button", { name: "Simular orçamento" }));
}

describe("quote simulator page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCustomers).mockResolvedValue({ count: 1, next: null, results: [ana] });
    vi.mocked(listInsurances).mockResolvedValue({ count: 1, next: null, results: [basic] });
  });

  it("loads customers and insurances into the selects", async () => {
    const user = userEvent.setup();
    renderPage();

    await openSelector(user, "Cliente");
    expect(await screen.findByRole("option", { name: "Ana Silva" })).toBeInTheDocument();
    await openSelector(user, "Seguro (opcional)");
    expect(await screen.findByRole("option", { name: /Básico/ })).toBeInTheDocument();
  });

  it("shows the discounts and the total", async () => {
    const user = userEvent.setup();
    vi.mocked(simulateQuote).mockResolvedValue(quote);
    renderPage();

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
    renderPage();

    await fillAndSubmit(user);

    expect(await screen.findByLabelText("Resumo do orçamento")).toBeInTheDocument();
    expect(screen.queryByText(/^Desconto \(/)).not.toBeInTheDocument();
  });

  it("shows the API error message", async () => {
    const user = userEvent.setup();
    vi.mocked(simulateQuote).mockRejectedValue(new Error("Cliente não encontrado."));
    renderPage();

    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Cliente não encontrado.");
  });
});
