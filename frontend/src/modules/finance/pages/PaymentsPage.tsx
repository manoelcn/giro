import { useCallback, useState, type FormEvent } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { Field } from '@astryxdesign/core/Field'
import { Grid } from '@astryxdesign/core/Grid'
import { HStack } from '@astryxdesign/core/HStack'
import { Table, type TableColumn } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'

import { Feedback, Page } from '../../../shared/ui/Page'
import { describeError, formatDateTime, formatMoney } from '../../../shared/format'
import {
  PAYMENT_METHODS,
  getStatement,
  listPayments,
  registerPayment,
  type Debt,
  type Payment,
  type PaymentMethod,
  type RentalStatement,
} from '../api/finance'

const debtColumns: TableColumn<Debt>[] = [
  { key: 'description', header: 'Descrição' },
  { key: 'amount', header: 'Valor', renderCell: (debt) => formatMoney(debt.amount) },
  { key: 'amount_paid', header: 'Pago', renderCell: (debt) => formatMoney(debt.amount_paid) },
  { key: 'outstanding', header: 'Em aberto', renderCell: (debt) => formatMoney(debt.outstanding) },
]

const paymentColumns: TableColumn<Payment>[] = [
  { key: 'created_at', header: 'Data', renderCell: (p) => formatDateTime(p.created_at) },
  { key: 'amount', header: 'Valor', renderCell: (p) => formatMoney(p.amount) },
  { key: 'method_label', header: 'Forma' },
  { key: 'is_deposit', header: 'Tipo', renderCell: (p) => (p.is_deposit ? 'Caução' : 'Pagamento') },
]

export function PaymentsPage() {
  const [rentalInput, setRentalInput] = useState('')
  const [rentalId, setRentalId] = useState<number | null>(null)
  const [statement, setStatement] = useState<RentalStatement | null>(null)
  const [payments, setPayments] = useState<Payment[]>([])
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('PIX')
  const [isDeposit, setIsDeposit] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const load = useCallback(async (id: number) => {
    const [loadedStatement, loadedPayments] = await Promise.all([
      getStatement(id),
      listPayments(id),
    ])
    setStatement(loadedStatement)
    setPayments(loadedPayments.results)
  }, [])

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setMessage('')
    const id = Number(rentalInput)
    setRentalId(id)
    try {
      await load(id)
    } catch (requestError) {
      setStatement(null)
      setPayments([])
      setError(describeError(requestError, 'Não foi possível carregar a locação.'))
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (rentalId === null) {
      return
    }
    setError('')
    setMessage('')
    setIsSubmitting(true)
    try {
      await registerPayment({ rental_id: rentalId, amount, method, is_deposit: isDeposit })
      setMessage(isDeposit ? 'Caução registrada.' : 'Pagamento registrado.')
      setAmount('')
      await load(rentalId)
    } catch (requestError) {
      setError(describeError(requestError, 'Não foi possível registrar o pagamento.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Page
      description="Consulte o saldo de uma locação e registre pagamentos ou caução."
      eyebrow="Financeiro"
      title="Pagamentos"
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

      <form onSubmit={handleSearch}>
        <HStack gap={3} vAlign="end">
          <Field inputID="payments-rental" label="Número da locação">
            <input
              className="native-control"
              id="payments-rental"
              min={1}
              required
              type="number"
              value={rentalInput}
              onChange={(event) => setRentalInput(event.target.value)}
            />
          </Field>
          <Button label="Consultar" type="submit" />
        </HStack>
      </form>

      {statement && (
        <VStack gap={4}>
          <Grid columns={{ minWidth: 180, max: 3 }} gap={4}>
            <Text as="p">
              Saldo devedor: <strong>{formatMoney(statement.balance_due)}</strong>
            </Text>
            <Text as="p">Caução retida: {formatMoney(statement.deposit_held)}</Text>
            <Text as="p">Caução disponível: {formatMoney(statement.deposit_available)}</Text>
          </Grid>

          <Table
            columns={debtColumns}
            data={statement.debts}
            emptyState="Nenhuma cobrança em aberto."
            idKey={(debt) => `${debt.kind}-${debt.id}`}
          />

          <form onSubmit={handleSubmit}>
            <VStack gap={4}>
              <Grid columns={{ minWidth: 200, max: 3 }} gap={4}>
                <Field inputID="payment-amount" label="Valor (R$)">
                  <input
                    className="native-control"
                    id="payment-amount"
                    min="0.01"
                    required
                    step="0.01"
                    type="number"
                    value={amount}
                    onChange={(event) => setAmount(event.target.value)}
                  />
                </Field>
                <Field inputID="payment-method" label="Forma de pagamento">
                  <select
                    className="native-control"
                    id="payment-method"
                    value={method}
                    onChange={(event) => setMethod(event.target.value as PaymentMethod)}
                  >
                    {PAYMENT_METHODS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <CheckboxInput
                  description="Valor retido como garantia, não quita dívidas."
                  label="É caução"
                  value={isDeposit}
                  onChange={(checked) => setIsDeposit(checked)}
                />
              </Grid>
              <HStack className="form-actions" gap={3}>
                <Button
                  isDisabled={isSubmitting}
                  label={isDeposit ? 'Registrar caução' : 'Registrar pagamento'}
                  type="submit"
                />
              </HStack>
            </VStack>
          </form>

          <Table
            columns={paymentColumns}
            data={payments}
            emptyState="Nenhum pagamento registrado."
            idKey="id"
          />
        </VStack>
      )}
    </Page>
  )
}
