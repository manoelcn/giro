export const RENTAL_STATUS_LABELS: Record<string, string> = {
  RESERVED: 'Reservada',
  PICKED_UP: 'Em andamento',
  OVERDUE: 'Atrasada',
  RETURNED: 'Devolvida',
  COMPLETED: 'Finalizada',
  CANCELED: 'Cancelada',
}

export const RESERVATION_STATUS_LABELS: Record<string, string> = {
  CONFIRMED: 'Confirmada',
  CANCELED: 'Cancelada',
  FULFILLED: 'Realizada',
}

export function rentalStatusLabel(status: string): string {
  return RENTAL_STATUS_LABELS[status] ?? status
}

export function reservationStatusLabel(status: string): string {
  return RESERVATION_STATUS_LABELS[status] ?? status
}

export function formatRentalStatusOrPending(status: string | null | undefined): string {
  if (!status) {
    return 'Ainda não iniciada'
  }
  return rentalStatusLabel(status)
}