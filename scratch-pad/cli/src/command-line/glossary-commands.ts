import {
  addGlossaryTerm,
  deleteGlossaryTermFromPad,
  editGlossaryTermInPad,
  listGlossaryTerms,
} from '../agent-commands/glossary-commands'
import { parseAliases } from '../glossary/glossary'
import { linksOf, type CommandInput, type ScratchPadCommand } from './command-input'
import { restOfWords } from './command-words'

const scopeOptions = ['pad', 'page'] as const
const editOptions = ['pad', 'page', 'definition', 'aliases'] as const

export const glossaryCommands: ReadonlyArray<readonly [string, ScratchPadCommand]> = [
  [
    'glossary',
    {
      usage: 'glossary [--page <page>]',
      summary: 'list the glossary terms with their slugs, scopes, aliases and links',
      options: scopeOptions,
      run: async (input: CommandInput) => {
        const folder = input.folder()
        return listGlossaryTerms(folder, await linksOf(input, folder), input.options.page)
      },
    },
  ],
  [
    'glossary add',
    {
      usage: 'glossary add <term> [--page <page>] [--definition <text>] [--aliases <list>]',
      summary:
        'define a concept in the glossary (pad-wide by default, or scoped to --page; the Markdown definition comes from --definition or standard input)',
      options: editOptions,
      run: async (input: CommandInput) => {
        const folder = input.folder()
        const term = restOfWords(input.words, 0, 'term', input.usage)
        const definition = input.options.definition ?? (await input.readStandardInput())
        const aliases = parseAliases(input.options.aliases)
        return addGlossaryTerm(
          folder,
          term,
          definition,
          aliases,
          await linksOf(input, folder),
          input.options.page,
        )
      },
    },
  ],
  [
    'glossary edit',
    {
      usage: 'glossary edit <term> [--page <page>] [--definition <text>] [--aliases <list>]',
      summary:
        'update the definition and optional aliases of a glossary term (from --definition or standard input)',
      options: editOptions,
      run: async (input: CommandInput) => {
        const folder = input.folder()
        const query = restOfWords(input.words, 0, 'term', input.usage)
        const definition = input.options.definition ?? (await input.readStandardInput())
        const aliases =
          input.options.aliases === undefined ? undefined : parseAliases(input.options.aliases)
        return editGlossaryTermInPad(
          folder,
          query,
          definition,
          aliases,
          await linksOf(input, folder),
          input.options.page,
        )
      },
    },
  ],
  [
    'glossary delete',
    {
      usage: 'glossary delete <term> [--page <page>]',
      summary: 'delete a term from the glossary',
      options: scopeOptions,
      run: async (input: CommandInput) => {
        const folder = input.folder()
        const query = restOfWords(input.words, 0, 'term', input.usage)
        return deleteGlossaryTermFromPad(
          folder,
          query,
          await linksOf(input, folder),
          input.options.page,
        )
      },
    },
  ],
]
