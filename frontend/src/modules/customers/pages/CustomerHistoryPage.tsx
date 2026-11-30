import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Badge } from "@astryxdesign/core/Badge";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";

import {
  getCustomerHistory,
  type CustomerHistory,
  type RentalRow,
} from "../api/customers";
import { CustomersPage } from "../components/CustomersPage";
import { errorMessage, formatCurrency, formatDateTime } from "../format";
import { Feedback } from "../../../shared/ui/Page";

const statusLabels: Record<string, string> = {
  RESERVED: "Reservada",
  PICKED_UP: "Em andamento",
  OVERDUE: "Atrasada",
  RETURNED: "Devolvida",
  COMPLETED: "Concluída",
  CANCELED: "Cancelada",
};

const columns: TableColumn<RentalRow>[] = [
  { key: "vehicle_label", header: "Veículo" },
  {
    key: "starts_at",
    header: "Retirada",
    renderCell: (rental) => formatDateTime(rental.starts_at),
  },
  {
    key: "expected_return_at",
    header: "Devolução prevista",
    renderCell: (rental) => formatDateTime(rental.expected_return_at),
  },
  {
    key: "returned_at",
    header: "Devolvido em",
    renderCell: (rental) => formatDateTime(rental.returned_at),
  },
  {
    key: "status",
    header: "Situação",
    renderCell: (rental) => (
      <Badge
        label={statusLabels[rental.status] ?? rental.status}
        variant={rental.status === "OVERDUE" ? "warning" : "neutral"}
      />
    ),
  },
  { key: "late_day_count", header: "Dias de atraso" },
  {
    key: "quoted_total",
    header: "Total cotado",
    renderCell: (rental) => formatCurrency(rental.quoted_total),
  },
];

export function CustomerHistoryPage({ customerId: ownCustomerId }: { customerId?: number }) {
  const { customerId } = useParams();
  const targetCustomerId =
    customerId ??
    (ownCustomerId === undefined ? undefined : String(ownCustomerId));
  const [history, setHistory] = useState<CustomerHistory | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (targetCustomerId === undefined) {
      return;
    }
    let active = true;
    getCustomerHistory(Number(targetCustomerId))
      .then((result) => {
        if (active) {
          setHistory(result);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(errorMessage(requestError, "Não foi possível carregar o histórico."));
        }
      });
    return () => {
      active = false;
    };
  }, [targetCustomerId]);

  return (
    <CustomersPage
      description={
        history
          ? `${history.customer.full_name} · ${history.customer.completed_rentals} locações concluídas`
          : "Locações do cliente, da mais recente para a mais antiga."
      }
      title="Histórico de locações"
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {history && (
        <Table
          columns={columns}
          data={history.results}
          emptyState={<Text as="p">Este cliente ainda não tem locações.</Text>}
          hasHover
          idKey="rental_id"
        />
      )}
    </CustomersPage>
  );
}
