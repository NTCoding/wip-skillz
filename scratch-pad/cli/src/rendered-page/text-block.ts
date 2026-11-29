import { type Token } from 'markdown-it'
import { blockBodyParser, firstWordOf, namedBlockType } from './page-markdown-parser'
import { type NamedBlock, type NamedBlockContent } from './named-block'

export const textBlockName = 'text'

// The types that the block knows. The browser shows the type next to the preview icon.
const textBlockTypes = ['markdown'] as const

export function isTextBlock(token: Token): boolean {
  return token.type === namedBlockType && firstWordOf(token.info) === textBlockName
}

const typePattern = /(?:^|\s)type=(\S+)/u

// The body is parsed as Markdown, because the block shows Markdown rather than the text of it. The
// browser puts the body in a box under a header with a preview icon and the name of the type.
export function textBlockContent(block: NamedBlock): NamedBlockContent {
  const type = typePattern.exec(block.options)?.[1]
  return {
    className: 'text-block',
    attributes: [],
    html: type === 'markdown' ? blockBodyParser.render(block.body) : '',
    problems:
      type === undefined
        ? [
            {
              line: block.lines.firstLine,
              text: 'the :::text block needs a type. Write :::text type=markdown',
            },
          ]
        : unknownTypeProblems(block, type),
    decision: undefined,
  }
}

// A type that the block doesn't know would show an empty box, so it's a problem on the page
function unknownTypeProblems(block: NamedBlock, type: string): NamedBlockContent['problems'] {
  return textBlockTypes.some((known) => known === type)
    ? []
    : [
        {
          line: block.lines.firstLine,
          text: `"${type}" isn't a type of the :::text block. Write type=markdown`,
        },
      ]
}
