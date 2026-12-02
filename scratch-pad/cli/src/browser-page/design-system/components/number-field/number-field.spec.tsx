import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { NumberField } from './number-field'

class MissingFieldError extends Error {}

class MissingNumberError extends Error {}

function field(name: string): HTMLInputElement {
  const input = screen.getByRole('spinbutton', { name })
  if (!(input instanceof HTMLInputElement)) {
    throw new MissingFieldError('The field of a number is not an input.')
  }
  return input
}

// The number that the field gave to the page after Nick typed it, and the text that he sees.
async function typed(text: string): Promise<{ days: number; shown: string }> {
  const onChange = vi.fn()
  render(<NumberField label="Days" value={7} onChange={onChange} />)
  await userEvent.clear(field('Days'))
  await userEvent.type(field('Days'), text)
  const [last] = onChange.mock.calls[onChange.mock.calls.length - 1] ?? []
  if (last === undefined) {
    throw new MissingNumberError('The field never gave a number to the page.')
  }
  return { days: last, shown: field('Days').value }
}

describe('NumberField', () => {
  it('holds the number that the page gave it in a field that Nick can type in', () => {
    render(<NumberField label="Show the pads of the last" value={7} onChange={() => undefined} />)

    expect(field('Show the pads of the last').getAttribute('type')).toBe('number')
    expect(field('Show the pads of the last').value).toBe('7')
  })

  it('says that the number is a number of days', () => {
    render(<NumberField label="Days" value={7} onChange={() => undefined} />)

    expect(screen.getByText('days')).toBeDefined()
  })

  it('gives a whole number to the page as it is', async () => {
    expect(await typed('12')).toStrictEqual({ days: 12, shown: '12' })
  })

  it('never takes a number below one day', async () => {
    expect(await typed('0')).toStrictEqual({ days: 1, shown: '0' })
  })

  it('never takes a number above the longest filter', async () => {
    expect(await typed('400')).toStrictEqual({ days: 365, shown: '400' })
  })

  it('keeps the number that the page has while Nick types a number with a fraction', async () => {
    expect(await typed('2.5')).toStrictEqual({ days: 7, shown: '2.5' })
  })
})
