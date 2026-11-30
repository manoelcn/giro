import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";

import { deleteInsurance, listInsurances, type Insurance } from "../api/customers";
import { CustomersPage } from "../components/CustomersPage";
import { errorMessage, formatCurrency, formatPercent } from "../format";
import { Feedback } from "../../../shared/ui/Page";

function details(insurance: Insurance): string {
  if (insurance.insurance_type === "BASIC") {
    return `Cliente paga ${formatPercent(insurance.customer_share_percent ?? "0")} da avaria`;
  }
  const parts = [
    insurance.third_party_coverage ? "terceiros" : null,
    insurance.roadside_assistance ? "assistência 24h" : null,
  ].filter(Boolean);
  return `Cliente paga até a franquia${parts.length ? ` · ${parts.join(" + ")}` : ""}`;
}

export function InsuranceListPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [insurances, setInsurances] = useState<Insurance[]>([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState((location.state as { message?: string } | null)?.message ?? "");
  const [isLoading, setIsLoading] = useState(true);

  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let active = true;
    listInsurances()
      .then((result) => {
        if (active) {
          setInsurances(result.results);
          setError("");
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(errorMessage(requestError, "Não foi possível carregar os seguros."));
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
  }, [reloadCount]);

  async function handleDelete(insurance: Insurance) {
    if (!window.confirm(`Excluir o seguro ${insurance.name}?`)) {
      return;
    }
    setError("");
    setMessage("");
    try {
      await deleteInsurance(insurance.id);
      setMessage("Seguro excluído.");
      setReloadCount((count) => count + 1);
    } catch (requestError) {
      setError(errorMessage(requestError, "Não foi possível excluir o seguro."));
    }
  }

  const columns: TableColumn<Insurance>[] = [
    { key: "name", header: "Nome" },
    {
      key: "insurance_type",
      header: "Tipo",
      renderCell: (insurance) => (
        <Badge
          label={insurance.insurance_type === "BASIC" ? "Básico" : "Completo"}
          variant={insurance.insurance_type === "BASIC" ? "neutral" : "info"}
        />
      ),
    },
    {
      key: "daily_cost",
      header: "Diária",
      renderCell: (insurance) => formatCurrency(insurance.daily_cost),
    },
    {
      key: "deductible",
      header: "Franquia",
      renderCell: (insurance) => formatCurrency(insurance.deductible),
    },
    {
      key: "coverage_limit",
      header: "Cobertura máxima",
      renderCell: (insurance) => formatCurrency(insurance.coverage_limit),
    },
    { key: "details", header: "Regra da avaria", renderCell: details },
    {
      key: "actions",
      header: "Ações",
      renderCell: (insurance) => (
        <HStack gap={3} wrap="wrap">
          <Link
            className="fleet-action-link"
            to={`/customers/insurances/${insurance.id}/edit`}
          >
            Editar
          </Link>
          <Button
            label="Excluir"
            onClick={() => void handleDelete(insurance)}
            size="sm"
            variant="destructive"
          />
        </HStack>
      ),
    },
  ];

  return (
    <CustomersPage
      description="Seguros básico e completo, com a regra de cobrança de avarias de cada um."
      title="Seguros"
    >
      <HStack>
        <Button
          label="Cadastrar novo seguro"
          onClick={() => navigate("/customers/insurances/new")}
          type="button"
          variant="secondary"
        />
      </HStack>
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
      {isLoading ? (
        <Text as="p" role="status">
          Carregando seguros...
        </Text>
      ) : (
        <Table
          columns={columns}
          data={insurances}
          emptyState={<Text as="p">Nenhum seguro cadastrado.</Text>}
          hasHover
          idKey="id"
        />
      )}
    </CustomersPage>
  );
}
