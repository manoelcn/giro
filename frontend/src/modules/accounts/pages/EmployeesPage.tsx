import { useEffect, useState, type FormEvent } from 'react'
import { Badge } from '@astryxdesign/core/Badge'
import { Button } from '@astryxdesign/core/Button'
import { Field } from '@astryxdesign/core/Field'
import { Grid } from '@astryxdesign/core/Grid'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { Section } from '@astryxdesign/core/Section'
import { Table, type TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import type { Role } from '../../../shared/auth/api'
import { useAuth } from '../../../shared/auth/AuthContext'
import { describeError } from '../../../shared/format'
import { Feedback, Page } from '../../../shared/ui/Page'
import {
  createEmployee,
  deactivateEmployee,
  listEmployees,
  type Employee,
  type EmployeeInput,
} from '../api/employees'

const EMPTY_FORM: EmployeeInput = {
  full_name: '',
  email: '',
  role: 'ATTENDANT',
  branch_id: 1,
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

export function EmployeesPage() {
  const { employee: currentEmployee } = useAuth()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [form, setForm] = useState<EmployeeInput>(EMPTY_FORM)
  const [reloadCount, setReloadCount] = useState(0)
  const [error, setError] = useState<unknown>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    listEmployees()
      .then((result) => {
        if (active) {
          setEmployees(result.results)
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError)
        }
      })
    return () => {
      active = false
    }
  }, [reloadCount])

  function update<K extends keyof EmployeeInput>(key: K, value: EmployeeInput[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage('')
    try {
      await createEmployee(form)
      setMessage(`Funcionário ${form.full_name} cadastrado.`)
      setForm(EMPTY_FORM)
      setReloadCount((count) => count + 1)
    } catch (requestError) {
      setError(requestError)
    }
  }

  async function handleDeactivate(employee: Employee) {
    setError(null)
    setMessage('')
    try {
      await deactivateEmployee(employee.id)
      setMessage(`${employee.full_name} desativado.`)
      setReloadCount((count) => count + 1)
    } catch (requestError) {
      setError(requestError)
    }
  }

  const columns: TableColumn<Employee>[] = [
    { key: 'full_name', header: 'Nome' },
    { key: 'email', header: 'E-mail' },
    { key: 'role_label', header: 'Perfil' },
    { key: 'branch_id', header: 'Filial' },
    {
      key: 'is_active',
      header: 'Situação',
      renderCell: (employee) => (
        <Badge
          label={employee.is_active ? 'Ativo' : 'Inativo'}
          variant={employee.is_active ? 'success' : 'warning'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      renderCell: (employee) =>
        employee.is_active && employee.id !== currentEmployee?.employee_id ? (
          <Button
            label={`Desativar ${employee.full_name}`}
            onClick={() => void handleDeactivate(employee)}
            size="sm"
          />
        ) : null,
    },
  ]

  return (
    <Page
      description="Cadastre gerentes e atendentes e defina a filial de cada um."
      eyebrow="Administração"
      title="Funcionários"
    >
      {error !== null && (
        <Feedback role="alert" tone="error">
          {describeError(error, 'Não foi possível concluir a operação.')}
        </Feedback>
      )}
      {message && (
        <Feedback role="status" tone="success">
          {message}
        </Feedback>
      )}
      <Table
        columns={columns}
        data={employees}
        emptyState={<Text as="p">Nenhum funcionário cadastrado.</Text>}
        idKey="id"
      />
      <Section aria-label="Novo funcionário" padding={4} variant="muted">
        <Heading level={2}>Novo funcionário</Heading>
        <form onSubmit={handleSubmit}>
          <VStack gap={4}>
            <Grid columns={{ minWidth: 220, max: 2 }} gap={4}>
              <Field inputID="employee-name" label="Nome completo">
                <input
                  className="native-control"
                  id="employee-name"
                  required
                  value={form.full_name}
                  onChange={(event) => update('full_name', event.target.value)}
                />
              </Field>
              <Field
                inputID="employee-email"
                label="E-mail"
                status={status(error, 'email')}
              >
                <input
                  className="native-control"
                  id="employee-email"
                  required
                  type="email"
                  value={form.email}
                  onChange={(event) => update('email', event.target.value)}
                />
              </Field>
              <Field inputID="employee-role" label="Perfil">
                <select
                  className="native-control"
                  id="employee-role"
                  value={form.role}
                  onChange={(event) => update('role', event.target.value as Role)}
                >
                  <option value="ATTENDANT">Atendente</option>
                  <option value="MANAGER">Gerente</option>
                </select>
              </Field>
              <Field inputID="employee-branch" label="Filial (código)">
                <input
                  className="native-control"
                  id="employee-branch"
                  min={1}
                  required
                  type="number"
                  value={form.branch_id}
                  onChange={(event) => update('branch_id', Number(event.target.value))}
                />
              </Field>
              <Field inputID="employee-username" label="Usuário de login">
                <input
                  autoComplete="off"
                  className="native-control"
                  id="employee-username"
                  required
                  value={form.username}
                  onChange={(event) => update('username', event.target.value)}
                />
              </Field>
              <Field
                inputID="employee-password"
                label="Senha inicial"
                status={status(error, 'password')}
              >
                <input
                  autoComplete="new-password"
                  className="native-control"
                  id="employee-password"
                  required
                  type="password"
                  value={form.password}
                  onChange={(event) => update('password', event.target.value)}
                />
              </Field>
            </Grid>
            <HStack className="form-actions" gap={3}>
              <Button label="Cadastrar funcionário" type="submit" />
            </HStack>
          </VStack>
        </form>
      </Section>
    </Page>
  )
}
