import { useEffect, useMemo, useState } from 'react'
import { Badge } from '@astryxdesign/core/Badge'
import { usePowerSearchConfig } from '@astryxdesign/core/PowerSearch'
import {
  Table,
  type TableColumn,
  toSearchFilters,
  useTableFiltering,
  useTableFilterState,
} from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import { listRentals, type OverdueAlert, type RentalList, type RentalSummary } from '../api/rentals'

type RentalTableRow = RentalSummary & Record<string, unknown>
import { RENTAL_STATUS_LABELS, rentalStatusLabel } from '../../../shared/statusLabels'
import { Feedback, Page } from '../../../shared/ui/Page'

const rentalSearchFields = [
  { key: 'customer_id', type: 'number', label: 'Cliente' },
  {
    key: 'status',
    type: 'enum',
    label: 'Situação',
    enumValues: Object.entries(RENTAL_STATUS_LABELS).map(([value, label]) => ({ value, label })),
  },
  { key: 'pickup_branch_id', type: 'number', label: 'Filial de retirada' },
  { key: 'starts_at', type: 'string', label: 'Início do período' },
  { key: 'expected_return_at', type: 'string', label: 'Fim do período' },
] as const

function alertForRental(alerts: OverdueAlert[], rentalId: number) {
  return alerts.filter((alert) => alert.rental_id === rentalId)
}

function rentalColumns(
  overdueAlerts: OverdueAlert[],
): TableColumn<RentalTableRow>[] {
  return [
    {
      key: 'id',
      header: 'Locação',
      renderCell: (rental) =>
        rental.status === 'OVERDUE' ? `Locação #${rental.id} atrasada` : `Locação #${rental.id}`,
    },
    {
      key: 'customer_id',
      header: 'Cliente',
      filter: 'customer_id',
      renderCell: (rental) => `#${rental.customer_id}`,
    },
    {
      key: 'status',
      header: 'Situação',
      filter: 'status',
      renderCell: (rental) => (
        <Badge
          label={rentalStatusLabel(rental.status)}
          variant={
            rental.status === 'OVERDUE'
              ? 'warning'
              : rental.status === 'COMPLETED'
                ? 'success'
                : rental.status === 'CANCELED'
                  ? 'neutral'
                  : 'info'
          }
        />
      ),
    },
    {
      key: 'pickup_branch_id',
      header: 'Filial de retirada',
      filter: 'pickup_branch_id',
      renderCell: (rental) => `#${rental.pickup_branch_id}`,
    },
    {
      key: 'return_branch_id',
      header: 'Filial devolução prevista',
      renderCell: (rental) => `#${rental.return_branch_id}`,
    },
    {
      key: 'actual_return_branch_id',
      header: 'Filial devolução real',
      renderCell: (rental) =>
        rental.actual_return_branch_id
          ? `#${rental.actual_return_branch_id}`
          : 'Pendente',
    },
    {
      key: 'starts_at',
      header: 'Início',
      filter: 'starts_at',
      renderCell: (rental) => new Date(rental.starts_at).toLocaleDateString('pt-BR'),
    },
    {
      key: 'expected_return_at',
      header: 'Devolução prevista',
      filter: 'expected_return_at',
      renderCell: (rental) =>
        new Date(rental.expected_return_at).toLocaleDateString('pt-BR'),
    },
    {
      key: 'alerts',
      header: 'Alertas',
      renderCell: (rental) => {
        const alerts = alertForRental(overdueAlerts, rental.id)
        if (alerts.length === 0) {
          return null
        }
        return (
          <VStack gap={1}>
            {alerts.map((alert) => (
              <VStack gap={1} key={alert.affected_reservation_id}>
                <Text as="p" weight="semibold">
                  Reserva futura #{alert.affected_reservation_id} afetada
                </Text>
                <Text as="p">A reserva não será realocada automaticamente.</Text>
                {alert.equivalent_vehicle_ids.map((vehicleId) => (
                  <Text as="p" key={vehicleId}>
                    Veículo equivalente disponível: #{vehicleId}
                  </Text>
                ))}
              </VStack>
            ))}
          </VStack>
        )
      },
    },
  ]
}

export function RentalListPage() {
  const [rentals, setRentals] = useState<RentalList | null>(null)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  const { config, applyFilters } = usePowerSearchConfig(rentalSearchFields)
  const { filters, onFilterChange } = useTableFilterState()
  const filterPlugin = useTableFiltering<RentalTableRow>({
    filters,
    onFilterChange,
    searchConfig: config,
    variant: 'inline-compact',
  })

  const columns = useMemo(
    () => (rentals ? rentalColumns(rentals.overdue_alerts) : []),
    [rentals],
  )

  const visibleRentals = useMemo((): RentalTableRow[] => {
    if (!rentals) {
      return []
    }
    return applyFilters(
      toSearchFilters(filters, columns, config),
      rentals.results as RentalTableRow[],
    ) as RentalTableRow[]
  }, [applyFilters, columns, config, filters, rentals])

  useEffect(() => {
    let active = true
    listRentals()
      .then((result) => {
        if (active) {
          setRentals(result)
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Não foi possível carregar as locações.',
          )
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <Page
      description="Filtre o histórico por cliente, situação, filial e período."
      eyebrow="Locações"
      title="Lista de locações"
    >
      {error && <Feedback role="alert" tone="error">{error}</Feedback>}
      {isLoading && <Text as="p" role="status">Carregando locações...</Text>}
      {!isLoading && rentals && (
        <Table
          columns={columns}
          data={visibleRentals}
          emptyState={<Text as="p">Nenhuma locação encontrada.</Text>}
          hasHover
          idKey="id"
          plugins={{ filter: filterPlugin }}
          rowCount={rentals.count}
        />
      )}
    </Page>
  )
}