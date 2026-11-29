import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { Field } from "@astryxdesign/core/Field";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Section } from "@astryxdesign/core/Section";
import { VStack } from "@astryxdesign/core/VStack";

import {
  createCustomer,
  getCustomer,
  updateCustomer,
  type CustomerInput,
  type LicenseCategory,
} from "../api/customers";
import { CustomersPage } from "../components/CustomersPage";
import { errorMessage, fieldMessage, formatCpf } from "../format";
import { Feedback } from "../../../shared/ui/Page";

type LicenseForm = { number: string; category: LicenseCategory; expires_on: string };

type CustomerForm = {
  full_name: string;
  national_id: string;
  email: string;
  phone: string;
  birth_date: string;
  licenses: LicenseForm[];
};

const categories: LicenseCategory[] = ["A", "B", "AB", "C", "D", "E"];

const emptyLicense: LicenseForm = { number: "", category: "B", expires_on: "" };

const initialForm: CustomerForm = {
  full_name: "",
  national_id: "",
  email: "",
  phone: "",
  birth_date: "",
  licenses: [{ ...emptyLicense }],
};

function status(error: unknown, field: string) {
  const message = fieldMessage(error, field);
  return message ? ({ type: "error", message } as const) : undefined;
}

export function CustomerFormPage() {
  const { customerId } = useParams();
  const navigate = useNavigate();
  const isEditing = customerId !== undefined;
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState<unknown>(null);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (customerId === undefined) {
      return;
    }
    let active = true;
    getCustomer(Number(customerId))
      .then((customer) => {
        if (active) {
          setForm({
            full_name: customer.full_name,
            national_id: formatCpf(customer.national_id),
            email: customer.email,
            phone: customer.phone,
            birth_date: customer.birth_date,
            licenses: customer.licenses.map(({ number, category, expires_on }) => ({
              number,
              category,
              expires_on,
            })),
          });
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setLoadError(errorMessage(requestError, "Não foi possível carregar o cliente."));
        }
      });
    return () => {
      active = false;
    };
  }, [customerId]);

  function updateField(field: keyof Omit<CustomerForm, "licenses">, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function updateLicense(index: number, changes: Partial<LicenseForm>) {
    setForm((current) => ({
      ...current,
      licenses: current.licenses.map((license, position) =>
        position === index ? { ...license, ...changes } : license,
      ),
    }));
  }

  function addLicense() {
    setForm((current) => ({
      ...current,
      licenses: [...current.licenses, { ...emptyLicense }],
    }));
  }

  function removeLicense(index: number) {
    setForm((current) => ({
      ...current,
      licenses: current.licenses.filter((_, position) => position !== index),
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const input: CustomerInput = { ...form };
    try {
      if (customerId === undefined) {
        await createCustomer(input);
      } else {
        await updateCustomer(Number(customerId), input);
      }
      navigate("/customers");
    } catch (requestError) {
      setError(requestError);
    } finally {
      setIsSubmitting(false);
    }
  }

  const licensesError = fieldMessage(error, "licenses");
  const hasFieldErrors = ["full_name", "national_id", "email", "phone", "birth_date"].some(
    (field) => fieldMessage(error, field),
  );

  return (
    <CustomersPage
      description="Dados pessoais e CNH. A categoria define quais veículos o cliente pode alugar."
      title={isEditing ? "Editar cliente" : "Novo cliente"}
    >
      {loadError && (
        <Feedback role="alert" tone="error">
          {loadError}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <VStack gap={4}>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            <Field
              inputID="customer-name"
              label="Nome completo"
              status={status(error, "full_name")}
            >
              <input
                className="native-control"
                id="customer-name"
                required
                value={form.full_name}
                onChange={(event) => updateField("full_name", event.target.value)}
              />
            </Field>
            <Field inputID="customer-cpf" label="CPF" status={status(error, "national_id")}>
              <input
                className="native-control"
                id="customer-cpf"
                inputMode="numeric"
                required
                value={form.national_id}
                onChange={(event) => updateField("national_id", event.target.value)}
              />
            </Field>
            <Field inputID="customer-email" label="E-mail" status={status(error, "email")}>
              <input
                className="native-control"
                id="customer-email"
                required
                type="email"
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
              />
            </Field>
            <Field inputID="customer-phone" label="Telefone" status={status(error, "phone")}>
              <input
                className="native-control"
                id="customer-phone"
                inputMode="tel"
                required
                value={form.phone}
                onChange={(event) => updateField("phone", event.target.value)}
              />
            </Field>
            <Field
              inputID="customer-birth"
              label="Data de nascimento"
              status={status(error, "birth_date")}
            >
              <input
                className="native-control"
                id="customer-birth"
                required
                type="date"
                value={form.birth_date}
                onChange={(event) => updateField("birth_date", event.target.value)}
              />
            </Field>
          </Grid>

          <Section aria-label="CNH do cliente" padding={4} variant="muted">
            <VStack gap={3}>
              <Heading level={2}>CNH</Heading>
              {form.licenses.map((license, index) => (
                <HStack align="end" gap={3} key={index} wrap="wrap">
                  <Field inputID={`license-number-${index}`} label={`Número da CNH ${index + 1}`}>
                    <input
                      className="native-control"
                      id={`license-number-${index}`}
                      required
                      value={license.number}
                      onChange={(event) => updateLicense(index, { number: event.target.value })}
                    />
                  </Field>
                  <Field inputID={`license-category-${index}`} label={`Categoria ${index + 1}`}>
                    <select
                      className="native-control"
                      id={`license-category-${index}`}
                      value={license.category}
                      onChange={(event) =>
                        updateLicense(index, {
                          category: event.target.value as LicenseCategory,
                        })
                      }
                    >
                      {categories.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field inputID={`license-expiry-${index}`} label={`Validade ${index + 1}`}>
                    <input
                      className="native-control"
                      id={`license-expiry-${index}`}
                      required
                      type="date"
                      value={license.expires_on}
                      onChange={(event) =>
                        updateLicense(index, { expires_on: event.target.value })
                      }
                    />
                  </Field>
                  <Button
                    label={`Remover CNH ${index + 1}`}
                    onClick={() => removeLicense(index)}
                    size="sm"
                  />
                </HStack>
              ))}
              {licensesError && (
                <Feedback role="alert" tone="error">
                  {licensesError}
                </Feedback>
              )}
              <HStack>
                <Button label="Adicionar CNH" onClick={addLicense} size="sm" />
              </HStack>
            </VStack>
          </Section>

          {error !== null && !hasFieldErrors && !licensesError && (
            <Feedback role="alert" tone="error">
              {errorMessage(error, "Não foi possível salvar o cliente.")}
            </Feedback>
          )}
          <HStack className="form-actions">
            <Button
              isDisabled={isSubmitting}
              label={isEditing ? "Salvar alterações" : "Cadastrar cliente"}
              type="submit"
            />
          </HStack>
        </VStack>
      </form>
    </CustomersPage>
  );
}
