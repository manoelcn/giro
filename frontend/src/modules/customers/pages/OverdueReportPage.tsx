import { useEffect, useState } from "react";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";

import { getOverdueReport, type OverdueRow } from "../api/customers";
import { CustomersPage } from "../components/CustomersPage";
import { errorMessage, formatCurrency, formatDateTime } from "../format";
import { Feedback } from "../../../shared/ui/Page";

const columns: TableColumn<OverdueRow>[] = [
  { key: "customer_name", header: "Cliente" },
  {
    key: "contact",
    header: "Contato",
    renderCell: (row) => `${row.customer_phone} · ${row.customer_email}`,
  },
  { key: "vehicle_label", header: "Veículo" },
  {
    key: "expected_return_at",
    header: "Devolução prevista",
    renderCell: (row) => formatDateTime(row.expected_return_at),
  },
  { key: "overdue_days", header: "Dias em atraso" },
  {
    key: "late_charge_amount",
    header: "Multa de atraso",
    renderCell: (row) => formatCurrency(row.late_charge_amount),
  },
];

export function OverdueReportPage() {
  const [rows, setRows] = useState<OverdueRow[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getOverdueReport()
      .then((report) => {
        if (active) {
          setRows(report.results);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(errorMessage(requestError, "Não foi possível carregar o relatório."));
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <CustomersPage
      description="Locações passadas da data prevista de devolução, da mais antiga para a mais recente."
      title="Locações atrasadas"
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {rows && (
        <Table
          columns={columns}
          data={rows}
          emptyState={<Text as="p">Nenhuma locação atrasada.</Text>}
          hasHover
          idKey="rental_id"
        />
      )}
    </CustomersPage>
  );
}
