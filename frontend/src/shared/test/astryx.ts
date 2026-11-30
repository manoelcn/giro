import { screen } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'

type User = ReturnType<typeof userEvent.setup>

function typeaheadText(option: string | RegExp): string {
  if (typeof option === 'string') {
    return option
  }
  return option.source.replace(/^\^/, '').replace(/\$$/, '')
}

function getLabelControl(label: string | RegExp): HTMLElement {
  const candidates = screen.getAllByLabelText(label)
  if (candidates.length === 1) {
    return candidates[0]!
  }
  const preferred = candidates.find(
    (node) =>
      node.tagName === 'SELECT' ||
      node.tagName === 'INPUT' ||
      node.tagName === 'TEXTAREA' ||
      node.getAttribute('role') === 'combobox',
  )
  return preferred ?? candidates[0]!
}

export async function chooseSelector(
  user: User,
  label: string | RegExp,
  option: string | RegExp,
) {
  const control = getLabelControl(label)
  if (control.tagName === 'SELECT') {
    const needle = typeaheadText(option)
    const match = [...control.querySelectorAll('option')].find((node) =>
      node.textContent?.match(option instanceof RegExp ? option : new RegExp(needle, 'i')),
    )
    if (match instanceof HTMLOptionElement) {
      await user.selectOptions(control, match.value)
    } else {
      await user.selectOptions(control, needle)
    }
    return
  }
  await user.click(control)
  await user.keyboard(typeaheadText(option))
}

export async function openSelector(user: User, label: string | RegExp) {
  const control = getLabelControl(label)
  await user.click(control)
  try {
    await screen.findByRole('listbox')
  } catch {
    await user.keyboard(' ')
  }
}