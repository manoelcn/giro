import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/VStack";

import {
  listCustomers,
  listInsurances,
  simulateQuote,
  type Customer,
  type Insurance,
  type Quote,
} from "../api/customers";
import { errorMessage, formatCurrency, formatPercent } from "../format";
import { toNumberValue } from "../../../shared/form/numbers";
import { Feedback, Page } from "../../../shared/ui/Page";

interface QuoteForm {
  customer_id: string;
  daily_rate: string;
  days: string;
  insurance_id: string;
}

const initialForm: QuoteForm = {
  customer_id: "",
  daily_rate: "",
  days: "",
  insurance_id: "",
};

function discountReasons(quote: Quote): string {
  const reasons: string[] = [];
  if (Number(quote.duration_discount_percent) > 0) {
    reasons.push(
      `${formatPercent(quote.duration_discount_percent)} por duração`,
    );
  }
  if (Number(quote.loyalty_discount_percent) > 0) {
    reasons.push(
      `${formatPercent(quote.loyalty_discount_percent)} de fidelidade`,
    );
  }
  return reasons.join(" + ");
}

export function QuoteSimulatorPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [insurances, setInsurances] = useState<Insurance[]>([]);
  const [form, setForm] = useState(initialForm);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([listCustomers(), listInsurances()])
      .then(([customerList, insuranceList]) => {
        if (active) {
          setCustomers(customerList.results);
          setInsurances(insuranceList.results);
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            errorMessage(requestError, "Não foi possível carregar os dados."),
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  function updateField(field: keyof QuoteForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
    setQuote(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      setQuote(
        await simulateQuote({
          customer_id: Number(form.customer_id),
          daily_rate: form.daily_rate,
          days: Number(form.days),
          insurance_id: form.insurance_id ? Number(form.insurance_id) : null,
        }),
      );
    } catch (requestError) {
      setQuote(null);
      setError(
        errorMessage(requestError, "Não foi possível simular o orçamento."),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Page
      description="Simule o valor da locação com seguro e descontos."
      eyebrow="Clientes"
      title="Simulador de orçamento"
    >
      <form onSubmit={handleSubmit}>
        <FormLayout>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            <Selector
              isRequired
              label="Cliente"
              onChange={(value) => updateField("customer_id", value ?? "")}
              options={customers.map((customer) => ({
                value: String(customer.id),
                label: customer.full_name,
              }))}
              placeholder="Selecione"
              value={form.customer_id || undefined}
            />
            <Selector
              isOptional
              label="Seguro (opcional)"
              onChange={(value) => updateField("insurance_id", value ?? "")}
              options={insurances.map((insurance) => ({
                value: String(insurance.id),
                label: `${insurance.name} (${formatCurrency(insurance.daily_cost)}/dia)`,
              }))}
              placeholder="Sem seguro"
              value={form.insurance_id || undefined}
            />
            <TextInput
              inputMode="decimal"
              isRequired
              label="Diária (R$)"
              onChange={(value) => updateField("daily_rate", value)}
              value={form.daily_rate}
            />
            <NumberInput
              isRequired
              label="Dias de locação"
              max={365}
              min={1}
              onChange={(value) => updateField("days", String(value))}
              value={toNumberValue(form.days)}
            />
          </Grid>
          {error && (
            <Feedback role="alert" tone="error">
              {error}
            </Feedback>
          )}
          <HStack className="form-actions">
            <Button
              isDisabled={isSubmitting}
              label="Simular orçamento"
              type="submit"
            />
          </HStack>
        </FormLayout>
      </form>

      {quote && (
        <Card aria-label="Resumo do orçamento" padding={4} variant="muted" width="100%">
          <VStack gap={3}>
            <Heading level={2}>Orçamento</Heading>
            <VStack as="dl" gap={2}>
              <HStack as="div" justify="between">
                <dt>Diária</dt>
                <dd>{formatCurrency(quote.daily_rate)}</dd>
              </HStack>
              <HStack as="div" justify="between">
                <dt>Seguro por dia</dt>
                <dd>{formatCurrency(quote.insurance_daily_cost)}</dd>
              </HStack>
              <HStack as="div" justify="between">
                <dt>Subtotal ({quote.days} dias)</dt>
                <dd>{formatCurrency(quote.subtotal)}</dd>
              </HStack>
              {Number(quote.discount_percent) > 0 && (
                <HStack as="div" justify="between">
                  <dt>Desconto ({discountReasons(quote)})</dt>
                  <dd>- {formatCurrency(quote.discount_amount)}</dd>
                </HStack>
              )}
              <HStack as="div" className="quote-total" justify="between">
                <dt>Total</dt>
                <dd>{formatCurrency(quote.total)}</dd>
              </HStack>
            </VStack>
          </VStack>
        </Card>
      )}
    </Page>
  );
}
