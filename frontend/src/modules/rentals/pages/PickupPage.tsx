import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Grid } from '@astryxdesign/core/Grid'
import { HStack } from '@astryxdesign/core/HStack'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import { listInspections } from '../../fleet/api/fleet'
import { EntitySelect } from '../../../shared/ui/EntitySelect'
import { pickUpRental } from '../api/rentals'
import { Feedback, Page } from '../../../shared/ui/Page'

interface PickupPageProps {
  rentalId: string
}

export function PickupPage({ rentalId }: PickupPageProps) {
  const [inspectionId, setInspectionId] = useState('')
  const [inspections, setInspections] = useState<
    Awaited<ReturnType<typeof listInspections>>['results']
  >([])
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    listInspections(rentalId)
      .then((result) => {
        if (active) {
          setInspections(
            result.results.filter((inspection) => inspection.inspection_type === 'EXIT'),
          )
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : 'Não foi possível carregar as vistorias.',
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    setIsSubmitting(true)
    try {
      await pickUpRental(rentalId, Number(inspectionId))
      setMessage('Retirada registrada.')
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Não foi possível registrar a retirada.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="A retirada exige cliente elegível, vistoria de saída registrada e caução mínima paga."
      eyebrow={`Locação #${rentalId}`}
      title="Retirada do veículo"
    >
      <a
        className="fleet-action-link"
        href={`/fleet/inspections?rentalId=${encodeURIComponent(rentalId)}&type=EXIT`}
      >
        Registrar vistoria de saída
      </a>
      <form onSubmit={handleSubmit}>
        <VStack gap={4}>
          <Grid columns={{ minWidth: 240, max: 2 }} gap={4}>
            {isLoading ? (
              <Text as="p" role="status">
                Carregando vistorias...
              </Text>
            ) : (
              <EntitySelect
                isRequired
                label="Vistoria de saída"
                onChange={setInspectionId}
                options={inspectionOptions}
                placeholder="Selecione a vistoria"
                value={inspectionId}
              />
            )}
          </Grid>
          <HStack className="form-actions">
            <Button
              isDisabled={isSubmitting}
              label="Confirmar retirada"
              type="submit"
            />
          </HStack>
        </VStack>
      </form>
      {error && <Feedback role="alert" tone="error">{error}</Feedback>}
      {message && <Feedback role="status" tone="success">{message}</Feedback>}
    </Page>
  )
}
