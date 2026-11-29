import { describe, expect, it } from 'vitest'
import { padNameParts } from './pad-name'

describe('padNameParts', () => {
  it('writes the topic of a folder that starts with a date as a title with a capital letter', () => {
    expect(padNameParts('2026-11-29-invoice-export').title).toBe('Invoice export')
  })

  it('writes the date of a folder that starts with a date as a short date', () => {
    expect(padNameParts('2026-11-29-invoice-export').time).toBe('29 Nov 2026')
  })

  it('reads the date as a local date rather than as a date in UTC', () => {
    expect(padNameParts('2026-01-01-new-year').time).toBe('1 Jan 2026')
  })

  it('writes the whole name as the title when the folder doesn’t start with a date', () => {
    expect(padNameParts('walkthrough-research')).toStrictEqual({
      title: 'walkthrough-research',
      time: undefined,
    })
  })

  it('writes the whole name as the title when the folder starts with a date and nothing else', () => {
    expect(padNameParts('2026-11-29').title).toBe('2026-11-29')
  })
})
