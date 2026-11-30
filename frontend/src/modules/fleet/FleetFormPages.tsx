import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Button } from '@astryxdesign/core/Button'
import { FormLayout } from '@astryxdesign/core/FormLayout'
import { NumberInput } from '@astryxdesign/core/NumberInput'
import { Selector } from '@astryxdesign/core/Selector'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Grid } from '@astryxdesign/core/Grid'
import { HStack } from '@astryxdesign/core/HStack'
import { Text } from '@astryxdesign/core/Text'

import { toNumberValue } from '../../shared/form/numbers'
import { rentalStatusLabel } from '../../shared/statusLabels'
import { Feedback, Page } from '../../shared/ui/Page'
import { EntitySelect } from '../../shared/ui/EntitySelect'
import { listRentals, type RentalSummary } from '../rentals/api/rentals'
import {
  listBranches,
  listVehicles,
  registerInspection,
  saveBranch,
  saveVehicle,
  startMaintenance,
  type Branch,
  type BranchInput,
  type InspectionType,
  type Vehicle,
  type VehicleInput,
  type VehicleStatus,
  type VehicleType,
} from './api/fleet'

const statusLabels: Record<VehicleStatus, string> = {
  AVAILABLE: 'Disponível',
  RESERVED: 'Reservado',
  RENTED: 'Locado',
  MAINTENANCE: 'Em manutenção',
}

const vehicleTypeLabels: Record<VehicleType, string> = {
  VEHICLE: 'Veículo',
  CAR: 'Carro',
  MOTORCYCLE: 'Motocicleta',
  UTILITYVEHICLE: 'Utilitário',
}

function loadError(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

type VehicleDraft = {
  vehicle_type: VehicleType
  plate: string
  model: string
  year: string
  mileage: string
  daily_rate: string
  deposit_amount: string
  required_license_category: string
  minimum_driver_age: string
  branch: string
  maintenance_interval_km: string
  doors: string
  trunk_capacity_liters: string
  displacement_cc: string
  helmet_included: string
  load_capacity_kg: string
}

function emptyVehicleDraft(): VehicleDraft {
  return {
    vehicle_type: 'CAR',
    plate: '',
    model: '',
    year: String(new Date().getFullYear()),
    mileage: '0',
    daily_rate: '120.00',
    deposit_amount: '300.00',
    required_license_category: 'B',
    minimum_driver_age: '21',
    branch: '',
    maintenance_interval_km: '10000',
    doors: '4',
    trunk_capacity_liters: '300',
    displacement_cc: '150',
    helmet_included: 'true',
    load_capacity_kg: '500',
  }
}

function draftFromVehicle(vehicle: Vehicle): VehicleDraft {
  return {
    vehicle_type: vehicle.vehicle_type,
    plate: vehicle.plate,
    model: vehicle.model,
    year: String(vehicle.year),
    mileage: String(vehicle.mileage),
    daily_rate: vehicle.daily_rate,
    deposit_amount: vehicle.deposit_amount,
    required_license_category: vehicle.required_license_category,
    minimum_driver_age: String(vehicle.minimum_driver_age),
    branch: String(vehicle.branch),
    maintenance_interval_km: String(vehicle.maintenance_interval_km),
    doors: String(vehicle.doors ?? 4),
    trunk_capacity_liters: String(vehicle.trunk_capacity_liters ?? 300),
    displacement_cc: String(vehicle.displacement_cc ?? 150),
    helmet_included: String(vehicle.helmet_included ?? true),
    load_capacity_kg: String(vehicle.load_capacity_kg ?? 500),
  }
}

function vehicleInput(draft: VehicleDraft): VehicleInput {
  const input: VehicleInput = {
    vehicle_type: draft.vehicle_type,
    plate: draft.plate.trim().toUpperCase(),
    model: draft.model.trim(),
    year: Number(draft.year),
    mileage: Number(draft.mileage),
    daily_rate: draft.daily_rate,
    deposit_amount: draft.deposit_amount,
    required_license_category: draft.required_license_category,
    minimum_driver_age: Number(draft.minimum_driver_age),
    branch: Number(draft.branch),
    maintenance_interval_km: Number(draft.maintenance_interval_km),
  }
  if (draft.vehicle_type === 'CAR') {
    input.doors = Number(draft.doors)
    input.trunk_capacity_liters = Number(draft.trunk_capacity_liters)
  } else if (draft.vehicle_type === 'MOTORCYCLE') {
    input.displacement_cc = Number(draft.displacement_cc)
    input.helmet_included = draft.helmet_included === 'true'
  } else if (draft.vehicle_type === 'UTILITYVEHICLE') {
    input.load_capacity_kg = Number(draft.load_capacity_kg)
  }
  return input
}

export function VehicleFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const editingId = id ? Number(id) : null
  const [branches, setBranches] = useState<Branch[]>([])
  const [draft, setDraft] = useState<VehicleDraft>(emptyVehicleDraft)
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([listBranches(), editingId ? listVehicles() : Promise.resolve(null)])
      .then(([branchList, vehicleList]) => {
        if (!active) return
        setBranches(branchList.results)
        if (editingId && vehicleList) {
          const found = vehicleList.results.find((item) => item.id === editingId)
          if (found) {
            setDraft(draftFromVehicle(found))
          } else {
            setError('Veículo não encontrado.')
          }
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(loadError(requestError, 'Não foi possível carregar os dados do veículo.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [editingId])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await saveVehicle(vehicleInput(draft), editingId ?? undefined)
      navigate('/fleet/vehicles', {
        state: { message: editingId ? 'Veículo atualizado.' : 'Veículo cadastrado.' },
      })
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível salvar o veículo.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Preencha os dados técnicos e operacionais do veículo."
      eyebrow="Frota"
      title={editingId ? `Editar veículo #${editingId}` : 'Cadastrar novo veículo'}
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {isLoading ? (
        <Text as="p" role="status">
          Carregando formulário...
        </Text>
      ) : (
        <form onSubmit={handleSubmit}>
          <FormLayout>
            <Grid columns={{ minWidth: 220, max: 3 }} gap={3}>
              <Selector
                isRequired
                label="Tipo de veículo"
                onChange={(value) => {
                  if (value) {
                    setDraft({ ...draft, vehicle_type: value as VehicleType })
                  }
                }}
                options={Object.entries(vehicleTypeLabels).map(([value, label]) => ({
                  value,
                  label,
                }))}
                value={draft.vehicle_type}
              />
              <TextInput
                isRequired
                label="Placa"
                onChange={(value) => setDraft({ ...draft, plate: value })}
                value={draft.plate}
              />
              <TextInput
                isRequired
                label="Modelo"
                onChange={(value) => setDraft({ ...draft, model: value })}
                value={draft.model}
              />
              <NumberInput
                isRequired
                label="Ano"
                min={1900}
                onChange={(value) => setDraft({ ...draft, year: String(value) })}
                value={toNumberValue(draft.year)}
              />
              <NumberInput
                isRequired
                label="Quilometragem (km)"
                min={0}
                onChange={(value) => setDraft({ ...draft, mileage: String(value) })}
                units="km"
                value={toNumberValue(draft.mileage)}
              />
              <EntitySelect
                isRequired
                label="Filial"
                onChange={(value) => setDraft({ ...draft, branch: value })}
                options={branches.map((branch) => ({
                  value: branch.id,
                  label: `${branch.name} · ${branch.city}`,
                }))}
                placeholder="Selecione uma filial"
                value={draft.branch}
              />
              <TextInput
                inputMode="decimal"
                isRequired
                label="Diária (R$)"
                onChange={(value) => setDraft({ ...draft, daily_rate: value })}
                value={draft.daily_rate}
              />
              <TextInput
                inputMode="decimal"
                isRequired
                label="Caução (R$)"
                onChange={(value) => setDraft({ ...draft, deposit_amount: value })}
                value={draft.deposit_amount}
              />
              <Selector
                isRequired
                label="Categoria de CNH"
                onChange={(value) => {
                  if (value) {
                    setDraft({ ...draft, required_license_category: value })
                  }
                }}
                options={[
                  { value: 'A', label: 'A' },
                  { value: 'B', label: 'B' },
                  { value: 'C', label: 'C' },
                ]}
                value={draft.required_license_category}
              />
              <NumberInput
                isRequired
                label="Idade mínima"
                min={18}
                onChange={(value) =>
                  setDraft({ ...draft, minimum_driver_age: String(value) })
                }
                value={toNumberValue(draft.minimum_driver_age)}
              />
              <NumberInput
                isRequired
                label="Intervalo de revisão (km)"
                min={1}
                onChange={(value) =>
                  setDraft({ ...draft, maintenance_interval_km: String(value) })
                }
                units="km"
                value={toNumberValue(draft.maintenance_interval_km)}
              />
              {draft.vehicle_type === 'CAR' && (
                <>
                  <NumberInput
                    isRequired
                    label="Portas"
                    min={1}
                    onChange={(value) => setDraft({ ...draft, doors: String(value) })}
                    value={toNumberValue(draft.doors)}
                  />
                  <NumberInput
                    isRequired
                    label="Porta-malas (L)"
                    min={0}
                    onChange={(value) =>
                      setDraft({ ...draft, trunk_capacity_liters: String(value) })
                    }
                    units="L"
                    value={toNumberValue(draft.trunk_capacity_liters)}
                  />
                </>
              )}
              {draft.vehicle_type === 'MOTORCYCLE' && (
                <>
                  <NumberInput
                    isRequired
                    label="Cilindrada (cc)"
                    min={1}
                    onChange={(value) =>
                      setDraft({ ...draft, displacement_cc: String(value) })
                    }
                    units="cc"
                    value={toNumberValue(draft.displacement_cc)}
                  />
                  <Selector
                    isRequired
                    label="Capacete incluso"
                    onChange={(value) => {
                      if (value) {
                        setDraft({ ...draft, helmet_included: value })
                      }
                    }}
                    options={[
                      { value: 'true', label: 'Sim' },
                      { value: 'false', label: 'Não' },
                    ]}
                    value={draft.helmet_included}
                  />
                </>
              )}
              {draft.vehicle_type === 'UTILITYVEHICLE' && (
                <NumberInput
                  isRequired
                  label="Capacidade de carga (kg)"
                  min={1}
                  onChange={(value) =>
                    setDraft({ ...draft, load_capacity_kg: String(value) })
                  }
                  units="kg"
                  value={toNumberValue(draft.load_capacity_kg)}
                />
              )}
            </Grid>
            <HStack className="form-actions" gap={2}>
              <Button
                label="Voltar"
                onClick={() => navigate('/fleet/vehicles')}
                type="button"
                variant="secondary"
              />
              <Button
                isDisabled={isSubmitting || branches.length === 0}
                label={
                  isSubmitting
                    ? 'Salvando...'
                    : editingId
                      ? 'Salvar veículo'
                      : 'Cadastrar veículo'
                }
                type="submit"
              />
            </HStack>
          </FormLayout>
        </form>
      )}
    </Page>
  )
}

export function BranchFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const editingId = id ? Number(id) : null
  const [draft, setDraft] = useState<BranchInput>({
    name: '',
    address: '',
    city: '',
    state: '',
  })
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(Boolean(editingId))
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!editingId) return
    let active = true
    listBranches()
      .then((result) => {
        if (!active) return
        const found = result.results.find((item) => item.id === editingId)
        if (found) {
          setDraft({
            name: found.name,
            address: found.address,
            city: found.city,
            state: found.state,
          })
        } else {
          setError('Filial não encontrada.')
        }
      })
      .catch((requestError: unknown) => {
        if (active) setError(loadError(requestError, 'Não foi possível carregar a filial.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [editingId])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await saveBranch({ ...draft, state: draft.state.toUpperCase() }, editingId ?? undefined)
      navigate('/fleet/branches', {
        state: { message: editingId ? 'Filial atualizada.' : 'Filial cadastrada.' },
      })
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível salvar a filial.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Informe os dados da unidade para retirada e devolução de veículos."
      eyebrow="Frota"
      title={editingId ? `Editar filial #${editingId}` : 'Cadastrar nova filial'}
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {isLoading ? (
        <Text as="p" role="status">
          Carregando filial...
        </Text>
      ) : (
        <form onSubmit={handleSubmit}>
          <FormLayout>
            <Grid columns={{ minWidth: 220, max: 2 }} gap={3}>
              <TextInput
                isRequired
                label="Nome"
                onChange={(value) => setDraft({ ...draft, name: value })}
                value={draft.name}
              />
              <TextInput
                isRequired
                label="Endereço"
                onChange={(value) => setDraft({ ...draft, address: value })}
                value={draft.address}
              />
              <TextInput
                isRequired
                label="Cidade"
                onChange={(value) => setDraft({ ...draft, city: value })}
                value={draft.city}
              />
              <TextInput
                isRequired
                label="UF"
                onChange={(value) =>
                  setDraft({ ...draft, state: value.toUpperCase().slice(0, 2) })
                }
                value={draft.state}
              />
            </Grid>
            <HStack className="form-actions" gap={2}>
              <Button
                label="Voltar"
                onClick={() => navigate('/fleet/branches')}
                type="button"
                variant="secondary"
              />
              <Button
                isDisabled={isSubmitting}
                label={
                  isSubmitting
                    ? 'Salvando...'
                    : editingId
                      ? 'Salvar filial'
                      : 'Cadastrar filial'
                }
                type="submit"
              />
            </HStack>
          </FormLayout>
        </form>
      )}
    </Page>
  )
}

function rentalOptionLabel(rental: RentalSummary): string {
  const start = new Date(rental.starts_at).toLocaleString('pt-BR')
  return `Locação #${rental.id} · ${rentalStatusLabel(rental.status)} · ${start}`
}

export function InspectionFormPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [rentalId, setRentalId] = useState(searchParams.get('rentalId') ?? '')
  const [rentals, setRentals] = useState<RentalSummary[]>([])
  const [inspectionType, setInspectionType] = useState<InspectionType>(
    searchParams.get('type') === 'ENTRY' ? 'ENTRY' : 'EXIT',
  )
  const [mileage, setMileage] = useState('')
  const [damages, setDamages] = useState('0.00')
  const [damageDescription, setDamageDescription] = useState('')
  const [error, setError] = useState('')
  const [isLoadingRentals, setIsLoadingRentals] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    listRentals()
      .then((result) => {
        if (active) {
          setRentals(result.results)
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(loadError(requestError, 'Não foi possível carregar as locações.'))
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingRentals(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await registerInspection({
        rental_id: Number(rentalId),
        inspection_type: inspectionType,
        mileage: Number(mileage),
        damages,
        damage_description: damageDescription,
      })
      navigate('/fleet/inspections', {
        state: { message: 'Vistoria registrada.' },
      })
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível registrar a vistoria.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Registre as condições do veículo na retirada ou devolução da locação."
      eyebrow="Frota"
      title="Registrar vistoria"
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <FormLayout>
          <Grid columns={{ minWidth: 220, max: 3 }} gap={3}>
            <EntitySelect
              isRequired
              label="Locação"
              onChange={setRentalId}
              options={rentals.map((rental) => ({
                value: rental.id,
                label: rentalOptionLabel(rental),
              }))}
              placeholder={isLoadingRentals ? 'Carregando...' : 'Selecione a locação'}
              value={rentalId}
            />
            <Selector
              isRequired
              label="Etapa"
              onChange={(value) => {
                if (value === 'EXIT' || value === 'ENTRY') {
                  setInspectionType(value)
                }
              }}
              options={[
                { value: 'EXIT', label: 'Saída' },
                { value: 'ENTRY', label: 'Entrada' },
              ]}
              value={inspectionType}
            />
            <NumberInput
              isRequired
              label="Quilometragem (km)"
              min={0}
              onChange={(value) => setMileage(String(value))}
              units="km"
              value={toNumberValue(mileage)}
            />
            <TextInput
              inputMode="decimal"
              isRequired
              label="Valor das avarias (R$)"
              onChange={setDamages}
              value={damages}
            />
            <TextInput
              isOptional
              label="Descrição da avaria"
              onChange={setDamageDescription}
              value={damageDescription}
            />
          </Grid>
          <HStack className="form-actions" gap={2}>
            <Button
              label="Voltar"
              onClick={() => navigate('/fleet/inspections')}
              type="button"
              variant="secondary"
            />
            <Button
              isDisabled={isSubmitting}
              label={isSubmitting ? 'Registrando...' : 'Registrar vistoria'}
              type="submit"
            />
          </HStack>
        </FormLayout>
      </form>
    </Page>
  )
}

export function MaintenanceFormPage() {
  const navigate = useNavigate()
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [vehicleId, setVehicleId] = useState('')
  const [reason, setReason] = useState('')
  const [mileage, setMileage] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    listVehicles()
      .then((vehicleList) => {
        if (active) setVehicles(vehicleList.results)
      })
      .catch((requestError: unknown) => {
        if (active) setError(loadError(requestError, 'Não foi possível carregar os veículos.'))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await startMaintenance({
        vehicle_id: Number(vehicleId),
        reason: reason.trim(),
        ...(mileage ? { mileage: Number(mileage) } : {}),
      })
      navigate('/fleet/maintenance', {
        state: { message: 'Veículo enviado para manutenção.' },
      })
    } catch (requestError) {
      setError(loadError(requestError, 'Não foi possível iniciar a manutenção.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Selecione o veículo e informe o motivo para envio à manutenção."
      eyebrow="Frota"
      title="Registrar manutenção"
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      {isLoading ? (
        <Text as="p" role="status">
          Carregando veículos...
        </Text>
      ) : (
        <form onSubmit={handleSubmit}>
          <FormLayout>
            <Grid columns={{ minWidth: 220, max: 3 }} gap={3}>
              <EntitySelect
                isRequired
                label="Veículo"
                onChange={setVehicleId}
                options={vehicles
                  .filter((vehicle) => vehicle.status !== 'MAINTENANCE')
                  .map((vehicle) => ({
                    value: vehicle.id,
                    label: `${vehicle.plate} · ${vehicle.model} · ${statusLabels[vehicle.status]}`,
                  }))}
                placeholder="Selecione um veículo"
                value={vehicleId}
              />
              <TextInput
                isRequired
                label="Motivo"
                onChange={setReason}
                value={reason}
              />
              <NumberInput
                isOptional
                label="Quilometragem (opcional)"
                min={0}
                onChange={(value) => setMileage(String(value))}
                units="km"
                value={toNumberValue(mileage)}
              />
            </Grid>
            <HStack className="form-actions" gap={2}>
              <Button
                label="Voltar"
                onClick={() => navigate('/fleet/maintenance')}
                type="button"
                variant="secondary"
              />
              <Button
                isDisabled={isSubmitting || vehicles.length === 0}
                label={isSubmitting ? 'Registrando...' : 'Iniciar manutenção'}
                type="submit"
              />
            </HStack>
          </FormLayout>
        </form>
      )}
    </Page>
  )
}
