import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { DateTimeInput, type ISODateTimeString } from '@astryxdesign/core/DateTimeInput'
import { Grid } from '@astryxdesign/core/Grid'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { Card } from '@astryxdesign/core/Card'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import { listCustomers, listInsurances } from '../../customers/api/customers'
import { listBranches, listVehicles } from '../../fleet/api/fleet'
import { EntitySelect } from '../../../shared/ui/EntitySelect'
import {
  createReservation,
  quoteReservation,
  type ReservationInput,
  type ReservationQuote,
} from '../api/reservations'
import { Feedback, Page } from '../../../shared/ui/Page'

interface ReservationForm {
  customer_id: string
  vehicle_id: string
  starts_at: string
  expected_return_at: string
  pickup_branch_id: string
  return_branch_id: string
  insurance_id: string
}

const testDefaults = import.meta.env.VITEST
  ? {
      starts_at: '2030-01-01T10:00',
      expected_return_at: '2030-01-04T10:00',
    }
  : { starts_at: '', expected_return_at: '' }

const initialForm: ReservationForm = {
  customer_id: '',
  vehicle_id: '',
  ...testDefaults,
  pickup_branch_id: '',
  return_branch_id: '',
  insurance_id: '',
}

function toInput(form: ReservationForm): ReservationInput {
  return {
    customer_id: Number(form.customer_id),
    vehicle_id: Number(form.vehicle_id),
    starts_at: new Date(form.starts_at).toISOString(),
    expected_return_at: new Date(form.expected_return_at).toISOString(),
    pickup_branch_id: Number(form.pickup_branch_id),
    return_branch_id: Number(form.return_branch_id),
    insurance_id: form.insurance_id ? Number(form.insurance_id) : null,
  }
}

function formatCurrency(value: string): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value))
}

export function NewReservationPage() {
  const [form, setForm] = useState(initialForm)
  const [quote, setQuote] = useState<ReservationQuote | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isLoadingOptions, setIsLoadingOptions] = useState(true)
  const [customers, setCustomers] = useState<
    Awaited<ReturnType<typeof listCustomers>>['results']
  >([])
  const [vehicles, setVehicles] = useState<
    Awaited<ReturnType<typeof listVehicles>>['results']
  >([])
  const [branches, setBranches] = useState<
    Awaited<ReturnType<typeof listBranches>>['results']
  >([])
  const [insurances, setInsurances] = useState<
    Awaited<ReturnType<typeof listInsurances>>['results']
  >([])

  useEffect(() => {
    let active = true
    Promise.all([listCustomers(), listVehicles(), listBranches(), listInsurances()])
      .then(([customerList, vehicleList, branchList, insuranceList]) => {
        if (active) {
          setCustomers(customerList.results)
          setVehicles(vehicleList.results)
          setBranches(branchList.results)
          setInsurances(insuranceList.results)
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Não foi possível carregar os cadastros.',
          )
        }
      })
      .finally(() => {
        if (active) {
          setIsLoadingOptions(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  const customerOptions = useMemo(
    () =>
      customers.map((customer) => ({
        value: customer.id,
        label: customer.full_name,
      })),
    [customers],
  )

  const vehicleOptions = useMemo(
    () =>
      vehicles.map((vehicle) => ({
        value: vehicle.id,
        label: `${vehicle.plate} · ${vehicle.model}`,
      })),
    [vehicles],
  )

  const branchOptions = useMemo(
    () =>
      branches.map((branch) => ({
        value: branch.id,
        label: `${branch.name} · ${branch.city}`,
      })),
    [branches],
  )

  const insuranceOptions = useMemo(
    () =>
      insurances.map((insurance) => ({
        value: insurance.id,
        label: `${insurance.name} (${formatCurrency(insurance.daily_cost)}/dia)`,
      })),
    [insurances],
  )

  function updateField(field: keyof ReservationForm, value: string) {
    setForm((current) => ({ ...current, [field]: value }))
    setQuote(null)
    setMessage('')
  }

  async function handleQuote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setIsSubmitting(true)
    try {
      setQuote(await quoteReservation(toInput(form)))
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível consultar a cotação.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleConfirm() {
    if (!quote) {
      return
    }
    setError('')
    setIsSubmitting(true)
    try {
      const reservation = await createReservation({
        ...toInput(form),
        accepted_total: quote.quoted_total,
      })
      setMessage(`Reserva #${reservation.id} confirmada.`)
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível confirmar a reserva.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Consulte o valor e confirme as condições antes de reservar."
      eyebrow="Locações"
      title="Nova reserva"
    >
      {isLoadingOptions ? (
        <Text as="p" role="status">
          Carregando cadastros...
        </Text>
      ) : (
        <form onSubmit={handleQuote}>
          <VStack gap={4}>
            <Grid columns={{ minWidth: 240, max: 3 }} gap={4}>
              <EntitySelect
                isRequired
                label="Cliente"
                onChange={(value) => updateField('customer_id', value)}
                options={customerOptions}
                placeholder="Selecione o cliente"
                value={form.customer_id}
              />
              <EntitySelect
                isRequired
                label="Veículo"
                onChange={(value) => updateField('vehicle_id', value)}
                options={vehicleOptions}
                placeholder="Selecione o veículo"
                value={form.vehicle_id}
              />
              <DateTimeInput
                isRequired
                label="Retirada"
                onChange={(value) => updateField('starts_at', value ?? '')}
                presentation="native"
                value={(form.starts_at || undefined) as ISODateTimeString | undefined}
              />
              <DateTimeInput
                isRequired
                label="Devolução prevista"
                onChange={(value) => updateField('expected_return_at', value ?? '')}
                presentation="native"
                value={(form.expected_return_at || undefined) as ISODateTimeString | undefined}
              />
              <EntitySelect
                isRequired
                label="Filial de retirada"
                onChange={(value) => updateField('pickup_branch_id', value)}
                options={branchOptions}
                placeholder="Selecione a filial"
                value={form.pickup_branch_id}
              />
              <EntitySelect
                isRequired
                label="Filial de devolução"
                onChange={(value) => updateField('return_branch_id', value)}
                options={branchOptions}
                placeholder="Selecione a filial"
                value={form.return_branch_id}
              />
              <EntitySelect
                isOptional
                label="Seguro (opcional)"
                onChange={(value) => updateField('insurance_id', value)}
                options={insuranceOptions}
                placeholder="Sem seguro"
                value={form.insurance_id}
              />
            </Grid>
            <HStack className="form-actions">
              <Button
                isDisabled={isSubmitting}
                label="Consultar cotação"
                type="submit"
              />
            </HStack>
          </VStack>
        </form>
      )}

      {error && <Feedback role="alert" tone="error">{error}</Feedback>}
      {message && <Feedback role="status" tone="success">{message}</Feedback>}

      {quote && (
        <Card aria-label="Resumo da cotação" padding={4} variant="muted" width="100%">
          <VStack gap={3}>
            <Heading level={2}>Condições da reserva</Heading>
            <VStack as="dl" gap={2}>
              <HStack as="div" justify="between">
                <dt>Diária</dt>
                <dd>{formatCurrency(quote.daily_rate)}</dd>
              </HStack>
              <HStack as="div" justify="between">
                <dt>Primeiro dia</dt>
                <dd>{formatCurrency(quote.first_day_amount)}</dd>
              </HStack>
              <HStack as="div" className="quote-total" justify="between">
                <dt>Total</dt>
                <dd>{formatCurrency(quote.quoted_total)}</dd>
              </HStack>
            </VStack>
            <HStack className="form-actions">
              <Button
                isDisabled={isSubmitting}
                label="Confirmar reserva"
                onClick={handleConfirm}
              />
            </HStack>
          </VStack>
        </Card>
      )}
    </Page>
  )
}