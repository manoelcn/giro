import { useEffect, useState } from 'react'
import { Badge } from '@astryxdesign/core/Badge'
import { Button } from '@astryxdesign/core/Button'
import { Field } from '@astryxdesign/core/Field'
import { HStack } from '@astryxdesign/core/HStack'
import { Table, type TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'

import { Feedback, Page } from '../../../shared/ui/Page'
import { describeError, formatDateTime, formatMoney } from '../../../shared/format'
import {
  PAYMENT_METHODS,
  listFines,
  payFine,
  type Debt,
  type DebtStatus,
  type PaymentMethod,
} from '../api/finance'

export function FinesPage() {
  const [fines, setFines] = useState<Debt[]>([])
  const [status, setStatus] = useState<DebtStatus | ''>('PENDING')
  const [method, setMethod] = useState<PaymentMethod>('PIX')
  const [reloadCount, setReloadCount] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    listFines(status || undefined)
      .then((result) => {
        if (active) {
          setFines(result.results)
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(describeError(requestError, 'Não foi possível carregar as multas.'))
        }
      })
    return () => {
      active = false
    }
  }, [status, reloadCount])

  async function handlePay(fine: Debt) {
    setError('')
    setMessage('')
    try {
      await payFine(fine.id, method)
      setMessage(`Multa da locação ${fine.rental_id} paga.`)
      setReloadCount((count) => count + 1)
    } catch (requestError) {
      setError(describeError(requestError, 'Não foi possível pagar a multa.'))
    }
  }

  const columns: TableColumn<Debt>[] = [
    { key: 'rental_id', header: 'Locação' },
    { key: 'customer_id', header: 'Cliente' },
    { key: 'description', header: 'Motivo' },
    { key: 'amount', header: 'Valor', renderCell: (fine) => formatMoney(fine.amount) },
    { key: 'outstanding', header: 'Em aberto', renderCell: (fine) => formatMoney(fine.outstanding) },
    { key: 'created_at', header: 'Emitida em', renderCell: (fine) => formatDateTime(fine.created_at) },
    {
      key: 'status',
      header: 'Situação',
      renderCell: (fine) => (
        <Badge
          label={fine.status === 'PAID' ? 'Paga' : 'Pendente'}
          variant={fine.status === 'PAID' ? 'success' : 'warning'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Ações',
      renderCell: (fine) =>
        fine.status === 'PENDING' ? (
          <Button
            label={`Pagar multa ${fine.id}`}
            onClick={() => void handlePay(fine)}
            size="sm"
          />
        ) : null,
    },
  ]

  return (
    <Page
      description="Multas por atraso e por avaria que excedeu a caução."
      eyebrow="Financeiro"
      title="Multas"
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {message && (
        <Feedback role="status" tone="success">
          {message}
        </Feedback>
      )}
      <HStack gap={4} wrap="wrap">
        <Field inputID="fines-status" label="Situação">
          <select
            className="native-control"
            id="fines-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as DebtStatus | '')}
          >
            <option value="PENDING">Pendentes</option>
            <option value="PAID">Pagas</option>
            <option value="">Todas</option>
          </select>
        </Field>
        <Field inputID="fines-method" label="Forma de pagamento">
          <select
            className="native-control"
            id="fines-method"
            value={method}
            onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          >
            {PAYMENT_METHODS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </HStack>
      <Table
        columns={columns}
        data={fines}
        emptyState={<Text as="p">Nenhuma multa encontrada.</Text>}
        idKey="id"
      />
    </Page>
  )
}
