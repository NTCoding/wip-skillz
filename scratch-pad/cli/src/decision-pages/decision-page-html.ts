import { type Heading, uniqueHeadingId } from '../rendered-page/page-headings'
import { choicesOf, type DecisionPage, optionHeadingPattern } from './decision-page'

export interface DecisionPageHtml {
  // The status and the table of contents, which are shown under the title
  readonly intro: string
  // The Decision section, which is shown after the text of the page
  readonly decision: string
  // The headings that the server adds
  readonly headings: readonly Heading[]
  // The entries of the table of contents
  readonly contents: readonly Heading[]
}

// A decision page is a draft until the agent runs `ready`. Nick can open a draft page, but the
// page doesn't have a Decision section or a table of contents, and the decision isn't listed.
export function draftPageHtml(id: string): DecisionPageHtml {
  return {
    intro: `<p class="decision-page-status" data-decision="${id}" data-state="draft"></p>\n`,
    decision: '',
    headings: [],
    contents: [],
  }
}

function escaped(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function listItem(entry: Heading, sub = ''): string {
  return `<li><a href="#${entry.id}">${escaped(entry.text)}</a>${sub}</li>`
}

// The options are listed under the Options section, so the list is made of sections that have a
// list of options inside.
function contentsHtml(entries: readonly Heading[]): string {
  const items = entries
    .filter((entry) => entry.level === 2)
    .map((entry) => {
      const index = entries.indexOf(entry)
      const next = entries.findIndex((other, at) => at > index && other.level === 2)
      const subs = entries.slice(index + 1, next === -1 ? entries.length : next)
      return listItem(
        entry,
        subs.length === 0 ? '' : `<ul>${subs.map((sub) => listItem(sub)).join('')}</ul>`,
      )
    })
  return `<nav class="decision-page-contents"><ul>${items.join('')}</ul></nav>\n`
}

// The agent never writes the status, the table of contents or the Decision section. The Decision
// section lists the options that the agent wrote. The browser shows a button for each option.
export function decisionPageHtml(
  page: DecisionPage,
  id: string,
  headings: readonly Heading[],
  lineCount: number,
): DecisionPageHtml {
  const heading: Heading = {
    level: 2,
    text: 'Decision',
    id: uniqueHeadingId('Decision', headings),
    line: lineCount + 1,
  }
  const contents = [
    ...headings.filter(
      (each) => each.level === 2 || (each.level === 3 && optionHeadingPattern.test(each.text)),
    ),
    heading,
  ]
  const options = choicesOf(page.options)
    .map(
      (option) =>
        `<p class="decision-option" data-choice="${option.choice}">${escaped(option.label)}</p>\n`,
    )
    .join('')
  return {
    intro: `<p class="decision-page-status" data-decision="${id}"></p>\n${contentsHtml(contents)}`,
    decision: [
      `<h2 id="${heading.id}">${heading.text}</h2>\n`,
      `<div class="decision decision-page-decision" data-decision="${id}">\n${options}</div>\n`,
    ].join(''),
    headings: [heading],
    contents,
  }
}
