import { ScratchPadError } from '../scratch-pad-error'

export const itemTypes = ['comment', 'decision', 'grammar', 'improvement'] as const
export type ItemType = (typeof itemTypes)[number]

const itemPrefixes: Readonly<Record<ItemType, string>> = {
  comment: 'c',
  decision: 'd',
  grammar: 'g',
  improvement: 'i',
}

const itemIdPattern = /^([cdgi])-[1-9]\d*$/
const decisionIdPattern = /^d-[1-9]\d*$/
const questionnaireIdPattern = /^q-[1-9]\d*$/

export class InvalidItemIdError extends ScratchPadError {
  constructor(id: string) {
    super(`"${id}" isn't an id. An id looks like c-1, g-1, i-1 or d-1.`)
  }
}

export class InvalidDecisionIdError extends ScratchPadError {
  constructor(id: string) {
    super(`"${id}" isn't the id of a decision. A decision id looks like d-1.`)
  }
}

export class InvalidQuestionnaireIdError extends ScratchPadError {
  constructor(id: string) {
    super(`"${id}" isn't the id of a questionnaire. A questionnaire id looks like q-1.`)
  }
}

export function isDecisionId(id: string): boolean {
  return decisionIdPattern.test(id)
}

export function isQuestionnaireId(id: string): boolean {
  return questionnaireIdPattern.test(id)
}

function nextPrefixedId(prefix: string, existingIds: readonly string[]): string {
  const numbers = existingIds
    .filter((id) => id.startsWith(prefix))
    .map((id) => Number(id.slice(prefix.length)))
  return `${prefix}${Math.max(0, ...numbers) + 1}`
}

export function nextItemId(type: ItemType, existingIds: readonly string[]): string {
  return nextPrefixedId(`${itemPrefixes[type]}-`, existingIds)
}

export function nextQuestionnaireIdFrom(existingIds: readonly string[]): string {
  return nextPrefixedId('q-', existingIds)
}

export function itemTypeOf(id: string): ItemType {
  const prefix = itemIdPattern.exec(id)?.[1]
  const type = itemTypes.find((candidate) => itemPrefixes[candidate] === prefix)
  if (type === undefined) {
    throw new InvalidItemIdError(id)
  }
  return type
}

export function itemTypeNoun(type: ItemType): string {
  return type === 'comment' || type === 'decision' ? type : `${type} note`
}

export function byItemNumber(first: string, second: string): number {
  return first.localeCompare(second, 'en', { numeric: true })
}
