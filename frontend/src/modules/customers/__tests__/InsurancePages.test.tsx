import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chooseSelector } from "../../../shared/test/astryx";
import {
  createInsurance,
  deleteInsurance,
  getInsurance,
  listInsurances,
  updateInsurance,
} from "../api/customers";
import { InsuranceFormPage } from "../pages/InsuranceFormPage";
import { InsuranceListPage } from "../pages/InsuranceListPage";
import { basic, full, renderAt } from "./fixtures";

vi.mock("../api/customers", () => ({
  createInsurance: vi.fn(),
  deleteInsurance: vi.fn(),
  getInsurance: vi.fn(),
  listInsurances: vi.fn(),
  updateInsurance: vi.fn(),
}));

describe("insurance list page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listInsurances).mockResolvedValue({
      count: 2,
      next: null,
      results: [basic, full],
    });
  });

  it("explains the damage rule of each type", async () => {
    renderAt("/customers/insurances", "/customers/insurances", <InsuranceListPage />);

    expect(await screen.findByText("Cliente paga 80% da avaria")).toBeInTheDocument();
    expect(
      screen.getByText("Cliente paga até a franquia · terceiros + assistência 24h"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Básico")).toHaveLength(2); // nome e tipo
  });

  it("deletes an insurance after confirming", async () => {
    const user = userEvent.setup();
    vi.mocked(deleteInsurance).mockResolvedValue(undefined);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderAt("/customers/insurances", "/customers/insurances", <InsuranceListPage />);
    await screen.findByText("Cliente paga 80% da avaria");

    await user.click(screen.getAllByRole("button", { name: "Excluir" })[0]);

    await waitFor(() => expect(deleteInsurance).toHaveBeenCalledWith(2));
    expect(await screen.findByText("Seguro excluído.")).toBeInTheDocument();
  });

  it("shows why an insurance could not be deleted", async () => {
    const user = userEvent.setup();
    vi.mocked(deleteInsurance).mockRejectedValue(
      new Error("O seguro já foi usado em reservas e não pode ser excluído."),
    );
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderAt("/customers/insurances", "/customers/insurances", <InsuranceListPage />);
    await screen.findByText("Cliente paga 80% da avaria");

    await user.click(screen.getAllByRole("button", { name: "Excluir" })[0]);

    expect(await screen.findByRole("alert")).toHaveTextContent("usado em reservas");
  });
});

describe("insurance form page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a basic insurance with the customer share", async () => {
    const user = userEvent.setup();
    vi.mocked(createInsurance).mockResolvedValue(basic);
    renderAt("/customers/insurances/new", "/customers/insurances/new", <InsuranceFormPage />);

    await user.type(screen.getByLabelText("Nome"), "Básico Plus");
    await user.type(screen.getByLabelText("Custo por dia (R$)"), "30");
    await user.type(screen.getByLabelText("Franquia (R$)"), "2500");
    await user.type(screen.getByLabelText("Cobertura máxima (R$)"), "6000");
    await user.clear(screen.getByLabelText("Percentual do cliente (%)"));
    await user.type(screen.getByLabelText("Percentual do cliente (%)"), "70");
    await user.click(screen.getByRole("button", { name: "Cadastrar seguro" }));

    await waitFor(() =>
      expect(createInsurance).toHaveBeenCalledWith({
        name: "Básico Plus",
        insurance_type: "BASIC",
        daily_cost: "30",
        deductible: "2500",
        coverage_limit: "6000",
        customer_share_percent: "70",
      }),
    );
  });

  it("switching to full shows the full-only fields and sends them", async () => {
    const user = userEvent.setup();
    vi.mocked(createInsurance).mockResolvedValue(full);
    renderAt("/customers/insurances/new", "/customers/insurances/new", <InsuranceFormPage />);

    await chooseSelector(user, "Tipo", "Completo");
    expect(screen.queryByLabelText("Percentual do cliente (%)")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Nome"), "Completo Plus");
    await user.type(screen.getByLabelText("Custo por dia (R$)"), "55");
    await user.type(screen.getByLabelText("Franquia (R$)"), "800");
    await user.type(screen.getByLabelText("Cobertura máxima (R$)"), "60000");
    await user.click(screen.getByLabelText("Assistência 24h"));
    await user.click(screen.getByRole("button", { name: "Cadastrar seguro" }));

    await waitFor(() =>
      expect(createInsurance).toHaveBeenCalledWith(
        expect.objectContaining({
          insurance_type: "FULL",
          third_party_coverage: false,
          roadside_assistance: true,
        }),
      ),
    );
  });

  it("edits an existing insurance with the type locked", async () => {
    const user = userEvent.setup();
    vi.mocked(getInsurance).mockResolvedValue(basic);
    vi.mocked(updateInsurance).mockResolvedValue(basic);
    renderAt(
      "/customers/insurances/2/edit",
      "/customers/insurances/:insuranceId/edit",
      <InsuranceFormPage />,
    );

    expect(await screen.findByDisplayValue("Básico")).toBeInTheDocument();
    expect(screen.getByLabelText("Tipo")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(updateInsurance).toHaveBeenCalledWith(
        2,
        expect.objectContaining({ name: "Básico", insurance_type: "BASIC" }),
      ),
    );
  });
});
