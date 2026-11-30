import { useEffect, useState, type ComponentProps, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { EntitySelect } from "../../../shared/ui/EntitySelect";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { VStack } from "@astryxdesign/core/VStack";

import {
  createCustomer,
  getCustomer,
  updateCustomer,
  type CustomerInput,
  type LicenseCategory,
} from "../api/customers";
import { errorMessage, fieldMessage, formatCpf } from "../format";
import { Feedback, Page } from "../../../shared/ui/Page";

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

type DateFieldValue = NonNullable<ComponentProps<typeof DateInput>["value"]>;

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
      navigate("/customers", {
        state: { message: isEditing ? "Cliente atualizado com sucesso." : "Cliente cadastrado com sucesso." },
      });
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
    <Page
      description="Dados pessoais e CNH. A categoria define quais veículos o cliente pode alugar."
      eyebrow="Clientes"
      title={isEditing ? "Editar cliente" : "Novo cliente"}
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
              label="Nome completo"
              onChange={(value) => updateField("full_name", value)}
              status={status(error, "full_name")}
              value={form.full_name}
            />
            <TextInput
              inputMode="numeric"
              isRequired
              label="CPF"
              onChange={(value) => updateField("national_id", value)}
              status={status(error, "national_id")}
              value={form.national_id}
            />
            <TextInput
              isRequired
              label="E-mail"
              onChange={(value) => updateField("email", value)}
              status={status(error, "email")}
              type="email"
              value={form.email}
            />
            <TextInput
              isRequired
              label="Telefone"
              onChange={(value) => updateField("phone", value)}
              status={status(error, "phone")}
              type="tel"
              value={form.phone}
            />
            <DateInput
              isRequired
              label="Data de nascimento"
              onChange={(value) => updateField("birth_date", value ?? "")}
              presentation="native"
              status={status(error, "birth_date")}
              value={form.birth_date as DateFieldValue}
            />
          </Grid>

          <VStack as="section" aria-label="CNH do cliente" gap={3}>
              <Heading level={2}>CNH</Heading>
              {form.licenses.map((license, index) => (
                <HStack align="end" gap={3} key={index} wrap="wrap">
                  <TextInput
                    isRequired
                    label={`Número da CNH ${index + 1}`}
                    onChange={(value) => updateLicense(index, { number: value })}
                    value={license.number}
                  />
                  <EntitySelect
                    isRequired
                    label={`Categoria ${index + 1}`}
                    onChange={(value) => {
                      if (value) {
                        updateLicense(index, {
                          category: value as LicenseCategory,
                        });
                      }
                    }}
                    options={categories.map((category) => ({
                      value: category,
                      label: category,
                    }))}
                    value={license.category}
                  />
                  <DateInput
                    isRequired
                    label={`Validade ${index + 1}`}
                    onChange={(value) =>
                      updateLicense(index, { expires_on: value ?? "" })
                    }
                    presentation="native"
                    value={license.expires_on as DateFieldValue}
                  />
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

          {error !== null && !hasFieldErrors && !licensesError && (
            <Feedback role="alert" tone="error">
              {errorMessage(error, "Não foi possível salvar o cliente.")}
            </Feedback>
          )}
          <HStack className="form-actions" gap={3}>
            <Button
              label="Voltar"
              onClick={() => navigate("/customers")}
              type="button"
              variant="secondary"
            />
            <Button
              isDisabled={isSubmitting}
              label={isEditing ? "Salvar alterações" : "Cadastrar cliente"}
              type="submit"
            />
          </HStack>
        </FormLayout>
      </form>
    </Page>
  );
}
