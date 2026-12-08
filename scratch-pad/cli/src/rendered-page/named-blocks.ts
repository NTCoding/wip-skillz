import { type Token } from 'markdown-it'
import { decisionPageBlockName, type DecisionPage } from '../decision-pages/decision-page'
import {
  questionnairePageBlockName,
  type QuestionnairePage,
} from '../questionnaire-pages/questionnaire-page'
import { agentNoteBlockContent, agentNoteBlockName } from './agent-note-block'
import { decisionBlockContent, type DecisionBlock } from './decision-block'
import { htmlBlockContent, type CustomFileReader } from './html-block'
import { type NamedBlock, type NamedBlockContent } from './named-block'
import { textBlockContent, textBlockName } from './text-block'
import { type Heading } from './page-headings'
import {
  blockBodyParser,
  firstWordOf,
  namedBlockType,
  pageMarkdownParser,
} from './page-markdown-parser'
import { type PageProblem } from './page-problem'
import { linesAttribute, sourceLinesOf } from './source-lines'

const blockNames = [
  'decision',
  decisionPageBlockName,
  questionnairePageBlockName,
  'html',
  agentNoteBlockName,
  textBlockName,
]
const blockList = new Intl.ListFormat('en-GB', { type: 'conjunction' })

interface NamedBlockContext {
  readonly headings: readonly Heading[]
  readonly readCustomFile: CustomFileReader
  // The decision page that the marker block belongs to, or undefined on any other page
  readonly decisionPage: DecisionPage | undefined
  // The questionnaire page that the marker block belongs to, or undefined on any other page
  readonly questionnairePage: QuestionnairePage | undefined
}

export interface HtmlBlockSource {
  readonly line: number
  readonly html: string
}

interface RenderedNamedBlocks {
  readonly decisions: readonly DecisionBlock[]
  readonly htmlBlocks: readonly HtmlBlockSource[]
  readonly problems: readonly PageProblem[]
}

interface RenderedNamedBlock extends NamedBlockContent {
  readonly block: NamedBlock
}

export function renderNamedBlocks(
  tokens: readonly Token[],
  lines: readonly string[],
  context: NamedBlockContext,
): RenderedNamedBlocks {
  const outputs = tokens.flatMap((token) =>
    token.type === namedBlockType && token.map !== null
      ? [renderNamedBlock(token, namedBlockOf(token, token.map, lines), context)]
      : [],
  )
  return {
    decisions: outputs.flatMap((output) =>
      output.decision === undefined ? [] : [output.decision],
    ),
    htmlBlocks: outputs
      .filter((output) => output.block.name === 'html')
      .map((output) => ({ line: output.block.lines.firstLine, html: output.html })),
    problems: outputs.flatMap((output) => output.problems),
  }
}

function namedBlockOf(token: Token, map: [number, number], lines: readonly string[]): NamedBlock {
  const name = firstWordOf(token.info)
  return {
    name,
    options: token.info.slice(name.length).trim(),
    body: token.content,
    closed: token.markup !== '',
    lines: sourceLinesOf(map, lines),
  }
}

function renderNamedBlock(
  token: Token,
  block: NamedBlock,
  context: NamedBlockContext,
): RenderedNamedBlock {
  const content = namedBlockContent(block, context)
  const problems = [
    ...(block.closed
      ? []
      : [
          {
            line: block.lines.firstLine,
            text: `the :::${block.name} block isn't closed with a ::: line`,
          },
        ]),
    ...content.problems,
  ]
  token.type = 'html_block'
  token.content = wrappedHtml(block, content, problems)
  return { ...content, problems, block }
}

function namedBlockContent(block: NamedBlock, context: NamedBlockContext): NamedBlockContent {
  if (block.name === 'decision') {
    const heading = context.headings.findLast((each) => each.line < block.lines.firstLine)
    return decisionBlockContent(block, heading, {
      inline: (markdown) => pageMarkdownParser.renderInline(markdown),
      blocks: (markdown) => blockBodyParser.render(markdown),
    })
  }
  if (block.name === decisionPageBlockName) {
    const { decisionPage } = context
    return {
      className: 'decision-page-marker',
      attributes: [],
      html: '',
      problems: decisionPage?.markerLine === block.lines.firstLine ? decisionPage.problems : [],
      decision: undefined,
    }
  }
  if (block.name === questionnairePageBlockName) {
    const { questionnairePage } = context
    return {
      className: 'questionnaire-page-marker',
      attributes: [],
      html: '',
      problems:
        questionnairePage?.markerLine === block.lines.firstLine ? questionnairePage.problems : [],
      decision: undefined,
    }
  }
  if (block.name === 'html') {
    return htmlBlockContent(block, context.readCustomFile)
  }
  if (block.name === agentNoteBlockName) {
    return agentNoteBlockContent(block)
  }
  if (block.name === textBlockName) {
    return textBlockContent(block)
  }
  return unknownBlockContent(block)
}

function unknownBlockContent(block: NamedBlock): NamedBlockContent {
  const known = blockList.format(blockNames.map((name) => `:::${name}`))
  return {
    className: 'unknown-block',
    attributes: [],
    html: `<pre>${escaped(block.body)}</pre>\n`,
    problems: [
      {
        line: block.lines.firstLine,
        text: `there aren't any blocks called :::${block.name}. The blocks are ${known}`,
      },
    ],
    decision: undefined,
  }
}

function wrappedHtml(
  block: NamedBlock,
  content: NamedBlockContent,
  problems: readonly PageProblem[],
): string {
  const attributes = [
    ['class', content.className],
    ...content.attributes,
    ['data-lines', linesAttribute(block.lines)],
  ]
    .map(([name, value]) => ` ${name}="${escaped(value)}"`)
    .join('')
  const warnings = problems.map(
    (problem) => `<p class="named-block-warning">${escaped(problem.text)}</p>\n`,
  )
  const html =
    content.html === '' || content.html.endsWith('\n') ? content.html : `${content.html}\n`
  return `<div${attributes}>\n${warnings.join('')}${html}</div>\n`
}

function escaped(text: string): string {
  return pageMarkdownParser.utils.escapeHtml(text)
}
