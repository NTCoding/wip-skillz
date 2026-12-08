import { type Token } from 'markdown-it'
import { isQuestionnaireId } from '../items/item-id'
import { type Heading } from '../rendered-page/page-headings'
import { firstWordOf, namedBlockType } from '../rendered-page/page-markdown-parser'
import { type PageProblem } from '../rendered-page/page-problem'
import { headingIdOf } from '../slug'
import {
  isClueLine,
  parseQuestions,
  questionTypes,
  type QuestionnaireQuestion,
  type QuestionType,
} from './questionnaire-question-parser'

export { questionTypes, type QuestionnaireQuestion, type QuestionType }

export const questionnairePageBlockName = 'questionnaire-page'

export interface QuestionnairePage {
  readonly id: string | undefined
  readonly markerLine: number
  readonly title: string | undefined
  readonly titleLine: number
  readonly intro: string
  readonly questions: readonly QuestionnaireQuestion[]
  readonly problems: readonly PageProblem[]
}

const placeholders = [
  '<title>',
  '<description>',
  '<question>',
  '<optional hint>',
  '<option 1>',
  '<option 2>',
]

export function questionnairePageTemplate(id: string): string {
  return [
    `:::${questionnairePageBlockName} ${id}`,
    ':::',
    '',
    '# <title>',
    '<description>',
    '',
    '<Write one "## N. question" section for each question (add {required} at the end of the heading if required). Set type: radio, checkbox, text or textarea. Add hint: or placeholder: if helpful. For radio and checkbox, list options as "- label" (and optional "- other: label" for radio). Delete this line.>',
    '',
    '## 1. <question> {required}',
    'type: radio',
    'hint: <optional hint>',
    '- <option 1>',
    '- <option 2>',
    '',
  ].join('\n')
}

function isMarker(token: Token): boolean {
  return token.type === namedBlockType && firstWordOf(token.info) === questionnairePageBlockName
}

function lineOf(token: Token): number {
  return Number(token.map?.[0]) + 1
}

function problem(line: number, text: string): PageProblem {
  return { line, text }
}

function textBetween(lines: readonly string[], startLine: number, endLine: number): string {
  return lines
    .slice(startLine, endLine - 1)
    .filter((line) => !isClueLine(line))
    .join('\n')
    .trim()
}

function placeholderProblems(lines: readonly string[]): PageProblem[] {
  return lines.flatMap((text, index): PageProblem[] => [
    ...placeholders
      .filter((placeholder) => text.includes(placeholder))
      .map((placeholder) =>
        problem(
          index + 1,
          `the page still has the placeholder ${placeholder} from the template. Replace the placeholder with real content`,
        ),
      ),
    ...(isClueLine(text)
      ? [
          problem(
            index + 1,
            'the page still has the instruction line from the template. Delete the line',
          ),
        ]
      : []),
  ])
}

function titleAndIntro(
  headings: readonly Heading[],
  lines: readonly string[],
): {
  readonly title: Heading | undefined
  readonly intro: string
  readonly problems: readonly PageProblem[]
} {
  const [title, ...others] = headings.filter((heading) => heading.level === 1)
  if (title === undefined) {
    return {
      title,
      intro: '',
      problems: [problem(1, "the page doesn't have a title. Write the title as a # heading")],
    }
  }
  const next = headings.find((heading) => heading.line > title.line)
  const intro = textBetween(lines, title.line, next?.line ?? lines.length + 1)
  return {
    title,
    intro,
    problems: [
      ...others.map((heading) =>
        problem(heading.line, 'the page has more than one # heading. Write the title once'),
      ),
      ...(intro === ''
        ? [problem(title.line, "the title doesn't have a description under it")]
        : []),
    ],
  }
}

export function scanQuestionnairePage(
  tokens: readonly Token[],
  headings: readonly Heading[],
  lines: readonly string[],
): QuestionnairePage | undefined {
  const [marker, ...others] = tokens.filter(isMarker)
  if (marker === undefined) {
    return undefined
  }
  const markerLine = lineOf(marker)
  const written = marker.info.slice(questionnairePageBlockName.length).trim()
  const id = isQuestionnaireId(written) ? written : undefined
  const { title, intro, problems: titleProblems } = titleAndIntro(headings, lines)
  const firstLine = title?.line ?? 1
  const { questions, problems: questionProblems } = parseQuestions(headings, lines, firstLine)
  return {
    id,
    markerLine,
    title: title?.text,
    titleLine: firstLine,
    intro,
    questions,
    problems: [
      ...(id === undefined
        ? [
            problem(
              markerLine,
              "the questionnaire page doesn't have an id (write :::questionnaire-page q-1)",
            ),
          ]
        : []),
      ...others.map((token) =>
        problem(lineOf(token), 'the page has more than one :::questionnaire-page marker'),
      ),
      ...titleProblems,
      ...questionProblems,
      ...placeholderProblems(lines),
    ],
  }
}

export function readyQuestionnairePageIds(
  events: readonly { readonly kind: string; readonly item: string | undefined }[],
): Set<string> {
  return new Set(
    events.flatMap((event) =>
      event.kind === 'questionnaire-ready' && event.item !== undefined ? [event.item] : [],
    ),
  )
}

function escaped(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

export function questionnairePageHtml(
  id: string,
  title: string | undefined,
  state: 'draft' | 'ready',
): string {
  const text = title ?? `Questionnaire ${id}`
  const headingId = headingIdOf(text) || 'questionnaire'
  return `<h1 id="${headingId}">${escaped(text)}</h1>\n<div class="questionnaire-page" data-questionnaire="${id}" data-state="${state}"></div>\n`
}
