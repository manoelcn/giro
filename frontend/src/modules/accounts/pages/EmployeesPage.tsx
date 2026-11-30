import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Badge } from '@astryxdesign/core/Badge'
import { Button } from '@astryxdesign/core/Button'
import { HStack } from '@astryxdesign/core/HStack'
import { Table, type TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'

import { useAuth } from '../../../shared/auth/AuthContext'
import { describeError } from '../../../shared/format'
import { Feedback, Page } from '../../../shared/ui/Page'
import {
  deactivateEmployee,
  listEmployees,
  type Employee,
} from '../api/employees'

export function EmployeesPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { employee: currentEmployee } = useAuth()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [reloadCount, setReloadCount] = useState(0)
  const [error, setError] = useState<unknown>(null)
  const [message, setMessage] = useState(
    (location.state as { message?: string } | null)?.message ?? '',
  )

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
      <HStack gap={2} hAlign="end">
        <Button
          label="Cadastrar funcionário"
          onClick={() => navigate('/accounts/employees/new')}
        />
      </HStack>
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
    </Page>
  )
}
