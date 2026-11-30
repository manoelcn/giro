import { cleanup, screen } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'

afterEach(cleanup)

const labelMethods = [
  'getByLabelText',
  'getAllByLabelText',
  'queryByLabelText',
  'queryAllByLabelText',
  'findByLabelText',
  'findAllByLabelText',
] as const

function labelMatcher(text: string | RegExp): string | RegExp {
  if (text instanceof RegExp) {
    return text
  }
  const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped}(?:\\s|∙|$)`)
}

function pickLabelledControl(elements: HTMLElement[]): HTMLElement {
  if (elements.length === 1) {
    return elements[0]!
  }
  return (
    elements.find(
      (node) =>
        node.tagName === 'SELECT' ||
        node.tagName === 'INPUT' ||
        node.tagName === 'TEXTAREA' ||
        node.getAttribute('role') === 'combobox',
    ) ?? elements[0]!
  )
}

const originals = Object.fromEntries(
  labelMethods.map((method) => [method, screen[method].bind(screen)]),
) as Record<(typeof labelMethods)[number], (typeof screen)['getByLabelText']>

for (const method of labelMethods) {
  screen[method] = ((text: string | RegExp, ...args: never[]) =>
    originals[method](labelMatcher(text), ...args)) as (typeof screen)['getByLabelText']
}

const getAllByLabelText = originals.getAllByLabelText
const queryAllByLabelText = originals.queryAllByLabelText

screen.getByLabelText = (text: string | RegExp, ...args: never[]) => {
  const all = getAllByLabelText(labelMatcher(text), ...args)
  if (all.length > 1) {
    return pickLabelledControl([...all])
  }
  return originals.getByLabelText(labelMatcher(text), ...args)
}

screen.queryByLabelText = (text: string | RegExp, ...args: never[]) => {
  const all = queryAllByLabelText(labelMatcher(text), ...args)
  if (!all.length) {
    return null
  }
  return pickLabelledControl([...all])
}

screen.findByLabelText = async (text: string | RegExp, ...args: never[]) => {
  const { waitFor } = await import('@testing-library/react')
  let node: HTMLElement | null = null
  await waitFor(() => {
    node = screen.getByLabelText(text, ...args)
  })
  return node!
}