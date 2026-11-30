import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Grid } from '@astryxdesign/core/Grid'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { Card } from '@astryxdesign/core/Card'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import { listBranches, listInspections } from '../../fleet/api/fleet'
import { EntitySelect } from '../../../shared/ui/EntitySelect'
import {
  finalizeRental,
  returnRental,
  type RentalReturnResult,
} from '../api/rentals'
import { rentalStatusLabel } from '../../../shared/statusLabels'
import { Feedback, Page } from '../../../shared/ui/Page'

interface ReturnPageProps {
  rentalId: string
}

function formatCurrency(value: string): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value))
}

export function ReturnPage({ rentalId }: ReturnPageProps) {
  const [inspectionId, setInspectionId] = useState('')
  const [returnBranchId, setReturnBranchId] = useState('')
  const [inspections, setInspections] = useState<
    Awaited<ReturnType<typeof listInspections>>['results']
  >([])
  const [branches, setBranches] = useState<
    Awaited<ReturnType<typeof listBranches>>['results']
  >([])
  const [result, setResult] = useState<RentalReturnResult | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([listInspections(rentalId), listBranches()])
      .then(([inspectionList, branchList]) => {
        if (active) {
          setInspections(
            inspectionList.results.filter(
              (inspection) => inspection.inspection_type === 'ENTRY',
            ),
          )
          setBranches(branchList.results)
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
          setIsLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [rentalId])

  const inspectionOptions = useMemo(
    () =>
      inspections.map((inspection) => ({
        value: inspection.id,
        label: `Vistoria #${inspection.id} · ${inspection.mileage} km${inspection.has_damage ? ' · com avaria' : ''}`,
      })),
    [inspections],
  )

  const branchOptions = useMemo(
    () =>
      branches.map((branch) => ({
        value: branch.id,
        label: `${branch.name} · ${branch.city}`,
      })),
    [branches],
  )

  async function handleReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setIsSubmitting(true)
    try {
      const returnResult = await returnRental(
        rentalId,
        Number(inspectionId),
        Number(returnBranchId),
      )
      setResult(returnResult)
      setMessage('Devolução registrada.')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível registrar a devolução.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleFinalize() {
    setError('')
    setIsSubmitting(true)
    try {
      await finalizeRental(rentalId)
      setMessage('Locação finalizada.')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível finalizar a locação.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Registre a vistoria de entrada. O saldo considera atraso, avarias e devolução em outra filial."
      eyebrow={`Locação #${rentalId}`}
      title="Devolução e finalização"
    >
      <a
        className="fleet-action-link"
        href={`/fleet/inspections?rentalId=${encodeURIComponent(rentalId)}&type=ENTRY`}
      >
        Registrar vistoria de entrada
      </a>
      <form onSubmit={handleReturn}>
        <VStack gap={4}>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            {isLoading ? (
              <Text as="p" role="status">
                Carregando vistorias...
              </Text>
            ) : (
              <EntitySelect
                isRequired
                label="Vistoria de entrada"
                onChange={setInspectionId}
                options={inspectionOptions}
                placeholder="Selecione a vistoria"
                value={inspectionId}
              />
            )}
            {isLoading ? (
              <Text as="p" role="status">
                Carregando filiais...
              </Text>
            ) : (
              <EntitySelect
                isRequired
                label="Filial de devolução"
                onChange={setReturnBranchId}
                options={branchOptions}
                placeholder="Selecione a filial"
                value={returnBranchId}
              />
            )}
          </Grid>
          <HStack className="form-actions">
            <Button
              isDisabled={isSubmitting}
              label="Registrar devolução"
              type="submit"
            />
          </HStack>
        </VStack>
      </form>

      {error && <Feedback role="alert" tone="error">{error}</Feedback>}
      {message && <Feedback role="status" tone="success">{message}</Feedback>}
      {result && (
        <Card aria-label="Resumo da devolução" padding={4} variant="muted" width="100%">
          <VStack gap={3}>
            <Heading level={2}>Valores da devolução</Heading>
            <VStack as="dl" gap={2}>
              <HStack as="div" justify="between">
                <dt>Dias de atraso</dt>
                <dd>{result.late_day_count}</dd>
              </HStack>
              <HStack as="div" justify="between">
                <dt>Encargos de atraso</dt>
                <dd>{formatCurrency(result.late_charge_amount)}</dd>
              </HStack>
              <HStack as="div" justify="between">
                <dt>Taxa entre filiais</dt>
                <dd>{formatCurrency(result.inter_branch_charge_amount)}</dd>
              </HStack>
              <HStack as="div" justify="between">
                <dt>Danos</dt>
                <dd>{formatCurrency(result.damage_charge_amount)}</dd>
              </HStack>
              <HStack as="div" className="quote-total" justify="between">
                <dt>
                  Saldo devido: {formatCurrency(result.balance_due)}
                </dt>
                <dd>{rentalStatusLabel(result.status)}</dd>
              </HStack>
            </VStack>
            <HStack className="form-actions">
              <Button
                isDisabled={isSubmitting}
                label="Finalizar locação"
                onClick={handleFinalize}
              />
            </HStack>
          </VStack>
        </Card>
      )}
    </Page>
  )
}
