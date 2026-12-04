// Generates a system context diagram on a board that pans, zooms and lets the reader drag each card.
// The bounded context is the system in the middle. Its neighbours sit on an ellipse around it, in the
// order of the JSON, starting at the top and going clockwise. Each relationship is a labelled card on
// the wire between the 2 ends, so a reader can drag a label aside to read the wire under it.
// Usage: node system-context.mjs <context.json> [<context.html>]
import { readFileSync, writeFileSync } from 'node:fs'
import { esc, inline, legend, page } from './board.mjs'

const [, , srcPath, outArg] = process.argv
if (!srcPath) {
  console.error('usage: node system-context.mjs <context.json> [<context.html>]')
  process.exit(2)
}
const outPath = outArg ?? srcPath.replace(/\.json$/, '') + '.html'
const d = JSON.parse(readFileSync(srcPath, 'utf8'))

const RX = 600
const RY = 360
const PAD_X = 190
const PAD_Y = 130
const SPREAD_X = 250
const SPREAD_Y = 60
// A label sits a little nearer the neighbour than the middle of its wire, because the system box is the larger one.
const TOWARD_NEIGHBOUR = 0.58
const KINDS = { context: 'Bounded context', actor: 'User', external: 'External system' }
const CX = PAD_X + RX
const CY = PAD_Y + RY

const ends = new Map([[d.system.id, { ...d.system, kind: 'system', cx: CX, cy: CY }]])
d.neighbours.forEach((n, i) => {
  const kind = n.kind ?? 'context'
  if (!KINDS[kind]) throw new Error(`the neighbour "${n.id}" has the kind "${kind}": use context, actor or external`)
  const angle = -Math.PI / 2 + (i * 2 * Math.PI) / d.neighbours.length
  ends.set(n.id, { ...n, kind, cx: Math.round(CX + RX * Math.cos(angle)), cy: Math.round(CY + RY * Math.sin(angle)), tint: kind === 'context' ? i % 10 : undefined })
})

// The relationships between the same 2 ends spread out across the line that joins them.
const pairs = new Map()
d.relations.forEach((r, i) => {
  for (const end of [r.from, r.to]) if (!ends.has(end)) throw new Error(`relation ${i + 1} names "${end}", which is neither the system nor a neighbour`)
  const key = [r.from, r.to].sort().join('|')
  pairs.set(key, [...(pairs.get(key) ?? []), i])
})
const place = new Map()
for (const [key, list] of pairs) {
  const [p, q] = key.split("|").map((id) => ends.get(id))
  const t = p.kind === "system" ? TOWARD_NEIGHBOUR : q.kind === "system" ? 1 - TOWARD_NEIGHBOUR : 0.5
  const len = Math.hypot(q.cx - p.cx, q.cy - p.cy) || 1
  const nx = -(q.cy - p.cy) / len
  const ny = (q.cx - p.cx) / len
  list.forEach((i, k) => {
    const off = (k - (list.length - 1) / 2) * (Math.abs(nx) * SPREAD_X + Math.abs(ny) * SPREAD_Y)
    place.set(i, [p.cx + (q.cx - p.cx) * t + nx * off, p.cy + (q.cy - p.cy) * t + ny * off])
  })
}

const icon = {
  actor: '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/></svg>',
  external: '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
}
const nodes = [...ends.values()]
  .map((e) => {
    const cls = e.kind === 'system' ? 'node system' : `node ${e.kind}${e.tint === undefined ? '' : ` c${e.tint}`}`
    const kind = e.kind === 'system' ? 'Bounded context' : KINDS[e.kind]
    return `<div class="${cls}" id="p-${esc(e.id)}" data-drag data-cx="${e.cx}" data-cy="${e.cy}">
  ${icon[e.kind] ?? ''}<span class="node-kind">${kind}</span><span class="node-name">${esc(e.name)}</span>${e.description ? `<span class="node-desc">${inline(e.description)}</span>` : ''}
</div>`
  })
  .join('\n')
const relations = d.relations
  .map((r, i) => {
    const [cx, cy] = place.get(i)
    return `<div class="rel" id="rel-${i + 1}" data-drag data-step="r${i + 1}" data-type="rel" data-from="p-${esc(r.from)}" data-to="p-${esc(r.to)}" data-cx="${Math.round(cx)}" data-cy="${Math.round(cy)}">${inline(r.label)}</div>`
  })
  .join('\n')

const W = 2 * (PAD_X + RX)
const H = 2 * (PAD_Y + RY)
const world = `<svg class="wires" width="${W}" height="${H}" aria-hidden="true"><defs><marker id="head-rel" class="head rel" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs></svg>
${nodes}
${relations}`

writeFileSync(
  outPath,
  page({
    title: d.title ?? `${d.system.name}: system context`,
    eyebrow: 'System context',
    heading: d.title ?? d.system.name,
    howto: d.summary ?? '',
    legend: legend([
      ['system', 'The bounded context'],
      ['ctx', 'Bounded context'],
      ['actor', 'User'],
      ['external', 'External system'],
    ]),
    world,
    worldSize: ` style="width:${W}px;height:${H}px"`,
    css: readFileSync(new URL('system-context.css', import.meta.url), 'utf8'),
    js: readFileSync(new URL('wires.js', import.meta.url), 'utf8'),
  }),
)
console.log(`wrote ${outPath}`)
