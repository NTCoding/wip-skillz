import { pageMarkdownParser } from '../rendered-page/page-markdown-parser'
import { type BrowserPageBundle } from './browser-page-bundle'

function escaped(text: string): string {
  return pageMarkdownParser.utils.escapeHtml(text)
}

const browserPageScriptPath = '/browser-page/scratch-pad.js'
const browserPageStylesheetPath = '/browser-page/scratch-pad.css'

export const browserPagePolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "style-src-attr 'unsafe-inline'",
  'img-src * data: blob:',
  "frame-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

function htmlDocument(title: string, body: string, head: readonly string[] = []): string {
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escaped(title)}</title>`,
    ...head,
    '</head>',
    '<body>',
    body,
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

// The home page is built by the browser page like every other page. The server only sends the
// root and the folder, and the page reads the names of the scratch pads from the API.
export function homePageHtml(home: string): string {
  return htmlDocument(
    'Scratch pads',
    [
      `<div id="scratch-pad-home" data-pads-home="${escaped(home)}"></div>`,
      `<script type="module" src="${browserPageScriptPath}"></script>`,
    ].join('\n'),
    [`<link rel="stylesheet" href="${browserPageStylesheetPath}">`],
  )
}

export function browserPageHtml(padName: string): string {
  return htmlDocument(
    padName,
    [
      `<div id="scratch-pad-page" data-scratch-pad="${escaped(padName)}"></div>`,
      `<script type="module" src="${browserPageScriptPath}"></script>`,
    ].join('\n'),
    [`<link rel="stylesheet" href="${browserPageStylesheetPath}">`],
  )
}

export function browserPageJson(value: unknown): string {
  return JSON.stringify(value, (_key, part: unknown) => part ?? null)
}

interface ExportedBrowserPage {
  readonly padName: string
  readonly title: string
  readonly data: unknown
  readonly bundle: BrowserPageBundle
  // The page that the export opens. An export of one page only carries that page, so the page
  // leaves out the parts of the page that belong to the scratch pad.
  readonly openingPage: string | undefined
}

// The text of a script element or a style element ends at the first "</script" or "</style".
// "<!--" in a script can hide that end too. Each escape keeps the meaning of the JavaScript,
// the JSON and the CSS.
function inScriptElement(script: string): string {
  return script
    .replaceAll(/<\/(script)/giu, String.raw`<\/$1`)
    .replaceAll('<!--', String.raw`<\x21--`)
}

function inStyleElement(stylesheet: string): string {
  return stylesheet.replaceAll(/<\/(style)/giu, String.raw`<\/$1`)
}

export function exportedBrowserPageHtml(exported: ExportedBrowserPage): string {
  const json = browserPageJson(exported.data).replaceAll('<', String.raw`\u003c`)
  const openingPage =
    exported.openingPage === undefined
      ? ''
      : ` data-opening-page="${escaped(exported.openingPage)}"`
  return htmlDocument(
    exported.title,
    [
      `<div id="scratch-pad-page" data-scratch-pad="${escaped(exported.padName)}"></div>`,
      `<script type="application/json" id="scratch-pad-export"${openingPage}>${json}</script>`,
      `<script type="module">${inScriptElement(exported.bundle.script)}</script>`,
    ].join('\n'),
    [`<style>${inStyleElement(exported.bundle.stylesheet)}</style>`],
  )
}
