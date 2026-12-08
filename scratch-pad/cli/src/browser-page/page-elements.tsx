import { createElement, Fragment, type Key, type ReactNode } from 'react'
import {
  type Answer,
  type QuestionResponse,
  type QueuedItem,
  type ViewedPage,
} from './api-responses'
import { fileOfPage, type PadAddresses } from './browser-route'
import { type PageSection } from './page-sections'
import { type PageSectionState } from './page-section-state'
import {
  AgentNote,
  CodeBlock,
  DecisionCard,
  HtmlBlock,
  ImageBlock,
  Notice,
  PageLink,
  PageSectionToggle,
  TableBlock,
  TaskLink,
  TextBlock,
  type DecisionAnswer,
  type Navigate,
  type PreviewContent,
} from './design-system/design-system'
import { DecisionForm } from './decision-form'
import { canBeAnswered, decisionPageElement } from './decision-page-elements'
import { opensAnotherSite } from './other-site-link'
import { questionnairePageElement } from './questionnaire-page-elements'
import { queuedDecisionField, removeQueuedDecision } from './page-element-context'
import { taskLabel, taskReferenceScheme, type FindTask } from './task-references'

export interface PageElementContext {
  readonly addresses: PadAddresses
  readonly page: ViewedPage
  readonly onNavigate: Navigate
  readonly loadPreview: (
    file: string,
    section: string | undefined,
  ) => Promise<PreviewContent | undefined>
  readonly onAnswerDecision: ((id: string, answer: DecisionAnswer) => Promise<void>) | undefined
  readonly onRequestDecisionChanges: ((id: string, reason: string) => Promise<void>) | undefined
  readonly onAnswerQuestionnaire?:
    ((id: string, responses: readonly QuestionResponse[]) => Promise<void>) | undefined
  readonly onCommentOnBlock: ((lines: string) => void) | undefined
  readonly answersOnThisPage: ReadonlyMap<string, Answer>
  readonly questionnaireAnswers?: ReadonlyMap<string, readonly QuestionResponse[]> | undefined
  readonly queuedDecisions?: ReadonlyMap<string, number> | undefined
  readonly queuedQuestionnaire?: QueuedItem | undefined
  readonly draftMode?: boolean | undefined
  readonly onRemoveQueuedItem?: ((number: number) => Promise<void>) | undefined
  readonly findTask: FindTask
}

interface ConversionContext extends PageElementContext {
  readonly highlightedText: ReadonlyMap<Node, readonly ReactNode[]>
  // The ids of the answered decisions that are shown in the margin rather than in the text
  readonly movedDecisions: ReadonlySet<string>
}

const copiedAttributes: Readonly<Record<string, string>> = {
  id: 'id',
  src: 'src',
  alt: 'alt',
  title: 'title',
  start: 'start',
  colspan: 'colSpan',
  rowspan: 'rowSpan',
  'data-lines': 'data-lines',
}

const skippedTags = new Set(['script', 'style', 'iframe', 'object', 'embed'])
const containersWithoutText = new Set(['table', 'thead', 'tbody', 'tfoot', 'tr', 'ul', 'ol', 'dl'])
const alignment = /text-align:\s*(left|center|right)/

function attributesOf(element: Element): Record<string, string> {
  const attributes = Object.fromEntries(
    [...element.attributes].flatMap((attribute) => {
      const name = copiedAttributes[attribute.name]
      return name === undefined ? [] : [[name, attribute.value]]
    }),
  )
  const align = alignment.exec(element.getAttribute('style') ?? 'none')?.[1]
  return align === undefined ? attributes : { ...attributes, 'data-align': align }
}

function childrenOf(element: Element, context: ConversionContext): ReactNode[] {
  const withoutText = containersWithoutText.has(element.tagName.toLowerCase())
  return [...element.childNodes]
    .filter((node) => !(withoutText && node.nodeType === Node.TEXT_NODE))
    .map((node, index) => nodeElement(node, index, context))
}

function answerText(answer: Answer): string {
  return 'choice' in answer ? answer.choice : answer.written
}

function decisionFields(element: Element, context: ConversionContext) {
  const field = (name: string): ReactNode => {
    const value = element.querySelector(`.decision-${name} > p:not(.decision-label)`)
    return value === null ? null : childrenOf(value, context)
  }
  return { proposal: field('proposal'), alternative: field('alternative'), pick: field('pick') }
}

// The context of a decision can contain a paragraph and a numbered list. They're rendered as blocks
// under the label of the context. A decision on an older page doesn't have a context.
function decisionContext(element: Element, context: ConversionContext): ReactNode {
  const field = element.querySelector('.decision-context')
  return field === null
    ? undefined
    : [...field.children]
        .filter((child) => !child.classList.contains('decision-label'))
        .map((child, index) => nodeElement(child, index, context))
}

// A decision that Nick has answered is shown in the margin beside the heading of its question,
// rather than in the text. A decision stays in the text if it doesn't have a heading above it, if
// it has a warning or if it's inside another block, because the margin can't show it there.
export interface AnsweredDecision {
  readonly id: string
  readonly question: string
  readonly headingLines: string
  readonly blockLines: string | undefined
  readonly proposal: ReactNode
  readonly alternative: ReactNode
  readonly pick: ReactNode
  readonly answer: string
  readonly queuedNumber?: number | undefined
  readonly context: readonly string[]
}

export const headingTags = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6'])

function elementsAbove(element: Element): Element[] {
  const above = element.previousElementSibling
  return above === null ? [] : [above, ...elementsAbove(above)]
}

function answeredDecisionOf(
  element: Element,
  context: ConversionContext,
): AnsweredDecision | undefined {
  const id = String(element.getAttribute('data-decision'))
  const decision = context.page.decisions.find((each) => each.id === id)
  const answer = decision?.answer ?? context.answersOnThisPage.get(id)
  const above = elementsAbove(element)
  // The headings that the server adds to the index page aren't in the file, so they don't have
  // any lines. The question of a decision is always a heading from the file.
  const headingIndex = above.findIndex(
    (each) => headingTags.has(each.tagName) && each.hasAttribute('data-lines'),
  )
  const heading = above[headingIndex]
  const warning = element.querySelector(':scope > .named-block-warning')
  const movable = element.parentElement?.tagName === 'BODY' && warning === null
  if (decision?.question === undefined || answer === undefined || heading === undefined) {
    return undefined
  }
  if (!movable) {
    return undefined
  }
  return {
    id,
    question: decision.question,
    headingLines: String(heading.getAttribute('data-lines')),
    blockLines: element.getAttribute('data-lines') ?? undefined,
    ...decisionFields(element, context),
    answer: answerText(answer),
    ...queuedDecisionField(id, decision, context),
    context: above
      .slice(0, headingIndex)
      .filter((each) => each.tagName === 'P')
      .map((each) => String(each.textContent).trim())
      .filter((text) => text !== '')
      .toReversed(),
  }
}

export function answeredDecisions(context: PageElementContext, body: Element): AnsweredDecision[] {
  const conversion = { ...context, highlightedText: new Map(), movedDecisions: new Set<string>() }
  return [...body.querySelectorAll(':scope > .decision:not(.decision-page-decision)')].flatMap(
    (element) => {
      const decision = answeredDecisionOf(element, conversion)
      return decision === undefined ? [] : [decision]
    },
  )
}

function decisionElement(element: Element, key: Key, context: ConversionContext): ReactNode {
  const id = String(element.getAttribute('data-decision'))
  if (context.movedDecisions.has(id)) {
    return null
  }
  const decision = context.page.decisions.find((each) => each.id === id)
  const answer = decision?.answer ?? context.answersOnThisPage.get(id)
  const answerable = canBeAnswered(decision, answer !== undefined)
  const fields = decisionFields(element, context)
  const warnings = [...element.querySelectorAll(':scope > .named-block-warning')]
  return (
    <div
      key={key}
      id={id}
      tabIndex={-1}
      data-lines={element.getAttribute('data-lines') ?? undefined}
    >
      <DecisionCard
        id={id}
        question={decision?.question}
        context={decisionContext(element, context)}
        proposal={fields.proposal}
        alternative={fields.alternative}
        pick={fields.pick}
        answer={answer === undefined ? undefined : answerText(answer)}
        reviews={decision?.reviews}
        onRemoveFromOutbox={removeQueuedDecision(id, decision, context)}
      >
        {warnings.map((warning, index) => nodeElement(warning, index, context))}
        {answerable && <DecisionForm id={id} actions={context} />}
      </DecisionCard>
    </div>
  )
}

// A reference to a task that isn't on the progress tracker keeps its text, like task:t-9, which
// `check` reports.
function taskReference(href: string, key: Key, context: ConversionContext): ReactNode {
  const task = context.findTask(href.slice(taskReferenceScheme.length))
  return (
    <TaskLink
      key={key}
      href={task === undefined ? undefined : context.addresses.progressTrackerHref(task.id)}
      onNavigate={context.onNavigate}
    >
      {task === undefined ? href : taskLabel(task)}
    </TaskLink>
  )
}

function linkElement(element: Element, key: Key, context: ConversionContext): ReactNode {
  const href = String(element.getAttribute('href'))
  if (href.startsWith(taskReferenceScheme)) {
    return taskReference(href, key, context)
  }
  const children = childrenOf(element, context)
  const pageLink = context.page.links.find((link) => link.kind === 'page' && link.href === href)
  if (pageLink?.kind === 'page') {
    const file = fileOfPage(pageLink.page)
    return (
      <PageLink
        key={key}
        href={context.addresses.pageHref(file, pageLink.headingId)}
        onNavigate={context.onNavigate}
        loadPreview={() => context.loadPreview(file, pageLink.headingId)}
      >
        {children}
      </PageLink>
    )
  }
  if (!opensAnotherSite(href)) {
    return <Fragment key={key}>{children}</Fragment>
  }
  return (
    <a key={key} href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}

function wrapped(element: Element, key: Key, block: ReactNode): ReactNode {
  return (
    <div key={key} data-lines={element.getAttribute('data-lines') ?? undefined}>
      {block}
    </div>
  )
}

function blockElement(element: Element, key: Key, context: ConversionContext): ReactNode {
  const tag = element.tagName.toLowerCase()
  if (tag === 'pre') {
    const language = /language-(\S+)/.exec(element.querySelector('code')?.className ?? 'none')?.[1]
    return wrapped(
      element,
      key,
      <CodeBlock code={String(element.textContent)} language={language} />,
    )
  }
  if (tag === 'table') {
    return wrapped(element, key, <TableBlock>{childrenOf(element, context)}</TableBlock>)
  }
  if (element.classList.contains('html-block')) {
    const lines = String(element.getAttribute('data-lines'))
    const { onCommentOnBlock } = context
    return wrapped(
      element,
      key,
      <HtmlBlock
        html={element.innerHTML}
        onNavigate={context.onNavigate}
        frameSource={context.addresses.htmlBlockFrame}
        onComment={onCommentOnBlock === undefined ? undefined : () => onCommentOnBlock(lines)}
      />,
    )
  }
  const image = element.children[0]
  if (tag === 'p' && element.childNodes.length === 1 && image?.tagName === 'IMG') {
    const source = String(image.getAttribute('src'))
    return wrapped(
      element,
      key,
      <ImageBlock src={source} alt={String(image.getAttribute('alt'))} />,
    )
  }
  return undefined
}

function textOf(node: ChildNode, context: ConversionContext): ReactNode {
  if (node.nodeType !== Node.TEXT_NODE) {
    return null
  }
  return context.highlightedText.get(node) ?? node.textContent
}

export function nodeElement(node: ChildNode, key: Key, context: ConversionContext): ReactNode {
  if (!(node instanceof Element)) {
    return textOf(node, context)
  }
  const tag = node.tagName.toLowerCase()
  if (skippedTags.has(tag)) {
    return null
  }
  const decisionPart = decisionPageElement(node, key, context)
  if (decisionPart !== undefined) {
    return decisionPart
  }
  const questionnairePart = questionnairePageElement(node, key, context)
  if (questionnairePart !== undefined) {
    return questionnairePart
  }
  if (node.classList.contains('decision')) {
    return decisionElement(node, key, context)
  }
  if (node.classList.contains('agent-note')) {
    return wrapped(node, key, <AgentNote>{childrenOf(node, context)}</AgentNote>)
  }
  if (node.classList.contains('text-block')) {
    return wrapped(node, key, <TextBlock>{childrenOf(node, context)}</TextBlock>)
  }
  if (node.classList.contains('named-block-warning')) {
    return (
      <Notice key={key} tone="warning">
        {node.textContent}
      </Notice>
    )
  }
  if (tag === 'a') {
    return linkElement(node, key, context)
  }
  const block = blockElement(node, key, context)
  if (block !== undefined) {
    return block
  }
  const children = childrenOf(node, context)
  return createElement(tag, { key, ...attributesOf(node) }, ...children)
}

export function parsedPageBody(html: string): Element {
  return new DOMParser().parseFromString(html, 'text/html').body
}

function contentOf(node: ChildNode): string {
  return node instanceof Element
    ? node.outerHTML.replaceAll(/ data-lines="[^"]*"/gu, '')
    : `text:${String(node.textContent)}`
}

interface KeyedBlock {
  readonly node: ChildNode
  readonly key: string
}

export function keyedBlocks(nodes: readonly ChildNode[]): KeyedBlock[] {
  const seen = new Map<string, number>()
  return nodes.map((node) => {
    const content = contentOf(node)
    const count = (seen.get(content) ?? 0) + 1
    seen.set(content, count)
    return { node, key: `${count}:${content}` }
  })
}

// PageMarks contains the read marks of a page. changedSections maps the id of each changed section
// to the function that marks the section as read, which is called when Nick clicks a block of that
// section. afterTitle is shown under the first heading of level 1, like the line that tells Nick
// that the page is new. If the page doesn't have a heading of level 1, afterTitle is shown above
// the first block.
export interface PageMarks {
  readonly changedSections: ReadonlyMap<string, () => void>
  readonly afterTitle: ReactNode
}

// The marks of a page that nothing has changed, like the details of an improvement
export const noMarks: PageMarks = { changedSections: new Map(), afterTitle: undefined }

// A section shows its title with the control that collapses it, and then the blocks of the section
// when it is open. The blocks of a closed section are left off the page rather than hidden. A
// section without any blocks below its title has nothing to collapse, so it doesn't get the control.
export function sectionHeading(
  section: PageSection,
  key: Key,
  context: ConversionContext,
  state: PageSectionState,
): ReactNode {
  const collapsible = section.endIndex > section.headingIndex + 1
  return createElement(
    section.heading.tagName.toLowerCase(),
    // The label keeps the title as the name of the heading, because the control inside the heading
    // would otherwise be read as part of the title.
    {
      key,
      ...attributesOf(section.heading),
      'aria-label': collapsible ? section.title : undefined,
    },
    ...(collapsible
      ? [
          <PageSectionToggle
            key="collapse"
            level={section.level}
            title={section.title}
            open={!state.closed.has(section.id)}
            onToggle={(open) => state.onToggle(section.id, open)}
          />,
        ]
      : []),
    ...childrenOf(section.heading, context),
  )
}
