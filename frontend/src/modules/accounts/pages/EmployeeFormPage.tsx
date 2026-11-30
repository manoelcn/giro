import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@astryxdesign/core/Button'
import { FormLayout } from '@astryxdesign/core/FormLayout'
import { Selector } from '@astryxdesign/core/Selector'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Grid } from '@astryxdesign/core/Grid'
import { HStack } from '@astryxdesign/core/HStack'

import { describeError } from '../../../shared/format'
import { listBranches } from '../../fleet/api/fleet'
import { EntitySelect } from '../../../shared/ui/EntitySelect'
import { Feedback, Page } from '../../../shared/ui/Page'
import { createEmployee, type EmployeeInput } from '../api/employees'

const EMPTY_FORM: EmployeeInput = {
  full_name: '',
  email: '',
  role: 'ATTENDANT',
  branch_id: 0,
  username: '',
  password: '',
}

function fieldError(error: unknown, field: string): string | undefined {
  const fields = (error as { fields?: Record<string, unknown> } | null)?.fields
  const value = fields?.[field]
  if (Array.isArray(value)) {
    return value.join(' ')
  }
  return typeof value === 'string' ? value : undefined
}

function status(error: unknown, field: string) {
  const message = fieldError(error, field)
  return message ? ({ type: 'error', message } as const) : undefined
}

export function EmployeeFormPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState<EmployeeInput>(EMPTY_FORM)
  const [branches, setBranches] = useState<
    Awaited<ReturnType<typeof listBranches>>['results']
  >([])
  const [error, setError] = useState<unknown>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    listBranches()
      .then((result) => {
        if (active) {
          setBranches(result.results)
        }
      })
      .catch(() => {
        if (active) {
          setBranches([])
        }
      })
    return () => {
      active = false
    }
  }, [])

  const branchOptions = useMemo(
    () =>
      branches.map((branch) => ({
        value: branch.id,
        label: `${branch.name} · ${branch.city}`,
      })),
    [branches],
  )

  function update<K extends keyof EmployeeInput>(key: K, value: EmployeeInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      await createEmployee(form)
      navigate('/accounts/employees', {
        state: { message: `Funcionário ${form.full_name} cadastrado.` },
      })
    } catch (requestError) {
      setError(requestError)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Informe os dados do funcionário e as credenciais iniciais de acesso."
      eyebrow="Administração"
      title="Novo funcionário"
    >
      {error !== null && (
        <Feedback role="alert" tone="error">
          {describeError(error, 'Não foi possível concluir o cadastro.')}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <FormLayout>
          <Grid columns={{ minWidth: 220, max: 2 }} gap={4}>
            <TextInput
              isRequired
              label="Nome completo"
              onChange={(value) => update('full_name', value)}
              value={form.full_name}
            />
            <TextInput
              isRequired
              label="E-mail"
              onChange={(value) => update('email', value)}
              status={status(error, 'email')}
              type="email"
              value={form.email}
            />
            <Selector
              isRequired
              label="Perfil"
              onChange={(value) => {
                if (value === 'ATTENDANT' || value === 'MANAGER') {
                  update('role', value)
                }
              }}
              options={[
                { value: 'ATTENDANT', label: 'Atendente' },
                { value: 'MANAGER', label: 'Gerente' },
              ]}
              value={form.role}
            />
            <EntitySelect
              isRequired
              label="Filial"
              onChange={(value) => update('branch_id', Number(value))}
              options={branchOptions}
              placeholder="Selecione a filial"
              value={form.branch_id ? String(form.branch_id) : ''}
            />
            <TextInput
              autoComplete="off"
              isRequired
              label="Usuário de login"
              onChange={(value) => update('username', value)}
              value={form.username}
            />
            <TextInput
              autoComplete="new-password"
              isRequired
              label="Senha inicial"
              onChange={(value) => update('password', value)}
              status={status(error, 'password')}
              type="password"
              value={form.password}
            />
          </Grid>
          <HStack className="form-actions" gap={3}>
            <Button
              label="Voltar"
              onClick={() => navigate('/accounts/employees')}
              type="button"
              variant="secondary"
            />
            <Button
              isDisabled={isSubmitting}
              label={isSubmitting ? 'Cadastrando...' : 'Cadastrar funcionário'}
              type="submit"
            />
          </HStack>
        </FormLayout>
      </form>
    </Page>
  )
}
