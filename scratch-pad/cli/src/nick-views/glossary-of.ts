import { sortGlossaryTerms } from '../glossary/glossary'
import { type PageLink } from '../rendered-page/page-links'
import { renderDetails } from '../rendered-page/rendered-page'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'

interface GlossaryTermOnTab {
  readonly slug: string
  readonly term: string
  readonly scope: string | undefined
  readonly aliases: readonly string[]
  readonly definition: string
  readonly html: string
  readonly links: readonly PageLink[]
  readonly time: string
}

interface GlossaryTab {
  readonly terms: readonly GlossaryTermOnTab[]
}

export function glossaryOf(folder: ScratchPadFolder): GlossaryTab {
  const terms = sortGlossaryTerms(folder.read((pad) => pad.readGlossaryTerms()))
  return {
    terms: terms.map((entry) => {
      const rendered = renderDetails({
        page: 'pages/index.md',
        markdown: entry.definition,
        readCustomFile: (file) => folder.readCustomFile(file),
      })
      return {
        slug: entry.slug,
        term: entry.term,
        scope: entry.scope,
        aliases: entry.aliases,
        definition: entry.definition,
        html: rendered.html,
        links: rendered.links,
        time: entry.time,
      }
    }),
  }
}
