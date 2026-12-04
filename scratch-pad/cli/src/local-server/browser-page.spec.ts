import { describe, expect, it } from 'vitest'
import {
  browserPageHtml,
  browserPageJson,
  browserPagePolicy,
  exportedBrowserPageHtml,
  homePageHtml,
} from './browser-page'

describe('browserPagePolicy', () => {
  it('doesn’t allow any inline script, any form or any other site in a frame when the page is served', () => {
    const scriptSource = browserPagePolicy.split('; ').find((part) => part.startsWith('script-src'))
    expect(scriptSource).toBe("script-src 'self'")
    expect(browserPagePolicy).toContain("form-action 'none'")
    expect(browserPagePolicy).toContain("frame-src 'self'")
  })
})

describe('browserPageHtml', () => {
  it('loads the bundle and the stylesheet without any inline script when the page is served', () => {
    const html = browserPageHtml('2026-11-20-invoice-export')
    expect(html).toContain('<script type="module" src="/browser-page/scratch-pad.js"></script>')
    expect(html).toContain('<link rel="stylesheet" href="/browser-page/scratch-pad.css">')
    expect(html).not.toContain('<script>')
  })
})

describe('homePageHtml', () => {
  it('loads the bundle and the stylesheet with the root of the home page when the home address is asked for', () => {
    const html = homePageHtml('/Users/jo/scratchpads')
    expect(html).toContain(
      '<div id="scratch-pad-home" data-pads-home="/Users/jo/scratchpads"></div>',
    )
    expect(html).toContain('<script type="module" src="/browser-page/scratch-pad.js"></script>')
    expect(html).toContain('<link rel="stylesheet" href="/browser-page/scratch-pad.css">')
  })

  it('escapes the characters of the folder that end the attribute when the folder has one', () => {
    const html = homePageHtml('/Users/jo/my "pads" & more')
    expect(html).toContain('data-pads-home="/Users/jo/my &quot;pads&quot; &amp; more"')
  })
})

function exportedHtml(script: string, stylesheet = '', data: unknown = {}): string {
  return exportedBrowserPageHtml({
    padName: '2026-11-20-invoice-export',
    title: 'Invoice export',
    data,
    bundle: { script, stylesheet },
    openingPage: undefined,
  })
}

function moduleScriptOf(html: string): string {
  return /<script type="module">(.*?)<\/script>/su.exec(html)?.[1] ?? 'no module script'
}

describe('browserPageJson', () => {
  it('writes null for a value that is undefined when the value is sent to the browser page', () => {
    expect(browserPageJson({ title: undefined, tasks: [] })).toBe('{"title":null,"tasks":[]}')
  })
})

describe('exportedBrowserPageHtml', () => {
  it('names the page that a single page export opens in the element of the data', () => {
    const html = exportedBrowserPageHtml({
      padName: '2026-11-20-invoice-export',
      title: 'Invoice template',
      data: { pages: [] },
      bundle: { script: 'startBrowserPage()', stylesheet: '' },
      openingPage: 'invoice-template.md',
    })
    expect(html).toContain(
      '<script type="application/json" id="scratch-pad-export" data-opening-page="invoice-template.md">',
    )
  })

  it('doesn’t name a page when the whole scratch pad is exported', () => {
    expect(exportedHtml('startBrowserPage()')).toContain(
      '<script type="application/json" id="scratch-pad-export">',
    )
  })

  it('puts the root, the data and the bundle in one document when the scratch pad is exported', () => {
    const html = exportedHtml('startBrowserPage()', '.page{color:var(--text)}', { pages: [] })
    expect(html).toContain(
      '<div id="scratch-pad-page" data-scratch-pad="2026-11-20-invoice-export"></div>',
    )
    expect(html).toContain(
      '<script type="application/json" id="scratch-pad-export">{"pages":[]}</script>',
    )
    expect(moduleScriptOf(html)).toBe('startBrowserPage()')
    expect(html).not.toContain('<script>')
  })

  it('escapes every < of the data when the data contains the end of a script element', () => {
    const html = exportedHtml('', '', { text: '</script><script>alert(1)</script>' })
    expect(html).toContain(String.raw`{"text":"\u003c/script>\u003cscript>alert(1)\u003c/script>"}`)
  })

  it('escapes the end of a script element and the start of a comment when the bundle contains them', () => {
    const script = 'const end="</SCRIPT>";const start="<!--"'
    expect(moduleScriptOf(exportedHtml(script))).toBe(
      String.raw`const end="<\/SCRIPT>";const start="<\x21--"`,
    )
  })

  it('escapes the end of a style element when the stylesheet contains it', () => {
    expect(exportedHtml('', '.a::after{content:"</style>"}')).toContain(
      String.raw`<style>.a::after{content:"<\/style>"}</style>`,
    )
  })
})
