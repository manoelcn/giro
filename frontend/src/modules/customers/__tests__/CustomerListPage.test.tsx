import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  blockCustomer,
  deleteCustomer,
  listCustomers,
  unblockCustomer,
} from "../api/customers";
import { CustomerListPage } from "../pages/CustomerListPage";
import { ana, renderAt } from "./fixtures";

vi.mock("../api/customers", () => ({
  listCustomers: vi.fn(),
  blockCustomer: vi.fn(),
  unblockCustomer: vi.fn(),
  deleteCustomer: vi.fn(),
}));

function renderPage() {
  return renderAt("/customers", "/customers", <CustomerListPage />);
}

describe("customer list page", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(listCustomers).mockResolvedValue({ count: 1, next: null, results: [ana] });
  });

  it("shows the customers with formatted CPF and status", async () => {
    renderPage();

    expect(await screen.findByText("Ana Silva")).toBeInTheDocument();
    expect(screen.getByText("111.111.111-11")).toBeInTheDocument();
    expect(screen.getByText("Ativo")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute(
      "href",
      "/customers/1/edit",
    );
    expect(screen.getByRole("link", { name: "Histórico" })).toHaveAttribute(
      "href",
      "/customers/1/history",
    );
  });

  it("shows the API error message", async () => {
    vi.mocked(listCustomers).mockRejectedValue(new Error("Falha de rede"));

    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha de rede");
  });

  it("searches by the typed term", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByText("Ana Silva");

    await user.type(screen.getByLabelText("Buscar cliente"), "ana");
    await user.click(screen.getByRole("button", { name: "Buscar" }));

    await waitFor(() => expect(listCustomers).toHaveBeenLastCalledWith("ana"));
  });

  it("blocks an active customer and reloads the list", async () => {
    const user = userEvent.setup();
    vi.mocked(blockCustomer).mockResolvedValue({ ...ana, status: "BLOCKED", licenses: [] });
    renderPage();
    await screen.findByText("Ana Silva");

    await user.click(screen.getByRole("button", { name: "Bloquear" }));

    await waitFor(() => expect(blockCustomer).toHaveBeenCalledWith(1));
    expect(await screen.findByText("Cliente bloqueado.")).toBeInTheDocument();
    expect(listCustomers).toHaveBeenCalledTimes(2);
  });

  it("unblocks a blocked customer", async () => {
    const user = userEvent.setup();
    vi.mocked(listCustomers).mockResolvedValue({
      count: 1,
      next: null,
      results: [{ ...ana, status: "BLOCKED" }],
    });
    vi.mocked(unblockCustomer).mockResolvedValue({ ...ana, licenses: [] });
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Desbloquear" }));

    await waitFor(() => expect(unblockCustomer).toHaveBeenCalledWith(1));
  });

  it("deletes only after the confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(deleteCustomer).mockResolvedValue(undefined);
    const confirm = vi.spyOn(window, "confirm");
    renderPage();
    await screen.findByText("Ana Silva");

    confirm.mockReturnValueOnce(false);
    await user.click(screen.getByRole("button", { name: "Excluir" }));
    expect(deleteCustomer).not.toHaveBeenCalled();

    confirm.mockReturnValueOnce(true);
    await user.click(screen.getByRole("button", { name: "Excluir" }));
    await waitFor(() => expect(deleteCustomer).toHaveBeenCalledWith(1));
    expect(await screen.findByText("Cliente excluído.")).toBeInTheDocument();
  });

  it("shows why a customer could not be deleted", async () => {
    const user = userEvent.setup();
    vi.mocked(deleteCustomer).mockRejectedValue(
      new Error("O cliente possui locações e não pode ser excluído; bloqueie o cadastro."),
    );
    vi.spyOn(window, "confirm").mockReturnValue(true);
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Excluir" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("possui locações");
  });
});
