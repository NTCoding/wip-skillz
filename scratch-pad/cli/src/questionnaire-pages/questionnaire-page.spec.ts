import { describe, expect, it } from 'vitest'
import { addHeadingIds } from '../rendered-page/page-headings'
import { pageMarkdownParser } from '../rendered-page/page-markdown-parser'
import { markTopLevelBlocks } from '../rendered-page/source-lines'
import {
  questionnairePageHtml,
  questionnairePageTemplate,
  readyQuestionnairePageIds,
  scanQuestionnairePage,
} from './questionnaire-page'
import { finishedQuestionnaireMarkdown } from './questionnaire-page-fixtures'

function scan(markdown: string) {
  const tokens = pageMarkdownParser.parse(markdown, {})
  const lines = markdown.split('\n')
  markTopLevelBlocks(tokens, lines)
  const headings = addHeadingIds(tokens)
  return scanQuestionnairePage(tokens, headings, lines)
}

function problemsOf(markdown: string): string[] {
  return (scan(markdown)?.problems ?? []).map((problem) => `${problem.line}: ${problem.text}`)
}

describe('questionnairePageTemplate', () => {
  it('writes the marker, placeholders and first question', () => {
    const template = questionnairePageTemplate('q-3')

    expect(template).toContain(':::questionnaire-page q-3')
    expect(template).toContain('# <title>')
    expect(template).toContain('## 1. <question> {required}')
    expect(problemsOf(template)).toStrictEqual([
      '4: the page still has the placeholder <title> from the template. Replace the placeholder with real content',
      '5: the page still has the placeholder <description> from the template. Replace the placeholder with real content',
      '7: the page still has the instruction line from the template. Delete the line',
      '9: the page still has the placeholder <question> from the template. Replace the placeholder with real content',
      '11: the page still has the placeholder <optional hint> from the template. Replace the placeholder with real content',
      '12: the page still has the placeholder <option 1> from the template. Replace the placeholder with real content',
      '13: the page still has the placeholder <option 2> from the template. Replace the placeholder with real content',
    ])
  })
})

describe('scanQuestionnairePage', () => {
  it('returns undefined when the page has no questionnaire marker', () => {
    expect(scan('# Plain page\nJust text.')).toBeUndefined()
  })

  it('parses a finished questionnaire with radio, checkbox, text and textarea questions', () => {
    const scanned = scan(finishedQuestionnaireMarkdown('q-2'))

    expect(scanned).toMatchObject({
      problems: [],
      id: 'q-2',
      title: 'Export requirements',
      intro: 'Before designing the nightly export job, confirm a few constraints.',
    })
    expect(scanned?.questions).toStrictEqual([
      {
        number: 1,
        title: 'How should failed shop exports be retried?',
        required: true,
        type: 'radio',
        hint: 'Each shop uploads its CSV independently.',
        placeholder: undefined,
        options: ['Retry with exponential backoff', 'Retry once after 10 minutes'],
        otherLabel: 'Specify another retry policy',
      },
      {
        number: 2,
        title: 'Which output formats do shops need?',
        required: true,
        type: 'checkbox',
        hint: undefined,
        placeholder: undefined,
        options: ['CSV', 'JSON lines'],
        otherLabel: undefined,
      },
      {
        number: 3,
        title: 'What time should the job run (UTC)?',
        required: true,
        type: 'text',
        hint: undefined,
        placeholder: 'e.g. 02:00 UTC',
        options: [],
        otherLabel: undefined,
      },
      {
        number: 4,
        title: 'Any special tax rules?',
        required: false,
        type: 'textarea',
        hint: 'Optional notes.',
        placeholder: 'List special rules...',
        options: [],
        otherLabel: undefined,
      },
    ])
  })

  it('defaults "- other" label to "Other" and treats empty hint/placeholder as undefined', () => {
    const markdown = [
      ':::questionnaire-page q-1',
      ':::',
      '# Setup',
      'Confirm setup.',
      '## 1. Mode',
      'type: radio',
      'hint:',
      'placeholder:',
      '* Fast',
      '- other',
    ].join('\n')
    const scanned = scan(markdown)

    expect(scanned?.problems).toStrictEqual([])
    expect(scanned?.questions[0]).toStrictEqual({
      number: 1,
      title: 'Mode',
      required: false,
      type: 'radio',
      hint: undefined,
      placeholder: undefined,
      options: ['Fast'],
      otherLabel: 'Other',
    })
  })

  it('reports missing or invalid marker ids and duplicate markers', () => {
    const markdown = [
      ':::questionnaire-page bad',
      ':::',
      ':::questionnaire-page q-1',
      ':::',
      '# Title',
      'Intro.',
      '## 1. Question',
      'type: text',
    ].join('\n')

    expect(problemsOf(markdown)).toStrictEqual([
      "1: the questionnaire page doesn't have an id (write :::questionnaire-page q-1)",
      '3: the page has more than one :::questionnaire-page marker',
    ])
  })

  it('reports missing title, extra # headings, missing intro and missing questions', () => {
    expect(problemsOf(':::questionnaire-page q-1\n:::\nNo heading here.')).toStrictEqual([
      "1: the page doesn't have a title. Write the title as a # heading",
      "1: the questionnaire doesn't have any questions. Write at least one ## 1. <question> section",
    ])

    const duplicateAndEmptyIntro = [
      ':::questionnaire-page q-1',
      ':::',
      '# First',
      '# Second',
      '## 1. Question',
      'type: text',
    ].join('\n')

    expect(problemsOf(duplicateAndEmptyIntro)).toStrictEqual([
      '4: the page has more than one # heading. Write the title once',
      "3: the title doesn't have a description under it",
    ])
  })

  it('reports invalid question headings, types, options and unexpected lines', () => {
    const markdown = [
      ':::questionnaire-page q-1',
      ':::',
      '# Setup',
      'Intro.',
      '## Unnumbered heading',
      'type: nope',
      'type: text',
      'type: text',
      '',
      '- ',
      '- opt',
      'something stray',
      '## 4. Out of order',
      '## 3. Radio without enough options',
      'type: radio',
      '- only one',
      '- other',
      '- other: second other',
      '## 4. Checkbox with other',
      'type: checkbox',
      '- A',
      '- B',
      '- other',
    ].join('\n')

    expect(problemsOf(markdown)).toStrictEqual([
      '5: "Unnumbered heading" isn\'t a question heading. Write the heading as ## 1. <question>',
      '6: "nope" isn\'t a question type. Use radio, checkbox, text or textarea',
      '8: the question has more than one type: line',
      '10: the option is empty',
      '12: unexpected line "something stray". Use type:, hint:, placeholder: or "- option"',
      '5: a text question can\'t have "- option" lines',
      '13: the question is numbered 4 but it is question 2. Number the questions 1, 2, 3 and so on in order',
      "13: question 4 doesn't have a type: line (use radio, checkbox, text or textarea)",
      '18: the question has more than one "other" option',
      '19: only a radio question can have an "- other" option',
    ])
  })

  it('reports radio or checkbox with fewer than 2 choices and textarea with options', () => {
    const markdown = [
      ':::questionnaire-page q-1',
      ':::',
      '# Setup',
      'Intro.',
      '## 1. Choice',
      'type: checkbox',
      '- Only one',
      '## 2. Notes',
      'type: textarea',
      '- Unexpected option',
    ].join('\n')

    expect(problemsOf(markdown)).toStrictEqual([
      '5: question 1 needs at least 2 options listed as "- option"',
      '8: a textarea question can\'t have "- option" lines',
    ])
  })

  it('reports non-digit prefixes, empty titles after a dot, and title-only pages without questions', () => {
    const titleOnly = [':::questionnaire-page q-1', ':::', '# Only title', 'Intro.'].join('\n')
    expect(problemsOf(titleOnly)).toStrictEqual([
      "3: the questionnaire doesn't have any questions. Write at least one ## 1. <question> section",
    ])

    const badHeadings = [
      ':::questionnaire-page q-1',
      ':::',
      '# Setup',
      'Intro.',
      '## a. Bad prefix',
      'type: text',
      '## 2.',
      'type: text',
    ].join('\n')
    expect(problemsOf(badHeadings)).toStrictEqual([
      '5: "a. Bad prefix" isn\'t a question heading. Write the heading as ## 1. <question>',
      '7: "2." isn\'t a question heading. Write the heading as ## 2. <question>',
    ])
  })
})

describe('readyQuestionnairePageIds and HTML helper', () => {
  it('extracts ids from questionnaire-ready events', () => {
    const ids = readyQuestionnairePageIds([
      { kind: 'decision-ready', item: 'd-1' },
      { kind: 'questionnaire-ready', item: 'q-1' },
      { kind: 'questionnaire-ready', item: undefined },
    ])

    expect([...ids]).toStrictEqual(['q-1'])
  })

  it('renders title and marker element with fallback id/title', () => {
    expect(questionnairePageHtml('q-1', 'Export <rules>', 'draft')).toBe(
      '<h1 id="export-rules">Export &lt;rules&gt;</h1>\n<div class="questionnaire-page" data-questionnaire="q-1" data-state="draft"></div>\n',
    )
    expect(questionnairePageHtml('q-2', undefined, 'ready')).toBe(
      '<h1 id="questionnaire-q-2">Questionnaire q-2</h1>\n<div class="questionnaire-page" data-questionnaire="q-2" data-state="ready"></div>\n',
    )
    expect(questionnairePageHtml('q-3', '???', 'draft')).toBe(
      '<h1 id="questionnaire">???</h1>\n<div class="questionnaire-page" data-questionnaire="q-3" data-state="draft"></div>\n',
    )
  })
})
