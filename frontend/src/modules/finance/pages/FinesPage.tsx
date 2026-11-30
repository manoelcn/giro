import { useCallback, useEffect, useMemo, useState } from 'react'
import { Badge } from '@astryxdesign/core/Badge'
import { Button } from '@astryxdesign/core/Button'
import { Selector } from '@astryxdesign/core/Selector'
import { HStack } from '@astryxdesign/core/HStack'
import { usePowerSearchConfig } from '@astryxdesign/core/PowerSearch'
import {
  Table,
  type TableColumn,
  toSearchFilters,
  useTableFiltering,
  useTableFilterState,
} from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'

import { Feedback, Page } from '../../../shared/ui/Page'
import { describeError, formatDateTime, formatMoney } from '../../../shared/format'
import {
  PAYMENT_METHODS,
  listFines,
  payFine,
  type Debt,
  type PaymentMethod,
} from '../api/finance'

const fineSearchFields = [
  {
    key: 'status',
    type: 'enum',
    label: 'Situação',
    enumValues: [
      { value: 'PENDING', label: 'Pendente' },
      { value: 'PAID', label: 'Paga' },
    ],
  },
] as const

export function FinesPage() {
  const [fines, setFines] = useState<Debt[]>([])
  const [method, setMethod] = useState<PaymentMethod>('PIX')
  const [reloadCount, setReloadCount] = useState(0)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const { config, applyFilters } = usePowerSearchConfig(fineSearchFields)
  const { filters, onFilterChange } = useTableFilterState({ status: 'PENDING' })
  const filterPlugin = useTableFiltering<Debt>({
    filters,
    onFilterChange,
    searchConfig: config,
    variant: 'inline-compact',
  })

  useEffect(() => {
    let active = true
    listFines()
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
  }, [reloadCount])

  const handlePay = useCallback(
    async (fine: Debt) => {
      setError('')
      setMessage('')
      try {
        await payFine(fine.id, method)
        setMessage(`Multa da locação ${fine.rental_id} paga.`)
        setReloadCount((count) => count + 1)
      } catch (requestError) {
        setError(describeError(requestError, 'Não foi possível pagar a multa.'))
      }
    },
    [method],
  )

  const columns: TableColumn<Debt>[] = useMemo(
    () => [
      { key: 'rental_id', header: 'Locação' },
      { key: 'customer_id', header: 'Cliente' },
      { key: 'description', header: 'Motivo' },
      { key: 'amount', header: 'Valor', renderCell: (fine) => formatMoney(fine.amount) },
      { key: 'outstanding', header: 'Em aberto', renderCell: (fine) => formatMoney(fine.outstanding) },
      { key: 'created_at', header: 'Emitida em', renderCell: (fine) => formatDateTime(fine.created_at) },
      {
        key: 'status',
        header: 'Situação',
        filter: 'status',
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
    ],
    [handlePay],
  )

  const visibleFines = useMemo(
    () => applyFilters(toSearchFilters(filters, columns, config), fines),
    [applyFilters, columns, config, fines, filters],
  )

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
        <Selector
          label="Forma de pagamento"
          onChange={(value) => {
            if (value) {
              setMethod(value as PaymentMethod)
            }
          }}
          options={PAYMENT_METHODS.map((option) => ({
            value: option.value,
            label: option.label,
          }))}
          value={method}
        />
      </HStack>
      <Table
        columns={columns}
        data={visibleFines}
        emptyState={<Text as="p">Nenhuma multa encontrada.</Text>}
        idKey="id"
        plugins={{ filter: filterPlugin }}
      />
    </Page>
  )
}