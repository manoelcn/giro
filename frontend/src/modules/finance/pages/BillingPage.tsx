import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { Field } from '@astryxdesign/core/Field'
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
            <Field inputID="billing-branch" label="Filial">
              <select
                className="native-control"
                id="billing-branch"
                value={branchId}
                onChange={(event) => setBranchId(event.target.value)}
              >
                <option value="">Todas as filiais</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field inputID="billing-start" label="De">
              <input
                className="native-control"
                id="billing-start"
                required
                type="date"
                value={start}
                onChange={(event) => setStart(event.target.value)}
              />
            </Field>
            <Field inputID="billing-end" label="Até">
              <input
                className="native-control"
                id="billing-end"
                required
                type="date"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
              />
            </Field>
          </Grid>
          <HStack className="form-actions" gap={3}>
            <Button label="Gerar relatório" type="submit" />
          </HStack>
        </VStack>
      </form>

      {report && (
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
      )}
    </Page>
  )
}
