import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Field } from "@astryxdesign/core/Field";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";

import {
  createInsurance,
  getInsurance,
  updateInsurance,
  type InsuranceInput,
  type InsuranceType,
} from "../api/customers";
import { CustomersPage } from "../components/CustomersPage";
import { errorMessage, fieldMessage } from "../format";
import { Feedback } from "../../../shared/ui/Page";

type InsuranceForm = {
  name: string;
  insurance_type: InsuranceType;
  daily_cost: string;
  deductible: string;
  coverage_limit: string;
  customer_share_percent: string;
  third_party_coverage: boolean;
  roadside_assistance: boolean;
};

const initialForm: InsuranceForm = {
  name: "",
  insurance_type: "BASIC",
  daily_cost: "",
  deductible: "",
  coverage_limit: "",
  customer_share_percent: "80",
  third_party_coverage: false,
  roadside_assistance: false,
};

function status(error: unknown, field: string) {
  const message = fieldMessage(error, field);
  return message ? ({ type: "error", message } as const) : undefined;
}

function toInput(form: InsuranceForm): InsuranceInput {
  const common = {
    name: form.name,
    insurance_type: form.insurance_type,
    daily_cost: form.daily_cost,
    deductible: form.deductible,
    coverage_limit: form.coverage_limit,
  };
  if (form.insurance_type === "BASIC") {
    return { ...common, customer_share_percent: form.customer_share_percent };
  }
  return {
    ...common,
    third_party_coverage: form.third_party_coverage,
    roadside_assistance: form.roadside_assistance,
  };
}

export function InsuranceFormPage() {
  const { insuranceId } = useParams();
  const navigate = useNavigate();
  const isEditing = insuranceId !== undefined;
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState<unknown>(null);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (insuranceId === undefined) {
      return;
    }
    let active = true;
    getInsurance(Number(insuranceId))
      .then((insurance) => {
        if (active) {
          setForm({
            name: insurance.name,
            insurance_type: insurance.insurance_type,
            daily_cost: insurance.daily_cost,
            deductible: insurance.deductible,
            coverage_limit: insurance.coverage_limit,
            customer_share_percent: insurance.customer_share_percent ?? "80",
            third_party_coverage: insurance.third_party_coverage ?? false,
            roadside_assistance: insurance.roadside_assistance ?? false,
          });
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setLoadError(errorMessage(requestError, "Não foi possível carregar o seguro."));
        }
      });
    return () => {
      active = false;
    };
  }, [insuranceId]);

  function updateField<K extends keyof InsuranceForm>(field: K, value: InsuranceForm[K]) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      if (insuranceId === undefined) {
        await createInsurance(toInput(form));
      } else {
        await updateInsurance(Number(insuranceId), toInput(form));
      }
      navigate("/customers/insurances");
    } catch (requestError) {
      setError(requestError);
    } finally {
      setIsSubmitting(false);
    }
  }

  const hasFieldErrors = [
    "name",
    "daily_cost",
    "deductible",
    "coverage_limit",
    "customer_share_percent",
  ].some((field) => fieldMessage(error, field));

  return (
    <CustomersPage
      description="O tipo define quanto do prejuízo de uma avaria fica com o cliente."
      title={isEditing ? "Editar seguro" : "Novo seguro"}
    >
      {loadError && (
        <Feedback role="alert" tone="error">
          {loadError}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <VStack gap={4}>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            <Field inputID="insurance-name" label="Nome" status={status(error, "name")}>
              <input
                className="native-control"
                id="insurance-name"
                required
                value={form.name}
                onChange={(event) => updateField("name", event.target.value)}
              />
            </Field>
            <Field inputID="insurance-type" label="Tipo">
              <select
                className="native-control"
                disabled={isEditing}
                id="insurance-type"
                value={form.insurance_type}
                onChange={(event) =>
                  updateField("insurance_type", event.target.value as InsuranceType)
                }
              >
                <option value="BASIC">Básico</option>
                <option value="FULL">Completo</option>
              </select>
            </Field>
            <Field
              inputID="insurance-daily-cost"
              label="Custo por dia (R$)"
              status={status(error, "daily_cost")}
            >
              <input
                className="native-control"
                id="insurance-daily-cost"
                min="0"
                required
                step="0.01"
                type="number"
                value={form.daily_cost}
                onChange={(event) => updateField("daily_cost", event.target.value)}
              />
            </Field>
            <Field
              inputID="insurance-deductible"
              label="Franquia (R$)"
              status={status(error, "deductible")}
            >
              <input
                className="native-control"
                id="insurance-deductible"
                min="0"
                required
                step="0.01"
                type="number"
                value={form.deductible}
                onChange={(event) => updateField("deductible", event.target.value)}
              />
            </Field>
            <Field
              inputID="insurance-coverage"
              label="Cobertura máxima (R$)"
              status={status(error, "coverage_limit")}
            >
              <input
                className="native-control"
                id="insurance-coverage"
                min="0"
                required
                step="0.01"
                type="number"
                value={form.coverage_limit}
                onChange={(event) => updateField("coverage_limit", event.target.value)}
              />
            </Field>
            {form.insurance_type === "BASIC" ? (
              <Field
                description="Parte da avaria paga pelo cliente."
                inputID="insurance-share"
                label="Percentual do cliente (%)"
                status={status(error, "customer_share_percent")}
              >
                <input
                  className="native-control"
                  id="insurance-share"
                  max="100"
                  min="0"
                  required
                  step="0.01"
                  type="number"
                  value={form.customer_share_percent}
                  onChange={(event) =>
                    updateField("customer_share_percent", event.target.value)
                  }
                />
              </Field>
            ) : (
              <>
                <Field inputID="insurance-third-party" label="Cobertura de terceiros">
                  <input
                    checked={form.third_party_coverage}
                    id="insurance-third-party"
                    type="checkbox"
                    onChange={(event) =>
                      updateField("third_party_coverage", event.target.checked)
                    }
                  />
                </Field>
                <Field inputID="insurance-roadside" label="Assistência 24h">
                  <input
                    checked={form.roadside_assistance}
                    id="insurance-roadside"
                    type="checkbox"
                    onChange={(event) =>
                      updateField("roadside_assistance", event.target.checked)
                    }
                  />
                </Field>
              </>
            )}
          </Grid>
          {error !== null && !hasFieldErrors && (
            <Feedback role="alert" tone="error">
              {errorMessage(error, "Não foi possível salvar o seguro.")}
            </Feedback>
          )}
          <HStack className="form-actions">
            <Button
              isDisabled={isSubmitting}
              label={isEditing ? "Salvar alterações" : "Cadastrar seguro"}
              type="submit"
            />
          </HStack>
        </VStack>
      </form>
    </CustomersPage>
  );
}
