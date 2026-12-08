import { describe, expect, it } from 'vitest'
import {
  AmbiguousGlossaryTermError,
  defineGlossaryTerm,
  DuplicateGlossaryTermError,
  editGlossaryTerm,
  EmptyGlossaryDefinitionError,
  EmptyGlossaryTermError,
  findGlossaryTerm,
  parseAliases,
  sortGlossaryTerms,
  UnknownGlossaryTermError,
  type GlossaryTerm,
} from './glossary'

const time = '2026-03-14T09:30:00.000Z'

const taxNumber: GlossaryTerm = {
  slug: 'tax-number',
  term: 'Tax number',
  scope: undefined,
  aliases: ['tax numbers', 'VAT ID'],
  definition: 'The registration number shown at the top right of an invoice.',
  time,
}

const csvTerm: GlossaryTerm = {
  slug: 'csv',
  term: 'CSV',
  scope: undefined,
  aliases: [],
  definition: 'Comma-separated values file exported each night.',
  time,
}

const invoiceTimeout: GlossaryTerm = {
  slug: 'invoice-template--timeout',
  term: 'Timeout',
  scope: 'pages/invoice-template.md',
  aliases: ['timeouts'],
  definition: 'Maximum render duration for an invoice template.',
  time,
}

const retryTimeout: GlossaryTerm = {
  slug: 'retry-limit--timeout',
  term: 'Timeout',
  scope: 'pages/retry-limit.md',
  aliases: [],
  definition: 'When a shop storage connection closes without answering.',
  time,
}

describe('parseAliases', () => {
  it('returns an empty list when aliases are undefined', () => {
    expect(parseAliases(undefined)).toStrictEqual([])
  })

  it('splits on commas, trims whitespace, drops empty entries and deduplicates case-insensitively', () => {
    expect(parseAliases(' tax numbers, , VAT ID , Tax Numbers ')).toStrictEqual([
      'tax numbers',
      'VAT ID',
    ])
  })
})

describe('defineGlossaryTerm', () => {
  it('trims the term and definition, computes a slug and filters aliases matching the term', () => {
    expect(
      defineGlossaryTerm([], {
        term: '  Tax number  ',
        aliases: [' tax numbers ', 'Tax Number', '', 'VAT ID', 'vat id'],
        definition: '\nThe registration number shown at the top right.\n',
        time,
      }),
    ).toStrictEqual({
      slug: 'tax-number',
      term: 'Tax number',
      scope: undefined,
      aliases: ['tax numbers', 'VAT ID'],
      definition: 'The registration number shown at the top right.',
      time,
    })
  })

  it('namespaces the slug with the page and allows the same term in different scopes', () => {
    const first = defineGlossaryTerm([], {
      term: 'Timeout',
      scope: 'pages/invoice-template.md',
      aliases: ['timeouts'],
      definition: 'Invoice render limit.',
      time,
    })
    const second = defineGlossaryTerm([first], {
      term: 'Timeout',
      scope: 'pages/retry-limit.md',
      aliases: [],
      definition: 'Storage wait limit.',
      time,
    })

    expect(first.slug).toBe('invoice-template--timeout')
    expect(first.scope).toBe('pages/invoice-template.md')
    expect(second.slug).toBe('retry-limit--timeout')
  })

  it('throws EmptyGlossaryTermError when the term is empty or produces an empty slug', () => {
    expect(() =>
      defineGlossaryTerm([], { term: '   ', aliases: [], definition: 'Meaning', time }),
    ).toThrow(EmptyGlossaryTermError)
    expect(() =>
      defineGlossaryTerm([], { term: '---', aliases: [], definition: 'Meaning', time }),
    ).toThrow('The glossary term is empty. Write the term to define.')
  })

  it('throws EmptyGlossaryDefinitionError when the definition is empty', () => {
    const define = () =>
      defineGlossaryTerm([], { term: 'CSV', aliases: [], definition: ' \n ', time })

    expect(define).toThrow(EmptyGlossaryDefinitionError)
    expect(define).toThrow('The glossary definition is empty. Write the definition of the term.')
  })

  it('throws DuplicateGlossaryTermError when the slug or case-insensitive term already exists', () => {
    const duplicate = () =>
      defineGlossaryTerm([taxNumber], {
        term: 'Tax Number',
        aliases: [],
        definition: 'Another definition.',
        time,
      })

    expect(duplicate).toThrow(DuplicateGlossaryTermError)
    expect(duplicate).toThrow(
      '"Tax Number" is already in the glossary as "Tax number" (tax-number). Use glossary edit to update it.',
    )
    expect(() =>
      defineGlossaryTerm([retryTimeout], {
        term: 'timeout',
        scope: 'pages/retry-limit.md',
        aliases: [],
        definition: 'Duplicate scoped.',
        time,
      }),
    ).toThrow(
      '"timeout" is already in the glossary in pages/retry-limit.md as "Timeout" (retry-limit--timeout). Use glossary edit to update it.',
    )
  })
})

describe('findGlossaryTerm', () => {
  it('finds a term by slug or by case-insensitive term name', () => {
    expect(findGlossaryTerm([taxNumber, csvTerm, retryTimeout], 'tax-number')).toBe(taxNumber)
    expect(findGlossaryTerm([taxNumber, csvTerm, retryTimeout], ' csv ')).toBe(csvTerm)
    expect(findGlossaryTerm([invoiceTimeout, retryTimeout], 'retry-limit--timeout')).toBe(
      retryTimeout,
    )
    expect(
      findGlossaryTerm([invoiceTimeout, retryTimeout], 'timeout', 'pages/retry-limit.md'),
    ).toBe(retryTimeout)
  })

  it('throws AmbiguousGlossaryTermError when more than one scope defines the same term', () => {
    const find = () => findGlossaryTerm([invoiceTimeout, retryTimeout], 'Timeout')

    expect(find).toThrow(AmbiguousGlossaryTermError)
    expect(find).toThrow(
      '"Timeout" is defined in more than one scope (invoice-template--timeout, retry-limit--timeout). Pass --page <page> or use the slug.',
    )
  })

  it('throws UnknownGlossaryTermError listing existing terms when the term is missing', () => {
    const find = () => findGlossaryTerm([taxNumber, csvTerm], 'timeout')

    expect(find).toThrow(UnknownGlossaryTermError)
    expect(find).toThrow(
      'There isn\'t any glossary term "timeout". The terms in the glossary are Tax number, CSV.',
    )
    expect(() => findGlossaryTerm([retryTimeout], 'missing', 'pages/retry-limit.md')).toThrow(
      'There isn\'t any glossary term "missing". The terms in pages/retry-limit.md are Timeout.',
    )
  })

  it('throws UnknownGlossaryTermError stating the glossary or scope is empty when there are no matching terms', () => {
    expect(() => findGlossaryTerm([], 'timeout')).toThrow(
      'There isn\'t any glossary term "timeout" because the glossary is empty.',
    )
    expect(() => findGlossaryTerm([csvTerm], 'timeout', 'pages/retry-limit.md')).toThrow(
      'There isn\'t any glossary term "timeout" because pages/retry-limit.md has no glossary terms yet.',
    )
  })
})

describe('editGlossaryTerm', () => {
  it('updates the trimmed definition and preserves existing aliases when aliases are omitted', () => {
    expect(
      editGlossaryTerm([taxNumber], 'tax-number', {
        definition: ' Updated definition. ',
      }),
    ).toStrictEqual({
      ...taxNumber,
      definition: 'Updated definition.',
    })
  })

  it('replaces aliases when provided and filters duplicates or matches with the term', () => {
    expect(
      editGlossaryTerm([taxNumber], 'Tax number', {
        definition: 'Updated definition.',
        aliases: ['tax number', ' TIN ', 'tin'],
      }),
    ).toStrictEqual({
      ...taxNumber,
      definition: 'Updated definition.',
      aliases: ['TIN'],
    })
  })

  it('updates a scoped term when given its page scope', () => {
    expect(
      editGlossaryTerm(
        [invoiceTimeout, retryTimeout],
        'timeout',
        { definition: 'Updated retry wait.' },
        'pages/retry-limit.md',
      ),
    ).toStrictEqual({
      ...retryTimeout,
      definition: 'Updated retry wait.',
    })
  })

  it('throws EmptyGlossaryDefinitionError when the new definition is empty', () => {
    expect(() => editGlossaryTerm([taxNumber], 'tax-number', { definition: '  ' })).toThrow(
      EmptyGlossaryDefinitionError,
    )
  })

  it('throws UnknownGlossaryTermError when the query does not match any term', () => {
    expect(() => editGlossaryTerm([taxNumber], 'missing', { definition: 'Definition' })).toThrow(
      UnknownGlossaryTermError,
    )
  })
})

describe('sortGlossaryTerms', () => {
  it('returns a copy sorted alphabetically by term then scope without mutating the input array', () => {
    const padWideTimeout: GlossaryTerm = {
      slug: 'timeout',
      term: 'Timeout',
      scope: undefined,
      aliases: [],
      definition: 'General timeout.',
      time,
    }
    const input = [taxNumber, retryTimeout, padWideTimeout, invoiceTimeout, csvTerm]
    expect(sortGlossaryTerms(input)).toStrictEqual([
      csvTerm,
      taxNumber,
      padWideTimeout,
      invoiceTimeout,
      retryTimeout,
    ])
    expect(input).toStrictEqual([taxNumber, retryTimeout, padWideTimeout, invoiceTimeout, csvTerm])
  })
})
