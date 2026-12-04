// The page around every diagram: the top bar, the board, the toolbar and the inline CSS and script.
import { readFileSync } from 'node:fs'

const here = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')

export const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Inline `code` in a label or a sentence.
export const inline = (s = '') => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>')

// A long message name wraps between the words of its camel case rather than inside a word.
export const camel = (s) => esc(s).replace(/([a-z0-9])([A-Z])/g, '$1<wbr>$2')

export const MESSAGE_KINDS = { command: 'Command', query: 'Query', event: 'Event' }

export function message(m, extra = '') {
  if (!MESSAGE_KINDS[m.type]) throw new Error(`the message "${m.name}" has the type "${m.type}": use command, query or event`)
  return `<div class="msg ${m.type}"${extra}><span class="kind">${MESSAGE_KINDS[m.type]}</span><span class="name">${camel(m.name)}</span></div>`
}

export function page({ title, eyebrow, heading, howto = '', legend = '', world, worldSize = '', after = '', css = '', js = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${here('board.css')}
${css}
</style>
</head>
<body>
<header class="topbar">
  <div>
    <div class="eyebrow">${esc(eyebrow)}</div>
    <h1>${inline(heading)}</h1>
    ${howto ? `<p class="howto">${inline(howto)}</p>` : ''}
  </div>
  ${legend}
</header>
<div class="board">
<div class="world"${worldSize}>
${world}
</div>
</div>
${after}
<div class="toolbar" role="toolbar" aria-label="Zoom">
  <button type="button" data-act="out" aria-label="Zoom out">−</button>
  <span class="zoom">100%</span>
  <button type="button" data-act="in" aria-label="Zoom in">+</button>
  <span class="sep"></span>
  <button type="button" data-act="fit">Fit</button>
  <button type="button" data-act="reset">Reset layout</button>
</div>
<div class="hint"><b>Drag</b> the background to pan · <b>scroll</b> to zoom · <b>drag</b> a card to move it</div>
<script>
${js}
${here('board.js')}
</script>
</body>
</html>
`
}

export const legend = (items) =>
  `<ul class="legend">${items.map(([cls, label]) => `<li><span class="sw ${cls}"></span>${label}</li>`).join('')}</ul>`
