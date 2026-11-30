export function toNumberValue(value: string): number | undefined {
  if (value.trim() === '') {
    return undefined
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

export function fromNumberValue(value: number): string {
  return String(value)
}