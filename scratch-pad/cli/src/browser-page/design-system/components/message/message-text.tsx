import MarkdownIt from 'markdown-it'
import { Fragment } from 'react'
import { useImageUploads, type ImageUploads } from '../../image-uploads-context'
import { navigationClick } from '../../navigation-click'
import { useNavigate } from '../../navigation-context'
import { ImageAttachment } from '../image-attachment/image-attachment'

// A comment is plain text apart from its links and its images. Both [text](address) and a bare
// address are links, and ![text](images/board.png) is an image. Every other Markdown character is
// shown as it was written.
const linkParser = new MarkdownIt('zero', { linkify: true }).enable(['link', 'linkify', 'image'])
// A bare file name like SKILL.md isn't a link. Only an address that starts with a scheme is.
linkParser.linkify.set({ fuzzyLink: false, fuzzyEmail: false, fuzzyIP: false })

const pageSchemes = new Set(['http:', 'https:'])
const otherSiteSchemes = new Set(['http:', 'https:', 'mailto:'])

interface Piece {
  readonly href: string | null
  readonly text: string
}

interface Picture {
  readonly address: string
  readonly alt: string
}

interface Scan {
  readonly href: string | null
  readonly pieces: readonly Piece[]
  readonly pictures: readonly Picture[]
}

interface Content {
  readonly pieces: readonly Piece[]
  readonly pictures: readonly Picture[]
}

// The text of the message and the images in it. An image that the browser can't load, because the
// reference isn't a file of the scratch pad or because there isn't a server, stays in the text as it
// was written.
function contentOf(text: string, uploads: ImageUploads | undefined): Content {
  const children = linkParser
    .parseInline(text, {})
    .map((inline) => inline.children)
    .flat()
    .filter((token) => token !== null)
  return children.reduce<Scan>(
    (scan, token) => {
      if (token.type === 'link_open') {
        return { ...scan, href: token.attrGet('href') }
      }
      if (token.type === 'link_close') {
        return { ...scan, href: null }
      }
      if (token.type === 'image') {
        const reference = String(token.attrGet('src'))
        const address = uploads?.addressOf(reference)
        return address === undefined
          ? {
              ...scan,
              pieces: [...scan.pieces, { href: null, text: `![${token.content}](${reference})` }],
            }
          : { ...scan, pictures: [...scan.pictures, { address, alt: token.content }] }
      }
      return { ...scan, pieces: [...scan.pieces, { href: scan.href, text: token.content }] }
    },
    { href: null, pieces: [], pictures: [] },
  )
}

type Destination =
  | { readonly kind: 'page'; readonly href: string }
  | { readonly kind: 'site'; readonly href: string }

// A link to the scratch pad is opened in the browser page. Only an http: or https: address with the
// same origin is a page of the scratch pad, because a mailto: address or a page that is opened from
// a file can report an origin that matches. A link to http:, https: or mailto: on another site is
// opened in a new tab. Every other address is shown as text.
function destinationOf(href: string): Destination | undefined {
  if (!URL.canParse(href, document.baseURI)) {
    return undefined
  }
  const url = new URL(href, document.baseURI)
  if (pageSchemes.has(url.protocol) && url.origin === window.location.origin) {
    return { kind: 'page', href: `${url.pathname}${url.search}${url.hash}` }
  }
  return otherSiteSchemes.has(url.protocol) ? { kind: 'site', href: url.href } : undefined
}

function Link(props: { readonly href: string; readonly text: string }) {
  const onNavigate = useNavigate()
  const destination = destinationOf(props.href)
  if (destination === undefined) {
    return props.text
  }
  if (destination.kind === 'site') {
    return (
      <a href={destination.href} target="_blank" rel="noreferrer">
        {props.text}
      </a>
    )
  }
  return onNavigate === undefined ? (
    <a href={destination.href}>{props.text}</a>
  ) : (
    <a href={destination.href} onClick={navigationClick(destination.href, onNavigate)}>
      {props.text}
    </a>
  )
}

export function MessageText({ text }: { readonly text: string }) {
  const uploads = useImageUploads()
  const { pieces, pictures } = contentOf(text, uploads)
  return (
    <>
      {(pieces.length > 0 || pictures.length === 0) && (
        <p className="message__text">
          {pieces.map((piece, index) =>
            piece.href === null ? (
              <Fragment key={index}>{piece.text}</Fragment>
            ) : (
              <Link key={index} href={piece.href} text={piece.text} />
            ),
          )}
        </p>
      )}
      {pictures.length > 0 && (
        <ul className="message__images">
          {pictures.map((picture, index) => (
            <li key={index}>
              <ImageAttachment src={picture.address} alt={picture.alt} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
