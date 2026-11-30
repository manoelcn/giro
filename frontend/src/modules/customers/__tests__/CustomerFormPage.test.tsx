import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { chooseSelector } from "../../../shared/test/astryx";
import { ApiError } from "../../../shared/api/client";
import { createCustomer, getCustomer, updateCustomer } from "../api/customers";
import { CustomerFormPage } from "../pages/CustomerFormPage";
import { anaDetail, renderAt } from "./fixtures";

vi.mock("../api/customers", () => ({
  createCustomer: vi.fn(),
  getCustomer: vi.fn(),
  updateCustomer: vi.fn(),
}));

async function fillNewCustomer(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nome completo"), "Bruno Costa");
  await user.type(screen.getByLabelText("CPF"), "222.222.222-22");
  await user.type(screen.getByLabelText("E-mail"), "bruno@example.test");
  await user.type(screen.getByLabelText("Telefone"), "11988887777");
  await user.type(screen.getByLabelText("Data de nascimento"), "1992-03-15");
  await user.type(screen.getByLabelText("Número da CNH 1"), "CNH-100");
  await chooseSelector(user, "Categoria 1", "AB");
  await user.type(screen.getByLabelText("Validade 1"), "2035-01-01");
}

describe("customer form page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a customer with the license and goes back to the list", async () => {
    const user = userEvent.setup();
    vi.mocked(createCustomer).mockResolvedValue(anaDetail);
    renderAt("/customers/new", "/customers/new", <CustomerFormPage />);

    await fillNewCustomer(user);
    await user.click(screen.getByRole("button", { name: "Cadastrar cliente" }));

    await waitFor(() =>
      expect(createCustomer).toHaveBeenCalledWith({
        full_name: "Bruno Costa",
        national_id: "222.222.222-22",
        email: "bruno@example.test",
        phone: "11988887777",
        birth_date: "1992-03-15",
        licenses: [{ number: "CNH-100", category: "AB", expires_on: "2035-01-01" }],
      }),
    );
    expect(await screen.findByText("Destino da navegação")).toBeInTheDocument();
  });

  it("shows the validation message below the field", async () => {
    const user = userEvent.setup();
    vi.mocked(createCustomer).mockRejectedValue(
      new ApiError({
        code: "VALIDATION_ERROR",
        detail: "Dados inválidos.",
        fields: { national_id: ["Já existe um cliente com este CPF."] },
      }),
    );
    renderAt("/customers/new", "/customers/new", <CustomerFormPage />);

    await fillNewCustomer(user);
    await user.click(screen.getByRole("button", { name: "Cadastrar cliente" }));

    expect(await screen.findByText(/Já existe um cliente com este CPF/)).toBeInTheDocument();
    expect(screen.queryByText("Destino da navegação")).not.toBeInTheDocument();
  });

  it("shows a business-rule error as an alert", async () => {
    const user = userEvent.setup();
    vi.mocked(createCustomer).mockRejectedValue(
      new ApiError({
        code: "UNDERAGE_CUSTOMER",
        detail: "O cliente precisa ter pelo menos 18 anos.",
      }),
    );
    renderAt("/customers/new", "/customers/new", <CustomerFormPage />);

    await fillNewCustomer(user);
    await user.click(screen.getByRole("button", { name: "Cadastrar cliente" }));

    // O Astryx mantém uma região ao vivo (role=alert) no body; por isso busca-se pelo texto.
    expect(await screen.findByText(/pelo menos 18 anos/)).toHaveAttribute("role", "alert");
  });

  it("adds and removes licenses", async () => {
    const user = userEvent.setup();
    renderAt("/customers/new", "/customers/new", <CustomerFormPage />);

    await user.click(screen.getByRole("button", { name: "Adicionar CNH" }));
    expect(screen.getByLabelText("Número da CNH 2")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remover CNH 2" }));
    expect(screen.queryByLabelText("Número da CNH 2")).not.toBeInTheDocument();
  });

  it("loads the customer for editing and saves the changes", async () => {
    const user = userEvent.setup();
    vi.mocked(getCustomer).mockResolvedValue(anaDetail);
    vi.mocked(updateCustomer).mockResolvedValue(anaDetail);
    renderAt("/customers/1/edit", "/customers/:customerId/edit", <CustomerFormPage />);

    const name = await screen.findByDisplayValue("Ana Silva");
    expect(screen.getByLabelText("CPF")).toHaveValue("111.111.111-11");
    expect(screen.getByDisplayValue("CNH-1")).toBeInTheDocument();

    await user.clear(name);
    await user.type(name, "Ana S. Silva");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    await waitFor(() =>
      expect(updateCustomer).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ full_name: "Ana S. Silva" }),
      ),
    );
  });
});
