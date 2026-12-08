import {
  defineGlossaryTerm,
  editGlossaryTerm,
  findGlossaryTerm,
  sortGlossaryTerms,
  type GlossaryTerm,
} from '../glossary/glossary'
import {
  glossaryLink,
  linkLines,
  textWithLink,
  withLinksNote,
  type ItemLinks,
} from '../item-links/item-links'
import { findPage } from '../pages/page-markdown'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'

function resolveScope(
  folder: ScratchPadFolder,
  requestedPage: string | undefined,
): string | undefined {
  return requestedPage === undefined
    ? undefined
    : findPage(folder.pages(), requestedPage, folder.name)
}

function glossaryLine(entry: GlossaryTerm, links: ItemLinks): string[] {
  const scopeText = entry.scope === undefined ? '' : ` (${entry.scope})`
  const aliases = entry.aliases.length === 0 ? '' : ` (aliases: ${entry.aliases.join(', ')})`
  return [
    `${entry.term} [${entry.slug}]${scopeText}${aliases}`,
    ...linkLines(glossaryLink(links, entry.slug), '  '),
  ]
}

export function listGlossaryTerms(
  folder: ScratchPadFolder,
  links: ItemLinks,
  requestedPage?: string,
): string {
  const scope = resolveScope(folder, requestedPage)
  const all = sortGlossaryTerms(folder.read((pad) => pad.readGlossaryTerms()))
  const terms = scope === undefined ? all : all.filter((entry) => entry.scope === scope)
  if (terms.length === 0) {
    return textWithLink(
      links,
      scope === undefined
        ? "There aren't any glossary terms yet."
        : `There aren't any glossary terms for ${scope} yet.`,
      glossaryLink(links),
    )
  }
  return withLinksNote(links, terms.flatMap((entry) => glossaryLine(entry, links)).join('\n'))
}

export function addGlossaryTerm(
  folder: ScratchPadFolder,
  term: string,
  definition: string,
  aliases: readonly string[],
  links: ItemLinks,
  requestedPage?: string,
): string {
  const scope = resolveScope(folder, requestedPage)
  const time = new Date().toISOString()
  const saved = folder.change((pad) => {
    const entry = defineGlossaryTerm(pad.readGlossaryTerms(), {
      term,
      scope,
      aliases,
      definition,
      time,
    })
    pad.saveGlossaryTerm(entry)
    pad.appendEvent({ time, kind: 'glossary-term-added', by: 'agent', item: entry.slug })
    return entry
  })
  return textWithLink(
    links,
    `${saved.term} is added to the glossary`,
    glossaryLink(links, saved.slug),
  )
}

export function editGlossaryTermInPad(
  folder: ScratchPadFolder,
  query: string,
  definition: string,
  aliases: readonly string[] | undefined,
  links: ItemLinks,
  requestedPage?: string,
): string {
  const scope = resolveScope(folder, requestedPage)
  const time = new Date().toISOString()
  const updated = folder.change((pad) => {
    const entry = editGlossaryTerm(pad.readGlossaryTerms(), query, { definition, aliases }, scope)
    pad.updateGlossaryTerm(entry)
    pad.appendEvent({ time, kind: 'glossary-term-edited', by: 'agent', item: entry.slug })
    return entry
  })
  return textWithLink(
    links,
    `${updated.term} is updated in the glossary`,
    glossaryLink(links, updated.slug),
  )
}

export function deleteGlossaryTermFromPad(
  folder: ScratchPadFolder,
  query: string,
  links: ItemLinks,
  requestedPage?: string,
): string {
  const scope = resolveScope(folder, requestedPage)
  const time = new Date().toISOString()
  const deleted = folder.change((pad) => {
    const found = findGlossaryTerm(pad.readGlossaryTerms(), query, scope)
    pad.deleteGlossaryTerm(found.slug)
    pad.appendEvent({ time, kind: 'glossary-term-deleted', by: 'agent', item: found.slug })
    return found
  })
  return textWithLink(links, `${deleted.term} is deleted from the glossary`, glossaryLink(links))
}
