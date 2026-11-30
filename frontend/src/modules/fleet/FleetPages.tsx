import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Badge } from '@astryxdesign/core/Badge'
import { Button } from '@astryxdesign/core/Button'
import { DateTimeInput, type ISODateTimeString } from '@astryxdesign/core/DateTimeInput'
import { FormLayout } from '@astryxdesign/core/FormLayout'
import { Grid } from '@astryxdesign/core/Grid'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { Table, type TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import {
  deleteBranch,
  deleteVehicle,
  findAvailableVehicles,
  listBranches,
  listInspections,
  listMaintenance,
  listVehicles,
  releaseMaintenance,
  type Branch,
  type Inspection,
  type InspectionType,
  type MaintenanceRecord,
  type Vehicle,
  type VehicleStatus,
  type VehicleType,
} from './api/fleet'
import { Feedback, Page } from '../../shared/ui/Page'

const fleetLinks = [
  { to: '/fleet/vehicles', label: 'Veículos' },
  { to: '/fleet/branches', label: 'Filiais' },
  { to: '/fleet/availability', label: 'Disponibilidade' },
  { to: '/fleet/inspections', label: 'Vistorias' },
  { to: '/fleet/maintenance', label: 'Manutenção' },
]

const statusLabels: Record<VehicleStatus, string> = {
  AVAILABLE: 'Disponível',
  RESERVED: 'Reservado',
  RENTED: 'Locado',
  MAINTENANCE: 'Em manutenção',
}

const statusVariants: Record<VehicleStatus, 'success' | 'info' | 'warning' | 'neutral'> = {
  AVAILABLE: 'success',
  RESERVED: 'info',
  RENTED: 'warning',
  MAINTENANCE: 'neutral',
}

const vehicleTypeLabels: Record<VehicleType, string> = {
  VEHICLE: 'Veículo',
  CAR: 'Carro',
  MOTORCYCLE: 'Motocicleta',
  UTILITYVEHICLE: 'Utilitário',
}

function FleetLayout({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Page description={description} title={title}>
      <HStack as="nav" aria-label="Seções da frota" className="fleet-nav" gap={3} wrap="wrap">
        {fleetLinks.map((item) => (
          <NavLink
            className={({ isActive }) => `fleet-nav-link${isActive ? ' is-active' : ''}`}
            key={item.to}
            to={item.to}
          >
            {item.label}
          </NavLink>
        ))}
      </HStack>
      {children}
    </Page>
  )
}

function VehicleTable({
  vehicles,
  onEdit,
  onDelete,
}: {
  vehicles: Vehicle[]
  onEdit?: (vehicle: Vehicle) => void
  onDelete?: (vehicle: Vehicle) => void
}) {
  const columns: TableColumn<Vehicle>[] = [
    { key: 'plate', header: 'Placa' },
    {
      key: 'model',
      header: 'Veículo',
      renderCell: (vehicle) => `${vehicle.model} (${vehicle.year})`,
    },
    {
      key: 'vehicle_type',
      header: 'Tipo',
      renderCell: (vehicle) => vehicleTypeLabels[vehicle.vehicle_type],
    },
    { key: 'branch_name', header: 'Filial' },
    {
      key: 'mileage',
      header: 'Quilometragem',
      renderCell: (vehicle) => `${vehicle.mileage.toLocaleString('pt-BR')} km`,
    },
    {
      key: 'status',
      header: 'Situação',
      renderCell: (vehicle) => (
        <Badge label={statusLabels[vehicle.status]} variant={statusVariants[vehicle.status]} />
      ),
    },
    ...(onEdit || onDelete
      ? [
          {
            key: 'id' as const,
            header: 'Ações',
            renderCell: (vehicle: Vehicle) => (
              <HStack gap={1} wrap="wrap">
                {onEdit && (
                  <Button
                    label="Editar"
                    onClick={() => onEdit(vehicle)}
                    size="sm"
                    variant="secondary"
                  />
                )}
                {onDelete && (
                  <Button
                    label="Excluir"
                    onClick={() => onDelete(vehicle)}
                    size="sm"
                    variant="destructive"
                  />
                )}
              </HStack>
            ),
          },
        ]
      : []),
  ]

  return (
    <section className="fleet-table-wrap" aria-label="Veículos">
      <Table
        columns={columns}
        data={vehicles}
        emptyState={<Text as="p">Nenhum veículo corresponde à consulta.</Text>}
        hasHover
        idKey="id"
      />
    </section>
  )
}

function loadError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

export function VehicleManagementPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState(
    (location.state as { message?: string } | null)?.message ?? '',
  )
  const [isLoading, setIsLoading] = useState(true)

  async function refresh() {
    const vehicleList = await listVehicles()
    setVehicles(vehicleList.results)
  }

  useEffect(() => {
    let active = true
    listVehicles()
      .then((vehicleList) => {
        if (active) {
          setVehicles(vehicleList.results)
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(loadError(requestError, 'Não foi possível carregar a frota.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleDelete(vehicle: Vehicle) {
    if (!window.confirm(`Excluir o veículo ${vehicle.plate}?`)) return
    setError('')
    setMessage('')
    try {
      await deleteVehicle(vehicle.id)
      await refresh()
      setMessage(`Veículo ${vehicle.plate} excluído.`)
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível excluir o veículo.'))
    }
  }

  return (
    <FleetLayout
      description="Cadastre veículos, mantenha seus dados e consulte a situação de cada unidade."
      title="Veículos"
    >
      <HStack gap={2} hAlign="end">
        <Button
          label="Cadastrar novo veículo"
          onClick={() => navigate('/fleet/vehicles/new')}
        />
      </HStack>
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
      {isLoading ? (
        <Text as="p" role="status">
          Carregando veículos...
        </Text>
      ) : (
        <VStack as="section" aria-label="Frota cadastrada" gap={2}>
          <Heading level={2}>Frota cadastrada ({vehicles.length})</Heading>
          <VehicleTable
            vehicles={vehicles}
            onDelete={handleDelete}
            onEdit={(vehicle) => navigate(`/fleet/vehicles/${vehicle.id}/edit`)}
          />
        </VStack>
      )}
    </FleetLayout>
  )
}

export function BranchManagementPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [branches, setBranches] = useState<Branch[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState(
    (location.state as { message?: string } | null)?.message ?? '',
  )
  const [isLoading, setIsLoading] = useState(true)

  async function refresh() {
    setBranches((await listBranches()).results)
  }

  useEffect(() => {
    let active = true
    listBranches()
      .then((result) => {
        if (active) setBranches(result.results)
      })
      .catch((requestError: unknown) => {
        if (active) setError(loadError(requestError, 'Não foi possível carregar as filiais.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleDelete(branch: Branch) {
    if (!window.confirm(`Excluir a filial ${branch.name}?`)) return
    setError('')
    setMessage('')
    try {
      await deleteBranch(branch.id)
      await refresh()
      setMessage(`Filial ${branch.name} excluída.`)
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível excluir a filial.'))
    }
  }

  const columns: TableColumn<Branch>[] = [
    { key: 'name', header: 'Nome' },
    { key: 'address', header: 'Endereço' },
    { key: 'city', header: 'Cidade' },
    { key: 'state', header: 'UF' },
    {
      key: 'id',
      header: 'Ações',
      renderCell: (branch) => (
        <HStack gap={1} wrap="wrap">
          <Button
            label="Editar"
            onClick={() => navigate(`/fleet/branches/${branch.id}/edit`)}
            size="sm"
            variant="secondary"
          />
          <Button
            label="Excluir"
            onClick={() => handleDelete(branch)}
            size="sm"
            variant="destructive"
          />
        </HStack>
      ),
    },
  ]

  return (
    <FleetLayout
      description="Gerencie os pontos de retirada e devolução da locadora."
      title="Filiais"
    >
      <HStack gap={2} hAlign="end">
        <Button
          label="Cadastrar nova filial"
          onClick={() => navigate('/fleet/branches/new')}
        />
      </HStack>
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
      {isLoading ? (
        <Text as="p" role="status">
          Carregando filiais...
        </Text>
      ) : (
        <VStack as="section" aria-label="Filiais cadastradas" gap={2}>
          <Heading level={2}>Filiais cadastradas ({branches.length})</Heading>
          <section className="fleet-table-wrap" aria-label="Tabela de filiais">
            <Table
              columns={columns}
              data={branches}
              emptyState={<Text as="p">Nenhuma filial cadastrada.</Text>}
              hasHover
              idKey="id"
            />
          </section>
        </VStack>
      )}
    </FleetLayout>
  )
}

export function AvailabilityPage() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [startsAt, setStartsAt] = useState('')
  const [expectedReturnAt, setExpectedReturnAt] = useState('')
  const [error, setError] = useState('')
  const [hasSearched, setHasSearched] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      const result = await findAvailableVehicles(
        new Date(startsAt).toISOString(),
        new Date(expectedReturnAt).toISOString(),
      )
      setVehicles(result.results)
      setHasSearched(true)
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível consultar a disponibilidade.'))
      setHasSearched(false)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <FleetLayout
      description="Encontre veículos livres entre a retirada e a devolução previstas."
      title="Disponibilidade"
    >
      <form onSubmit={handleSubmit}>
        <FormLayout>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={3}>
            <DateTimeInput
              isRequired
              label="Retirada"
              onChange={(value) => setStartsAt(value ?? '')}
              presentation="native"
              value={(startsAt || undefined) as ISODateTimeString | undefined}
            />
            <DateTimeInput
              isRequired
              label="Devolução prevista"
              onChange={(value) => setExpectedReturnAt(value ?? '')}
              presentation="native"
              value={(expectedReturnAt || undefined) as ISODateTimeString | undefined}
            />
          </Grid>
          <HStack className="form-actions">
            <Button
              isDisabled={isSubmitting}
              label={isSubmitting ? 'Consultando...' : 'Consultar veículos'}
              type="submit"
            />
          </HStack>
        </FormLayout>
      </form>
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {hasSearched && (
        <VStack as="section" aria-label="Resultado da disponibilidade" gap={2}>
          <Heading level={2}>{vehicles.length} veículo(s) disponível(is)</Heading>
          <VehicleTable vehicles={vehicles} />
        </VStack>
      )}
    </FleetLayout>
  )
}

const inspectionLabels: Record<InspectionType, string> = {
  EXIT: 'Saída',
  ENTRY: 'Entrada',
}

export function InspectionPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [inspections, setInspections] = useState<Inspection[]>([])
  const [error, setError] = useState('')
  const [message] = useState(
    (location.state as { message?: string } | null)?.message ?? '',
  )
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true
    listInspections()
      .then((result) => {
        if (active) setInspections(result.results)
      })
      .catch((requestError: unknown) => {
        if (active) setError(loadError(requestError, 'Não foi possível carregar as vistorias.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const columns: TableColumn<Inspection>[] = [
    { key: 'id', header: 'Nº' },
    { key: 'rental_id', header: 'Locação' },
    {
      key: 'inspection_type',
      header: 'Etapa',
      renderCell: (inspection) => inspectionLabels[inspection.inspection_type],
    },
    {
      key: 'mileage',
      header: 'Quilometragem',
      renderCell: (inspection) => `${inspection.mileage.toLocaleString('pt-BR')} km`,
    },
    { key: 'damages', header: 'Avarias (R$)' },
    { key: 'damage_description', header: 'Descrição' },
    {
      key: 'has_damage',
      header: 'Resultado',
      renderCell: (inspection) => (
        <Badge
          label={inspection.has_damage ? 'Com avaria' : 'Sem avaria'}
          variant={inspection.has_damage ? 'warning' : 'success'}
        />
      ),
    },
    {
      key: 'created_at',
      header: 'Registrada em',
      renderCell: (inspection) => new Date(inspection.created_at).toLocaleString('pt-BR'),
    },
  ]

  return (
    <FleetLayout
      description="Registre as condições do veículo na retirada ou devolução da locação."
      title="Vistorias"
    >
      <HStack gap={2} hAlign="end">
        <Button
          label="Registrar vistoria"
          onClick={() => navigate('/fleet/inspections/new')}
        />
      </HStack>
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
      {isLoading ? (
        <Text as="p" role="status">
          Carregando vistorias...
        </Text>
      ) : (
        <VStack as="section" aria-label="Histórico de vistorias" gap={2}>
          <Heading level={2}>Histórico ({inspections.length})</Heading>
          {inspections.length === 0 ? (
            <EmptyState title="Nenhuma vistoria registrada." />
          ) : (
            <section className="fleet-table-wrap" aria-label="Tabela de vistorias">
              <Table columns={columns} data={inspections} hasHover idKey="id" />
            </section>
          )}
        </VStack>
      )}
    </FleetLayout>
  )
}

export function MaintenancePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [records, setRecords] = useState<MaintenanceRecord[]>([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState(
    (location.state as { message?: string } | null)?.message ?? '',
  )
  const [isLoading, setIsLoading] = useState(true)

  async function refresh() {
    setRecords((await listMaintenance()).results)
  }

  useEffect(() => {
    let active = true
    listMaintenance()
      .then((maintenanceList) => {
        if (active) {
          setRecords(maintenanceList.results)
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(loadError(requestError, 'Não foi possível carregar as manutenções.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleRelease(record: MaintenanceRecord) {
    setError('')
    setMessage('')
    try {
      await releaseMaintenance(record.id)
      await refresh()
      setMessage(`Veículo ${record.vehicle_plate} liberado.`)
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível liberar o veículo.'))
    }
  }

  const columns: TableColumn<MaintenanceRecord>[] = [
    { key: 'vehicle_plate', header: 'Placa' },
    { key: 'vehicle_model', header: 'Veículo' },
    { key: 'reason', header: 'Motivo' },
    {
      key: 'mileage',
      header: 'Quilometragem',
      renderCell: (record) => `${record.mileage.toLocaleString('pt-BR')} km`,
    },
    {
      key: 'started_at',
      header: 'Início',
      renderCell: (record) => new Date(record.started_at).toLocaleString('pt-BR'),
    },
    {
      key: 'completed_at',
      header: 'Situação',
      renderCell: (record) =>
        record.completed_at ? (
          `Liberado em ${new Date(record.completed_at).toLocaleDateString('pt-BR')}`
        ) : (
          <Badge label="Ativa" variant="warning" />
        ),
    },
    {
      key: 'id',
      header: 'Ações',
      renderCell: (record) =>
        record.completed_at ? null : (
          <Button
            label="Liberar veículo"
            onClick={() => handleRelease(record)}
            size="sm"
            variant="secondary"
          />
        ),
    },
  ]

  return (
    <FleetLayout
      description="Acompanhe revisões e avarias, e devolva veículos liberados à frota."
      title="Manutenção"
    >
      <HStack gap={2} hAlign="end">
        <Button
          label="Registrar manutenção"
          onClick={() => navigate('/fleet/maintenance/new')}
        />
      </HStack>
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
      {isLoading ? (
        <Text as="p" role="status">
          Carregando manutenções...
        </Text>
      ) : (
        <VStack as="section" aria-label="Histórico de manutenção" gap={2}>
          <Heading level={2}>Histórico ({records.length})</Heading>
          {records.length === 0 ? (
            <EmptyState title="Nenhum registro de manutenção." />
          ) : (
            <section className="fleet-table-wrap" aria-label="Tabela de manutenções">
              <Table columns={columns} data={records} hasHover idKey="id" />
            </section>
          )}
        </VStack>
      )}
    </FleetLayout>
  )
}
