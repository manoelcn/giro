import { useEffect, useState, type ComponentProps, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { DateInput } from '@astryxdesign/core/DateInput'
import { Selector } from '@astryxdesign/core/Selector'
import { Grid } from '@astryxdesign/core/Grid'
import { HStack } from '@astryxdesign/core/HStack'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import { Feedback, Page } from '../../../shared/ui/Page'
import { describeError, formatMoney } from '../../../shared/format'
import {
  getBillingReport,
  listBranchOptions,
  type BillingReport,
  type BranchOption,
} from '../api/finance'

const METHOD_LABELS: Record<string, string> = {
  PIX: 'Pix',
  CARD: 'Cartão',
  CASH: 'Dinheiro',
  DEPOSIT: 'Abatido da caução',
}

type DateFieldValue = NonNullable<ComponentProps<typeof DateInput>['value']>

function firstDayOfMonth(): string {
  const today = new Date()
  return new Date(today.getFullYear(), today.getMonth(), 1).toLocaleDateString('sv-SE')
}

function today(): string {
  return new Date().toLocaleDateString('sv-SE')
}

export function BillingPage() {
  const [branches, setBranches] = useState<BranchOption[]>([])
  const [branchId, setBranchId] = useState('')
  const [start, setStart] = useState(firstDayOfMonth)
  const [end, setEnd] = useState(today)
  const [report, setReport] = useState<BillingReport | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listBranchOptions()
      .then((result) => setBranches(result.results))
      .catch(() => setBranches([]))
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      setReport(
        await getBillingReport({
          start,
          end,
          branchId: branchId ? Number(branchId) : undefined,
        }),
      )
    } catch (requestError) {
      setReport(null)
      setError(describeError(requestError, 'Não foi possível gerar o relatório.'))
    }
  }

  return (
    <Page
      description="Receita recebida por filial e período. Caução retida não conta como receita."
      eyebrow="Financeiro"
      title="Faturamento"
    >
      {error && (
        <Feedback role="alert" tone="error">
          {error}
        </Feedback>
      )}
      <form onSubmit={handleSubmit}>
        <VStack gap={4}>
          <Grid columns={{ minWidth: 200, max: 3 }} gap={4}>
            <Selector
              isOptional
              label="Filial"
              onChange={(value) => setBranchId(value ?? '')}
              options={branches.map((branch) => ({
                value: String(branch.id),
                label: branch.name,
              }))}
              placeholder="Todas as filiais"
              value={branchId || undefined}
            />
            <DateInput
              isRequired
              label="De"
              onChange={(value) => setStart(value ?? start)}
              presentation="native"
              value={start as DateFieldValue}
            />
            <DateInput
              isRequired
              label="Até"
              onChange={(value) => setEnd(value ?? end)}
              presentation="native"
              value={end as DateFieldValue}
            />
          </Grid>
          <HStack className="form-actions" gap={3}>
            <Button label="Gerar relatório" type="submit" />
          </HStack>
        </VStack>
      </form>

      {report && (
        <Card aria-label="Resumo do faturamento" padding={4} width="100%">
          <VStack gap={2}>
            <Text as="p" className="quote-total">
              Receita total: {formatMoney(report.revenue_total)} ({report.payment_count} pagamentos)
            </Text>
            {Object.entries(report.revenue_by_method).map(([method, amount]) => (
              <Text as="p" key={method}>
                {METHOD_LABELS[method] ?? method}: {formatMoney(amount)}
              </Text>
            ))}
            <Text as="p" color="secondary">
              Caução recebida no período (não é receita): {formatMoney(report.deposits_held_total)}
            </Text>
          </VStack>
        </Card>
      )}
    </Page>
  )
}
