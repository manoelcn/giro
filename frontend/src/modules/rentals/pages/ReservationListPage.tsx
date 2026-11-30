import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Badge } from '@astryxdesign/core/Badge'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { Grid } from '@astryxdesign/core/Grid'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { Table, type TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import {
  getReservation,
  listReservations,
  type Reservation,
  type ReservationList,
} from '../api/reservations'
import {
  formatRentalStatusOrPending,
  reservationStatusLabel,
} from '../../../shared/statusLabels'
import { EntitySelect } from '../../../shared/ui/EntitySelect'
import { Feedback, Page } from '../../../shared/ui/Page'

type ReservationTableRow = Reservation & Record<string, unknown>

const columns: TableColumn<ReservationTableRow>[] = [
  { key: 'id', header: 'Reserva' },
  {
    key: 'status',
    header: 'Situação',
    renderCell: (reservation) => (
      <Badge
        label={reservationStatusLabel(reservation.status)}
        variant={reservation.status === 'CANCELED' ? 'neutral' : 'info'}
      />
    ),
  },
  {
    key: 'rental_id',
    header: 'Locação',
    renderCell: (reservation) =>
      formatRentalStatusOrPending(reservation.rental_status),
  },
  {
    key: 'quoted_total',
    header: 'Total',
    renderCell: (reservation) => `R$ ${reservation.quoted_total}`,
  },
  {
    key: 'starts_at',
    header: 'Retirada',
    renderCell: (reservation) => new Date(reservation.starts_at).toLocaleString('pt-BR'),
  },
  {
    key: 'expected_return_at',
    header: 'Devolução prevista',
    renderCell: (reservation) =>
      new Date(reservation.expected_return_at).toLocaleString('pt-BR'),
  },
]

function ReservationDetails({ reservation }: { reservation: Reservation }) {
  return (
    <Card
      aria-label={`Reserva #${reservation.id}`}
      padding={4}
      width="100%"
    >
      <VStack as="article" gap={2}>
        <Heading level={2}>Reserva #{reservation.id}</Heading>
        <HStack gap={2} wrap="wrap">
          <Text as="p">Situação:</Text>
          <Badge
            label={reservationStatusLabel(reservation.status)}
            variant={reservation.status === 'CANCELED' ? 'neutral' : 'info'}
          />
        </HStack>
        <Text as="p">Locação: {formatRentalStatusOrPending(reservation.rental_status)}</Text>
        <Text as="p">Total: R$ {reservation.quoted_total}</Text>
      </VStack>
    </Card>
  )
}

export function ReservationListPage() {
  const [reservations, setReservations] = useState<ReservationList | null>(null)
  const [reservation, setReservation] = useState<Reservation | null>(null)
  const [reservationId, setReservationId] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    listReservations()
      .then((result) => {
        if (active) {
          setReservations(result)
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Não foi possível carregar as reservas.',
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

  const reservationOptions = useMemo(() => {
    if (!reservations) {
      return []
    }
    return reservations.results.map((item) => ({
      value: item.id,
      label: `Reserva #${item.id} · ${reservationStatusLabel(item.status)} · ${new Date(item.starts_at).toLocaleString('pt-BR')}`,
    }))
  }, [reservations])

  async function handleLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setReservation(null)
    try {
      setReservation(await getReservation(reservationId))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível localizar a reserva.',
      )
    }
  }

  return (
    <Page
      description="Consulte o histórico e localize uma reserva pelo número."
      eyebrow="Locações"
      title="Reservas"
    >
      <form onSubmit={handleLookup}>
        <VStack gap={4}>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            <EntitySelect
              isRequired
              label="Reserva"
              onChange={setReservationId}
              options={reservationOptions}
              placeholder={isLoading ? 'Carregando...' : 'Selecione a reserva'}
              value={reservationId}
            />
          </Grid>
          <HStack className="form-actions">
            <Button label="Buscar reserva" type="submit" />
          </HStack>
        </VStack>
      </form>

      {error && <Feedback role="alert" tone="error">{error}</Feedback>}
      {reservation && <ReservationDetails reservation={reservation} />}
      {isLoading && <Text as="p" role="status">Carregando reservas...</Text>}
      {!isLoading && reservations && (
        <VStack as="section" aria-label="Lista de reservas" gap={2}>
          <Heading level={2}>Reservas cadastradas ({reservations.count})</Heading>
          <Table
            columns={columns}
            data={reservations.results as ReservationTableRow[]}
            emptyState={<Text as="p">Nenhuma reserva encontrada.</Text>}
            hasHover
            idKey="id"
            rowCount={reservations.count}
          />
        </VStack>
      )}
    </Page>
  )
}