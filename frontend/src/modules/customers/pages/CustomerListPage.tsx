import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Field } from "@astryxdesign/core/Field";
import { HStack } from "@astryxdesign/core/HStack";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import {
  blockCustomer,
  deleteCustomer,
  listCustomers,
  unblockCustomer,
  type Customer,
} from "../api/customers";
import { CustomersPage } from "../components/CustomersPage";
import { errorMessage, formatCpf } from "../format";
import { Feedback } from "../../../shared/ui/Page";

export function CustomerListPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    listCustomers(term)
      .then((result) => {
        if (active) {
          setCustomers(result.results);
          setError("");
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(errorMessage(requestError, "Não foi possível carregar os clientes."));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [term, reloadCount]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setTerm(search);
    setReloadCount((count) => count + 1);
  }

  async function runAction(action: () => Promise<unknown>, success: string) {
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      setReloadCount((count) => count + 1);
    } catch (requestError) {
      setError(errorMessage(requestError, "Não foi possível concluir a ação."));
    }
  }

  function handleDelete(customer: Customer) {
    if (window.confirm(`Excluir o cliente ${customer.full_name}?`)) {
      void runAction(() => deleteCustomer(customer.id), "Cliente excluído.");
    }
  }

  const columns: TableColumn<Customer>[] = [
    { key: "full_name", header: "Nome" },
    {
      key: "national_id",
      header: "CPF",
      renderCell: (customer) => formatCpf(customer.national_id),
    },
    { key: "email", header: "E-mail" },
    { key: "phone", header: "Telefone" },
    { key: "completed_rentals", header: "Locações concluídas" },
    {
      key: "status",
      header: "Situação",
      renderCell: (customer) => (
        <Badge
          label={customer.status === "ACTIVE" ? "Ativo" : "Bloqueado"}
          variant={customer.status === "ACTIVE" ? "success" : "warning"}
        />
      ),
    },
    {
      key: "actions",
      header: "Ações",
      renderCell: (customer) => (
        <HStack gap={3} wrap="wrap">
          <Link className="fleet-action-link" to={`/customers/${customer.id}/edit`}>
            Editar
          </Link>
          <Link className="fleet-action-link" to={`/customers/${customer.id}/history`}>
            Histórico
          </Link>
          <Button
            label={customer.status === "ACTIVE" ? "Bloquear" : "Desbloquear"}
            onClick={() =>
              void runAction(
                () =>
                  customer.status === "ACTIVE"
                    ? blockCustomer(customer.id)
                    : unblockCustomer(customer.id),
                customer.status === "ACTIVE"
                  ? "Cliente bloqueado."
                  : "Cliente desbloqueado.",
              )
            }
            size="sm"
          />
          <Button
            label="Excluir"
            onClick={() => handleDelete(customer)}
            size="sm"
            variant="destructive"
          />
        </HStack>
      ),
    },
  ];

  return (
    <CustomersPage
      description="Cadastro de clientes, histórico de locações e bloqueios."
      title="Clientes"
    >
      <form onSubmit={handleSearch}>
        <HStack align="end" gap={3} wrap="wrap">
          <Field inputID="customer-search" label="Buscar cliente">
            <input
              className="native-control"
              id="customer-search"
              placeholder="Nome, CPF ou e-mail"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </Field>
          <Button label="Buscar" type="submit" />
          <Link className="fleet-action-link" to="/customers/new">
            Novo cliente
          </Link>
        </HStack>
      </form>

      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {message && (
        <Feedback role="status" tone="success">
          {message}
        </Feedback>
      )}
      {isLoading && (
        <Text as="p" role="status">
          Carregando clientes...
        </Text>
      )}
      {!isLoading && (
        <VStack gap={2}>
          <Table
            columns={columns}
            data={customers}
            emptyState={<Text as="p">Nenhum cliente encontrado.</Text>}
            hasHover
            idKey="id"
          />
        </VStack>
      )}
    </CustomersPage>
  );
}
