import { type Heading } from '../rendered-page/page-headings'
import { type PageProblem } from '../rendered-page/page-problem'

export const questionTypes = ['radio', 'checkbox', 'text', 'textarea'] as const
export type QuestionType = (typeof questionTypes)[number]

export interface QuestionnaireQuestion {
  readonly number: number
  readonly title: string
  readonly required: boolean
  readonly type: QuestionType
  readonly hint: string | undefined
  readonly placeholder: string | undefined
  readonly options: readonly string[]
  readonly otherLabel: string | undefined
}

const requiredMarker = '{required}'
const clueLinePrefix = '<Write one '
const clueLineSuffix = 'Delete this line.>'

export function isClueLine(line: string): boolean {
  const trimmed = line.trim()
  return trimmed.startsWith(clueLinePrefix) && trimmed.endsWith(clueLineSuffix)
}

function problem(line: number, text: string): PageProblem {
  return { line, text }
}

interface ParsedHeading {
  readonly number: number | undefined
  readonly title: string
  readonly required: boolean
}

function isDigits(text: string): boolean {
  return text.length > 0 && [...text].every((ch) => ch >= '0' && ch <= '9')
}

function parseQuestionHeading(text: string): ParsedHeading {
  const trimmed = text.trim()
  const required = trimmed.endsWith(requiredMarker)
  const withoutMarker = required ? trimmed.slice(0, -requiredMarker.length).trimEnd() : trimmed
  const dot = withoutMarker.indexOf('.')
  if (dot <= 0) {
    return { number: undefined, title: withoutMarker, required }
  }
  const prefix = withoutMarker.slice(0, dot)
  const title = withoutMarker.slice(dot + 1).trim()
  if (!isDigits(prefix) || title === '') {
    return { number: undefined, title: withoutMarker, required }
  }
  return { number: Number(prefix), title, required }
}

interface ParsedBody {
  readonly type: QuestionType | undefined
  readonly hint: string | undefined
  readonly placeholder: string | undefined
  readonly options: readonly string[]
  readonly otherLabel: string | undefined
  readonly problems: readonly PageProblem[]
}

interface LineAccumulator {
  readonly type: QuestionType | undefined
  readonly hint: string | undefined
  readonly placeholder: string | undefined
  readonly options: readonly string[]
  readonly otherLabel: string | undefined
  readonly problems: readonly PageProblem[]
}

function parseOtherLabel(value: string): string | undefined {
  const lower = value.toLowerCase()
  if (lower === 'other') {
    return ''
  }
  if (lower.startsWith('other:')) {
    return value.slice('other:'.length).trim()
  }
  return undefined
}

function parseOptionLine(value: string, lineNumber: number, acc: LineAccumulator): LineAccumulator {
  if (value === '') {
    return { ...acc, problems: [...acc.problems, problem(lineNumber, 'the option is empty')] }
  }
  const otherLabel = parseOtherLabel(value)
  if (otherLabel !== undefined) {
    if (acc.otherLabel !== undefined) {
      return {
        ...acc,
        problems: [
          ...acc.problems,
          problem(lineNumber, 'the question has more than one "other" option'),
        ],
      }
    }
    return { ...acc, otherLabel: otherLabel === '' ? 'Other' : otherLabel }
  }
  return { ...acc, options: [...acc.options, value] }
}

function parseTypeLine(value: string, lineNumber: number, acc: LineAccumulator): LineAccumulator {
  if (acc.type !== undefined) {
    return {
      ...acc,
      problems: [...acc.problems, problem(lineNumber, 'the question has more than one type: line')],
    }
  }
  const found = questionTypes.find((candidate) => candidate === value)
  if (found === undefined) {
    return {
      ...acc,
      problems: [
        ...acc.problems,
        problem(
          lineNumber,
          `"${value}" isn't a question type. Use radio, checkbox, text or textarea`,
        ),
      ],
    }
  }
  return { ...acc, type: found }
}

function parseQuestionLine(
  rawLine: string,
  lineNumber: number,
  acc: LineAccumulator,
): LineAccumulator {
  const line = rawLine.trim()
  if (line === '' || isClueLine(line)) {
    return acc
  }
  if (line.startsWith('type:')) {
    return parseTypeLine(line.slice('type:'.length).trim(), lineNumber, acc)
  }
  if (line.startsWith('hint:')) {
    return { ...acc, hint: line.slice('hint:'.length).trim() }
  }
  if (line.startsWith('placeholder:')) {
    return { ...acc, placeholder: line.slice('placeholder:'.length).trim() }
  }
  if (line === '-' || line === '*' || line.startsWith('- ') || line.startsWith('* ')) {
    return parseOptionLine(line.slice(2).trim(), lineNumber, acc)
  }
  return {
    ...acc,
    problems: [
      ...acc.problems,
      problem(
        lineNumber,
        `unexpected line "${line}". Use type:, hint:, placeholder: or "- option"`,
      ),
    ],
  }
}

function parseQuestionBody(
  lines: readonly string[],
  startLine: number,
  endLine: number,
): ParsedBody {
  const initial: LineAccumulator = {
    type: undefined,
    hint: undefined,
    placeholder: undefined,
    options: [],
    otherLabel: undefined,
    problems: [],
  }
  const sectionLines = lines.slice(startLine, endLine - 1)
  return sectionLines.reduce(
    (acc, line, offset) => parseQuestionLine(line, startLine + offset + 1, acc),
    initial,
  )
}

function bodyProblems(
  body: ParsedBody,
  headingLine: number,
  questionNumber: number,
): PageProblem[] {
  const problems: PageProblem[] = [...body.problems]
  if (body.type === undefined) {
    problems.push(
      problem(
        headingLine,
        `question ${questionNumber} doesn't have a type: line (use radio, checkbox, text or textarea)`,
      ),
    )
    return problems
  }
  const choiceCount = body.options.length + Number(body.otherLabel !== undefined)
  if ((body.type === 'radio' || body.type === 'checkbox') && choiceCount < 2) {
    problems.push(
      problem(
        headingLine,
        `question ${questionNumber} needs at least 2 options listed as "- option"`,
      ),
    )
  }
  if ((body.type === 'text' || body.type === 'textarea') && choiceCount > 0) {
    problems.push(problem(headingLine, `a ${body.type} question can't have "- option" lines`))
  }
  if (body.type !== 'radio' && body.otherLabel !== undefined) {
    problems.push(problem(headingLine, 'only a radio question can have an "- other" option'))
  }
  return problems
}

export function parseQuestions(
  headings: readonly Heading[],
  lines: readonly string[],
  firstLine: number,
): { readonly questions: QuestionnaireQuestion[]; readonly problems: PageProblem[] } {
  const questionHeadings = headings.filter((heading) => heading.level === 2)
  if (questionHeadings.length === 0) {
    return {
      questions: [],
      problems: [
        problem(
          firstLine,
          "the questionnaire doesn't have any questions. Write at least one ## 1. <question> section",
        ),
      ],
    }
  }
  const problems: PageProblem[] = []
  const questions: QuestionnaireQuestion[] = []
  questionHeadings.forEach((heading, index) => {
    const expected = index + 1
    const parsed = parseQuestionHeading(heading.text)
    if (parsed.number === undefined) {
      problems.push(
        problem(
          heading.line,
          `"${heading.text}" isn't a question heading. Write the heading as ## ${expected}. <question>`,
        ),
      )
    } else if (parsed.number !== expected) {
      problems.push(
        problem(
          heading.line,
          `the question is numbered ${parsed.number} but it is question ${expected}. Number the questions 1, 2, 3 and so on in order`,
        ),
      )
    }
    const nextHeading = questionHeadings[index + 1]
    const body = parseQuestionBody(lines, heading.line, nextHeading?.line ?? lines.length + 1)
    const number = parsed.number ?? expected
    problems.push(...bodyProblems(body, heading.line, number))
    if (body.type !== undefined) {
      questions.push({
        number,
        title: parsed.title,
        required: parsed.required,
        type: body.type,
        hint: body.hint === '' ? undefined : body.hint,
        placeholder: body.placeholder === '' ? undefined : body.placeholder,
        options: body.options,
        otherLabel: body.otherLabel,
      })
    }
  })
  return { questions, problems }
}
