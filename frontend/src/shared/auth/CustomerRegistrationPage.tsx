import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Grid } from "@astryxdesign/core/Grid";
import { Link } from "@astryxdesign/core/Link";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

import { registerCustomer } from "./api";
import { useAuth } from "./AuthContext";
import { Feedback, Page } from "../ui/Page";

type LicenseCategory = "A" | "B" | "AB" | "C" | "D" | "E";
type ISODateString =
  `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

const licenseCategories: LicenseCategory[] = ["A", "B", "AB", "C", "D", "E"];

function isLicenseCategory(value: string): value is LicenseCategory {
  return licenseCategories.some((category) => category === value);
}

const initialForm = {
  full_name: "",
  national_id: "",
  email: "",
  phone: "",
  birth_date: undefined as ISODateString | undefined,
  license_number: "",
  license_category: "B" as LicenseCategory,
  license_expires_on: undefined as ISODateString | undefined,
  password: "",
  confirm_password: "",
};

export function CustomerRegistrationPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField<K extends keyof typeof initialForm>(
    field: K,
    value: (typeof initialForm)[K],
  ) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const requiredFields = [
      form.full_name,
      form.national_id,
      form.email,
      form.phone,
      form.license_number,
      form.password,
      form.confirm_password,
    ];
    if (
      requiredFields.some((value) => !value.trim()) ||
      !form.birth_date ||
      !form.license_expires_on
    ) {
      setError("Preencha todos os campos obrigatórios.");
      return;
    }
    if (form.password !== form.confirm_password) {
      setError("As senhas não conferem.");
      return;
    }

    setIsSubmitting(true);
    try {
      await registerCustomer({
        full_name: form.full_name,
        national_id: form.national_id,
        email: form.email,
        phone: form.phone,
        birth_date: form.birth_date,
        licenses: [
          {
            number: form.license_number,
            category: form.license_category,
            expires_on: form.license_expires_on,
          },
        ],
        password: form.password,
      });
      await login(form.email, form.password);
      navigate("/my/history", { replace: true });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Não foi possível criar a conta.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Page
      description="Crie sua conta de cliente para consultar seu histórico de locações."
      eyebrow="Giro"
      title="Criar conta de cliente"
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <VStack gap={4}>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            <TextInput
              autoComplete="name"
              isRequired
              label="Nome completo"
              onChange={(value) => updateField("full_name", value)}
              value={form.full_name}
            />
            <TextInput
              autoComplete="off"
              inputMode="numeric"
              isRequired
              label="CPF"
              onChange={(value) => updateField("national_id", value)}
              value={form.national_id}
            />
            <TextInput
              autoComplete="email"
              isRequired
              label="E-mail"
              onChange={(value) => updateField("email", value)}
              type="email"
              value={form.email}
            />
            <TextInput
              autoComplete="tel"
              isRequired
              label="Telefone"
              onChange={(value) => updateField("phone", value)}
              type="tel"
              value={form.phone}
            />
            <DateInput
              isRequired
              label="Data de nascimento"
              onChange={(value) => updateField("birth_date", value)}
              presentation="native"
              value={form.birth_date}
            />
            <TextInput
              autoComplete="off"
              isRequired
              label="Número da CNH"
              onChange={(value) => updateField("license_number", value)}
              value={form.license_number}
            />
            <Selector
              isRequired
              label="Categoria da CNH"
              onChange={(value) => {
                if (value && isLicenseCategory(value)) {
                  updateField("license_category", value);
                }
              }}
              options={licenseCategories}
              value={form.license_category}
            />
            <DateInput
              isRequired
              label="Validade da CNH"
              onChange={(value) => updateField("license_expires_on", value)}
              presentation="native"
              value={form.license_expires_on}
            />
            <TextInput
              autoComplete="new-password"
              isRequired
              label="Senha"
              onChange={(value) => updateField("password", value)}
              type="password"
              value={form.password}
            />
            <TextInput
              autoComplete="new-password"
              isRequired
              label="Confirmar senha"
              onChange={(value) => updateField("confirm_password", value)}
              type="password"
              value={form.confirm_password}
            />
          </Grid>
          <Button
            isDisabled={isSubmitting}
            label="Criar conta"
            type="submit"
            variant="primary"
          />
          <Link href="/login">Já tenho uma conta</Link>
        </VStack>
      </form>
    </Page>
  );
}
