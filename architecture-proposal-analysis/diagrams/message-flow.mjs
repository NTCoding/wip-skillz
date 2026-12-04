// Generates a message flow diagram on a board that pans, zooms and lets the reader drag each card.
// Participants sit on a grid; each numbered message sits on the wire from its sender to its receiver.
// The script in the page draws the wires, so they follow a card that is dragged or edited.
// Usage: node message-flow.mjs <flow.json> [<flow.html>]
import { readFileSync, writeFileSync } from 'node:fs'
import { esc, inline, legend, message, page } from './board.mjs'

const [, , srcPath, outArg] = process.argv
if (!srcPath) {
  console.error('usage: node message-flow.mjs <flow.json> [<flow.html>]')
  process.exit(2)
}
const outPath = outArg ?? srcPath.replace(/\.json$/, '') + '.html'
const f = JSON.parse(readFileSync(srcPath, 'utf8'))

const COL = 490
const ROW = 320
const PAD_X = 130
const PAD_Y = 110
// How far apart the wires of 2 messages between the same participants sit. Each label goes on the outer
// side of its wire, so a label never sits between 2 wires.
const SPREAD_X = 160
const SPREAD_Y = 92
const KINDS = { context: 'Bounded context', actor: 'User', external: 'External system' }

const parts = new Map()
let tints = 0
for (const p of f.participants) {
  const kind = p.kind ?? 'context'
  if (!KINDS[kind]) throw new Error(`the participant "${p.id}" has the kind "${kind}": use context, actor or external`)
  if (!Array.isArray(p.at)) throw new Error(`the participant "${p.id}" needs "at": [column, row]`)
  parts.set(p.id, { ...p, kind, cx: PAD_X + p.at[0] * COL, cy: PAD_Y + p.at[1] * ROW, tint: kind === 'context' ? tints++ % 10 : undefined })
}
const cols = Math.max(...[...parts.values()].map((p) => p.at[0]))
const rows = Math.max(...[...parts.values()].map((p) => p.at[1]))

// The messages between the same 2 participants spread out across the line that joins them.
const pairs = new Map()
f.steps.forEach((s, i) => {
  for (const end of [s.from, s.to]) if (!parts.has(end)) throw new Error(`step ${i + 1} names "${end}", which isn't a participant`)
  const key = [s.from, s.to].sort().join('|')
  pairs.set(key, [...(pairs.get(key) ?? []), i])
})
const place = new Map()
const side = new Map()
for (const [key, list] of pairs) {
  const [p, q] = key.split('|').map((id) => parts.get(id))
  const len = Math.hypot(q.cx - p.cx, q.cy - p.cy) || 1
  const nx = -(q.cy - p.cy) / len
  const ny = (q.cx - p.cx) / len
  list.forEach((i, k) => {
    const off = (k - (list.length - 1) / 2) * (Math.abs(nx) * SPREAD_X + Math.abs(ny) * SPREAD_Y)
    place.set(i, [(p.cx + q.cx) / 2 + nx * off, (p.cy + q.cy) / 2 + ny * off])
    const flat = Math.abs(q.cx - p.cx) >= Math.abs(q.cy - p.cy)
    side.set(i, flat ? (ny * off > 0 ? 'below' : 'above') : nx * off < 0 ? 'left' : 'right')
  })
}

const icon = {
  actor: '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>',
  external: '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
  context: '',
}
const nodes = [...parts.values()]
  .map(
    (p) =>
      `<div class="node ${p.kind}${p.tint === undefined ? '' : ` c${p.tint}`}" id="p-${esc(p.id)}" data-drag data-cx="${p.cx}" data-cy="${p.cy}">
  ${icon[p.kind]}<span class="node-kind">${KINDS[p.kind]}</span><span class="node-name">${esc(p.name)}</span>
</div>`,
  )
  .join('\n')
const steps = f.steps
  .map((s, i) => {
    const [cx, cy] = place.get(i)
    const attrs = ` id="step-${i + 1}" data-drag data-beside="${side.get(i)}" data-step="${i + 1}" data-type="${s.type}" data-from="p-${esc(s.from)}" data-to="p-${esc(s.to)}" data-cx="${Math.round(cx)}" data-cy="${Math.round(cy)}"`
    return message(s, attrs).replace('<span class="kind">', `<span class="num">${i + 1}</span><span class="kind">`).replace('class="msg ', 'class="msg step ')
  })
  .join('\n')

const W = PAD_X * 2 + cols * COL
const H = PAD_Y * 2 + rows * ROW
const heads = ['command', 'query', 'event']
  .map((t) => `<marker id="head-${t}" class="head ${t}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker>`)
  .join('')
const world = `<svg class="wires" width="${W}" height="${H}" aria-hidden="true"><defs>${heads}</defs></svg>
${nodes}
${steps}`

const name = (id) => esc(parts.get(id).name)
const panel = `<aside class="panel" aria-label="Steps">
<div class="panel-head"><div class="eyebrow">The steps</div><button class="panel-toggle" type="button" aria-expanded="true" aria-label="Hide the steps"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3l5 5-5 5"/></svg></button></div>
<ol class="story">
${f.steps
  .map(
    (s, i) => `<li data-step="${i + 1}"><span class="num">${i + 1}</span><div class="story-body">
  <div class="story-route">${name(s.from)} <span class="to">→</span> ${name(s.to)}</div>
  ${message(s)}
  ${s.note ? `<p>${inline(s.note)}</p>` : ''}
</div></li>`,
  )
  .join('\n')}
</ol>
</aside>`

writeFileSync(
  outPath,
  page({
    title: f.title,
    eyebrow: 'Message flow',
    heading: f.title,
    howto: f.summary ?? '',
    legend: legend([
      ['command', 'Command'],
      ['query', 'Query'],
      ['event', 'Event'],
      ['ctx', 'Bounded context'],
      ['actor', 'User'],
      ['external', 'External system'],
    ]),
    world,
    worldSize: ` style="width:${W}px;height:${H}px"`,
    after: panel,
    css: readFileSync(new URL('message-flow.css', import.meta.url), 'utf8'),
    js: readFileSync(new URL('wires.js', import.meta.url), 'utf8') + readFileSync(new URL('panel.js', import.meta.url), 'utf8'),
  }),
)
console.log(`wrote ${outPath}`)
