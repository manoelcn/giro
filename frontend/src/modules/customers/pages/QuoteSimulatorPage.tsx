import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Field } from "@astryxdesign/core/Field";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Section } from "@astryxdesign/core/Section";
import { VStack } from "@astryxdesign/core/VStack";

import {
  listCustomers,
  listInsurances,
  simulateQuote,
  type Customer,
  type Insurance,
  type Quote,
} from "../api/customers";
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

function formatCurrency(value: string): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number(value));
}

function formatPercent(value: string): string {
  return `${Number(value)}%`;
}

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

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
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
        <VStack gap={4}>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            <Field inputID="quote-customer" label="Cliente">
              <select
                className="native-control"
                id="quote-customer"
                required
                value={form.customer_id}
                onChange={(event) =>
                  updateField("customer_id", event.target.value)
                }
              >
                <option value="">Selecione</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.full_name}
                  </option>
                ))}
              </select>
            </Field>
            <Field inputID="quote-insurance" label="Seguro (opcional)">
              <select
                className="native-control"
                id="quote-insurance"
                value={form.insurance_id}
                onChange={(event) =>
                  updateField("insurance_id", event.target.value)
                }
              >
                <option value="">Sem seguro</option>
                {insurances.map((insurance) => (
                  <option key={insurance.id} value={insurance.id}>
                    {insurance.name} ({formatCurrency(insurance.daily_cost)}
                    /dia)
                  </option>
                ))}
              </select>
            </Field>
            <Field inputID="quote-daily-rate" label="Diária (R$)">
              <input
                className="native-control"
                id="quote-daily-rate"
                min="0"
                required
                step="0.01"
                type="number"
                value={form.daily_rate}
                onChange={(event) =>
                  updateField("daily_rate", event.target.value)
                }
              />
            </Field>
            <Field inputID="quote-days" label="Dias de locação">
              <input
                className="native-control"
                id="quote-days"
                max="365"
                min="1"
                required
                type="number"
                value={form.days}
                onChange={(event) => updateField("days", event.target.value)}
              />
            </Field>
          </Grid>
          <HStack className="form-actions">
            <Button
              isDisabled={isSubmitting}
              label="Simular orçamento"
              type="submit"
            />
          </HStack>
        </VStack>
      </form>

      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}

      {quote && (
        <Section aria-label="Resumo do orçamento" padding={4} variant="muted">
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
        </Section>
      )}
    </Page>
  );
}
