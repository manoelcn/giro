import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { Switch } from "@astryxdesign/core/Switch";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";

import {
  createInsurance,
  getInsurance,
  updateInsurance,
  type InsuranceInput,
  type InsuranceType,
} from "../api/customers";
import { errorMessage, fieldMessage } from "../format";
import { toNumberValue } from "../../../shared/form/numbers";
import { Feedback, Page } from "../../../shared/ui/Page";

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
      navigate("/customers/insurances", {
        state: { message: isEditing ? "Seguro atualizado com sucesso." : "Seguro cadastrado com sucesso." },
      });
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
    <Page
      description="O tipo define quanto do prejuízo de uma avaria fica com o cliente."
      eyebrow="Clientes"
      title={isEditing ? "Editar seguro" : "Novo seguro"}
    >
      {loadError && (
        <Feedback role="alert" tone="error">
          {loadError}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <FormLayout>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            <TextInput
              isRequired
              label="Nome"
              onChange={(value) => updateField("name", value)}
              status={status(error, "name")}
              value={form.name}
            />
            <Selector
              isDisabled={isEditing}
              isRequired
              label="Tipo"
              onChange={(value) => {
                if (value === "BASIC" || value === "FULL") {
                  updateField("insurance_type", value);
                }
              }}
              options={[
                { value: "BASIC", label: "Básico" },
                { value: "FULL", label: "Completo" },
              ]}
              value={form.insurance_type}
            />
            <TextInput
              inputMode="decimal"
              isRequired
              label="Custo por dia (R$)"
              onChange={(value) => updateField("daily_cost", value)}
              status={status(error, "daily_cost")}
              value={form.daily_cost}
            />
            <TextInput
              inputMode="decimal"
              isRequired
              label="Franquia (R$)"
              onChange={(value) => updateField("deductible", value)}
              status={status(error, "deductible")}
              value={form.deductible}
            />
            <TextInput
              inputMode="decimal"
              isRequired
              label="Cobertura máxima (R$)"
              onChange={(value) => updateField("coverage_limit", value)}
              status={status(error, "coverage_limit")}
              value={form.coverage_limit}
            />
            {form.insurance_type === "BASIC" ? (
              <NumberInput
                description="Parte da avaria paga pelo cliente."
                isRequired
                label="Percentual do cliente (%)"
                max={100}
                min={0}
                onChange={(value) =>
                  updateField("customer_share_percent", String(value))
                }
                status={status(error, "customer_share_percent")}
                step={0.01}
                units="%"
                value={toNumberValue(form.customer_share_percent)}
              />
            ) : (
              <>
                <Switch
                  label="Cobertura de terceiros"
                  onChange={(checked) => updateField("third_party_coverage", checked)}
                  value={form.third_party_coverage}
                />
                <Switch
                  label="Assistência 24h"
                  onChange={(checked) => updateField("roadside_assistance", checked)}
                  value={form.roadside_assistance}
                />
              </>
            )}
          </Grid>
          {error !== null && !hasFieldErrors && (
            <Feedback role="alert" tone="error">
              {errorMessage(error, "Não foi possível salvar o seguro.")}
            </Feedback>
          )}
          <HStack className="form-actions" gap={3}>
            <Button
              label="Voltar"
              onClick={() => navigate("/customers/insurances")}
              type="button"
              variant="secondary"
            />
            <Button
              isDisabled={isSubmitting}
              label={isEditing ? "Salvar alterações" : "Cadastrar seguro"}
              type="submit"
            />
          </HStack>
        </FormLayout>
      </form>
    </Page>
  );
}
