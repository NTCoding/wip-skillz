import { ScratchPadError } from '../scratch-pad-error'
import { slugOf } from '../slug'

export interface GlossaryTerm {
  readonly slug: string
  readonly term: string
  readonly scope: string | undefined
  readonly aliases: readonly string[]
  readonly definition: string
  readonly time: string
}

interface NewGlossaryTerm {
  readonly term: string
  readonly scope?: string | undefined
  readonly aliases: readonly string[]
  readonly definition: string
  readonly time: string
}

interface GlossaryTermEdit {
  readonly definition: string
  readonly aliases?: readonly string[] | undefined
}

export class EmptyGlossaryTermError extends ScratchPadError {
  constructor() {
    super('The glossary term is empty. Write the term to define.')
  }
}

export class EmptyGlossaryDefinitionError extends ScratchPadError {
  constructor() {
    super('The glossary definition is empty. Write the definition of the term.')
  }
}

export class DuplicateGlossaryTermError extends ScratchPadError {
  constructor(term: string, existing: GlossaryTerm) {
    const place = existing.scope === undefined ? '' : ` in ${existing.scope}`
    super(
      `"${term}" is already in the glossary${place} as "${existing.term}" (${existing.slug}). Use glossary edit to update it.`,
    )
  }
}

export class AmbiguousGlossaryTermError extends ScratchPadError {
  constructor(query: string, matches: readonly GlossaryTerm[]) {
    super(
      `"${query}" is defined in more than one scope (${matches.map((entry) => entry.slug).join(', ')}). Pass --page <page> or use the slug.`,
    )
  }
}

function emptyGlossaryMessage(query: string, scope: string | undefined): string {
  return scope === undefined
    ? `There isn't any glossary term "${query}" because the glossary is empty.`
    : `There isn't any glossary term "${query}" because ${scope} has no glossary terms yet.`
}

export class UnknownGlossaryTermError extends ScratchPadError {
  constructor(query: string, terms: readonly GlossaryTerm[], scope?: string) {
    const location = scope ?? 'the glossary'
    super(
      terms.length === 0
        ? emptyGlossaryMessage(query, scope)
        : `There isn't any glossary term "${query}". The terms in ${location} are ${terms.map((entry) => entry.term).join(', ')}.`,
    )
  }
}

export function parseAliases(raw: string | undefined): string[] {
  if (raw === undefined) {
    return []
  }
  return deduplicateCaseInsensitive(
    raw
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part !== ''),
  )
}

function deduplicateCaseInsensitive(values: readonly string[]): string[] {
  const seen = new Set<string>()
  return values.filter((value) => {
    const key = value.toLowerCase()
    if (seen.has(key)) {
      return false
    }
    seen.add(key)
    return true
  })
}

function checkedAliases(aliases: readonly string[], term: string): string[] {
  const lowerTerm = term.toLowerCase()
  return deduplicateCaseInsensitive(
    aliases.map((alias) => alias.trim()).filter((alias) => alias !== ''),
  ).filter((alias) => alias.toLowerCase() !== lowerTerm)
}

function checkedDefinition(raw: string): string {
  const definition = raw.trim()
  if (definition === '') {
    throw new EmptyGlossaryDefinitionError()
  }
  return definition
}

function glossarySlugOf(termSlug: string, scope: string | undefined): string {
  if (scope === undefined) {
    return termSlug
  }
  const pageSlug = slugOf(scope.replace(/^pages\//, '').replace(/\.md$/, ''))
  return `${pageSlug}--${termSlug}`
}

export function defineGlossaryTerm(
  existing: readonly GlossaryTerm[],
  input: NewGlossaryTerm,
): GlossaryTerm {
  const term = input.term.trim()
  const termSlug = slugOf(term)
  if (term === '' || termSlug === '') {
    throw new EmptyGlossaryTermError()
  }
  const definition = checkedDefinition(input.definition)
  const slug = glossarySlugOf(termSlug, input.scope)
  const duplicate = existing.find((entry) => entry.slug === slug)
  if (duplicate !== undefined) {
    throw new DuplicateGlossaryTermError(term, duplicate)
  }
  return {
    slug,
    term,
    scope: input.scope,
    aliases: checkedAliases(input.aliases, term),
    definition,
    time: input.time,
  }
}

function findUnscopedGlossaryTerm(
  terms: readonly GlossaryTerm[],
  trimmed: string,
  lower: string,
): GlossaryTerm {
  const bySlug = terms.find((entry) => entry.slug === lower)
  if (bySlug !== undefined) {
    return bySlug
  }
  const matches = terms.filter((entry) => entry.term.toLowerCase() === lower)
  const [single, second] = matches
  if (single !== undefined && second === undefined) {
    return single
  }
  if (second !== undefined) {
    throw new AmbiguousGlossaryTermError(trimmed, matches)
  }
  throw new UnknownGlossaryTermError(trimmed, terms)
}

export function findGlossaryTerm(
  terms: readonly GlossaryTerm[],
  query: string,
  scope?: string,
): GlossaryTerm {
  const trimmed = query.trim()
  const lower = trimmed.toLowerCase()
  if (scope === undefined) {
    return findUnscopedGlossaryTerm(terms, trimmed, lower)
  }
  const scoped = terms.filter((entry) => entry.scope === scope)
  const found = scoped.find((entry) => entry.slug === lower || entry.term.toLowerCase() === lower)
  if (found === undefined) {
    throw new UnknownGlossaryTermError(trimmed, scoped, scope)
  }
  return found
}

export function editGlossaryTerm(
  terms: readonly GlossaryTerm[],
  query: string,
  edit: GlossaryTermEdit,
  scope?: string,
): GlossaryTerm {
  const found = findGlossaryTerm(terms, query, scope)
  const definition = checkedDefinition(edit.definition)
  const aliases =
    edit.aliases === undefined ? found.aliases : checkedAliases(edit.aliases, found.term)
  return { ...found, definition, aliases }
}

function scopeOrderKey(scope: string | undefined): string {
  return scope === undefined ? '0' : `1:${scope}`
}

export function sortGlossaryTerms(terms: readonly GlossaryTerm[]): GlossaryTerm[] {
  return [...terms].toSorted(
    (first, second) =>
      first.term.localeCompare(second.term, 'en', { sensitivity: 'base' }) ||
      scopeOrderKey(first.scope).localeCompare(scopeOrderKey(second.scope), 'en', {
        sensitivity: 'base',
      }),
  )
}
