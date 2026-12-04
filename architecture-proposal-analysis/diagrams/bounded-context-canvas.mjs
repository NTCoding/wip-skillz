// Generates a Bounded Context Canvas on a board that pans, zooms and lets the reader drag each part.
// The HTML is plain so that an agent can edit it after it is generated.
// Usage: node bounded-context-canvas.mjs <canvas.json> [<canvas.html>]
import { readFileSync, writeFileSync } from 'node:fs'
import { esc, inline, legend, message, page } from './board.mjs'

const [, , srcPath, outArg] = process.argv
if (!srcPath) {
  console.error('usage: node bounded-context-canvas.mjs <canvas.json> [<canvas.html>]')
  process.exit(2)
}
const outPath = outArg ?? srcPath.replace(/\.json$/, '') + '.html'
const c = JSON.parse(readFileSync(srcPath, 'utf8'))

const CLASSIFICATION = [
  ['domain', 'Domain', ['Core', 'Supporting', 'Generic']],
  ['businessModel', 'Business model', ['Revenue', 'Engagement', 'Compliance', 'Cost reduction']],
  ['evolution', 'Evolution', ['Genesis', 'Custom built', 'Product', 'Commodity']],
]
const picked = (value, option) => [value ?? []].flat().some((v) => String(v).toLowerCase() === option.toLowerCase())
const KINDS = { context: 'Bounded context', actor: 'User', external: 'External system' }

// Each bounded context keeps one tint wherever it appears, as the contexts do in nick-walkthrough.
const tints = new Map()
const tint = (name) => {
  if (!tints.has(name)) tints.set(name, tints.size % 10)
  return tints.get(name)
}
let ids = 0
const id = (prefix) => `${prefix}-${++ids}`

const who = (g) => {
  const kind = g.kind ?? 'context'
  if (!KINDS[kind]) throw new Error(`the collaborator "${g.name}" has the kind "${kind}": use context, actor or external`)
  const cls = kind === 'context' ? `who c${tint(g.name)}` : `who ${kind}`
  return `<div class="${cls}" id="${id('who')}" data-drag><span class="kind">${KINDS[kind]}</span><span class="who-name">${esc(g.name)}</span></div>`
}
const arrow = `<svg class="flow-arrow" viewBox="0 0 30 12" aria-hidden="true"><path d="M1 6 H26"/><path d="M21 1.5 L27 6 L21 10.5"/></svg>`
const msgs = (g) => `<div class="flow-msgs">${g.messages.map((m) => message(m, ` id="${id('msg')}" data-drag`)).join('')}</div>`

const inbound = (c.inbound ?? []).map((g) => `<div class="flow">${who(g)}${arrow}${msgs(g)}</div>`).join('\n')
const outbound = (c.outbound ?? []).map((g) => `<div class="flow out">${msgs(g)}${arrow}${who(g)}</div>`).join('\n')

const classification = CLASSIFICATION.map(
  ([key, label, options]) =>
    `<div class="scale"><span class="scale-label">${label}</span><div class="scale-options">${options
      .map((o) => `<span class="pill${picked(c.classification?.[key], o) ? ' on' : ''}">${o}</span>`)
      .join('')}</div></div>`,
).join('\n')
const roles = (c.roles ?? []).map((r) => `<div class="role"><b>${esc(r.name)}</b><span>${inline(r.why ?? '')}</span></div>`).join('\n')
const terms = (c.language ?? []).map((t) => `<div class="term" id="${id('term')}" data-drag><dt>${esc(t.term)}</dt><dd>${inline(t.meaning)}</dd></div>`).join('\n')
const decisions = (c.decisions ?? []).map((d, i) => `<li><span class="num soft">${i + 1}</span><span>${inline(d)}</span></li>`).join('\n')
const notes = (items = []) => items.map((i) => `<li>${inline(i)}</li>`).join('\n')

const cell = (area, title, hint, body) =>
  `<section class="cell cell--${area}" id="cell-${area}" data-drag>
<header class="cell-head"><h2>${title}</h2><p>${hint}</p></header>
${body}
</section>`

const world = `<div class="bcc">
${cell('purpose', 'Purpose', 'Why the context exists', `<p class="purpose-text">${inline(c.purpose)}</p>`)}
${cell('strategic', 'Strategic classification', 'How the context matters to the business', `<div class="scales">${classification}</div>`)}
${cell('roles', 'Domain roles', 'The roles the context plays', `<div class="roles">${roles}</div>`)}
${cell('inbound', 'Inbound communication', 'Who sends what into the context', `<div class="flows">${inbound}</div>`)}
<section class="core" id="core" data-drag>
<div class="core-badge">${esc(c.name)}</div>
${cell('language', 'Ubiquitous language', 'Terms with a specific meaning inside the context', `<dl class="terms">${terms}</dl>`)}
${cell('decisions', 'Business decisions', 'The rules and policies the context decides', `<ol class="decisions">${decisions}</ol>`)}
</section>
${cell('outbound', 'Outbound communication', 'What the context sends, and to whom', `<div class="flows">${outbound}</div>`)}
${cell('assumptions', 'Assumptions', 'What the design relies on without proof', `<ul class="notes assumptions">${notes(c.assumptions)}</ul>`)}
${cell('metrics', 'Verification metrics', 'How we would know the context works', `<ul class="notes metrics">${notes(c.metrics)}</ul>`)}
${cell('questions', 'Open questions', 'What is still to be decided', `<ul class="notes questions">${notes(c.questions)}</ul>`)}
</div>`

writeFileSync(
  outPath,
  page({
    title: `${c.name}: bounded context canvas`,
    eyebrow: 'Bounded context canvas',
    heading: c.name,
    howto: c.summary ?? '',
    legend: legend([
      ['command', 'Command'],
      ['query', 'Query'],
      ['event', 'Event'],
      ['ctx', 'Bounded context'],
      ['actor', 'User'],
      ['external', 'External system'],
    ]),
    world,
    css: readFileSync(new URL('bounded-context-canvas.css', import.meta.url), 'utf8'),
  }),
)
console.log(`wrote ${outPath}`)
