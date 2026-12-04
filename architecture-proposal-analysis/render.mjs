// Renders the Markdown source of an architecture proposal into one HTML file: the text, the
// sidebar, the table of contents and the diagrams, with the CSS and the script inline.
// It has no dependencies so that it runs from a fresh clone with Node alone.
// Usage: node render.mjs <source.md> [<page.html>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const [, , srcPath, outArg] = process.argv
if (!srcPath) {
  console.error('usage: node render.mjs <source.md> [<page.html>]')
  process.exit(2)
}
const outPath = outArg ?? srcPath.replace(/\.md$/, '') + '.html'
const here = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const fail = (line, message) => {
  throw new Error(`${srcPath}:${line}: ${message}`)
}

// ── inline text ──────────────────────────────────────────────────────────
function inline(text) {
  const codes = []
  let s = text.replace(/`([^`]+)`/g, (_, c) => {
    codes.push(`<code>${esc(c)}</code>`)
    return `\u0000${codes.length - 1}\u0000`
  })
  s = esc(s)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) =>
    /^https?:/.test(u) ? `<a href="${u}" target="_blank" rel="noreferrer">${t}</a>` : `<a href="${u}">${t}</a>`,
  )
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)])
}
const plain = (text) => text.replace(/`/g, '').replace(/\*\*/g, '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')

// ── blocks ───────────────────────────────────────────────────────────────
const LIST = /^(\s*)([-*]|\d+\.)\s+(.*)$/
const usedIds = new Map()
function slug(text) {
  const base =
    plain(text)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .trim()
      .replace(/\s+/g, '-') || 'section'
  const n = usedIds.get(base) ?? 0
  usedIds.set(base, n + 1)
  return n === 0 ? base : `${base}-${n + 1}`
}

// Parses lines into blocks. `first` is the line number of lines[0] in the source, for errors.
function parse(lines, first = 1) {
  const blocks = []
  let i = 0
  const startsBlock = (l) => /^(#{1,6}\s|```|>|\|)/.test(l) || LIST.test(l)
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    const heading = /^(#{1,6})\s+(.*?)\s*$/.exec(line)
    if (heading) {
      const collapsed = /\s*\{collapsed\}$/.test(heading[2])
      const text = heading[2].replace(/\s*\{collapsed\}$/, '')
      blocks.push({ type: 'heading', level: heading[1].length, text, collapsed, id: slug(text), line: first + i })
      i++
      continue
    }
    const fence = /^```(\S*)\s*(.*)$/.exec(line)
    if (fence) {
      const start = i
      const body = []
      i++
      while (i < lines.length && !/^```\s*$/.test(lines[i])) body.push(lines[i++])
      if (i === lines.length) fail(first + start, 'this code block is never closed with ```')
      i++
      blocks.push({ type: 'fence', lang: fence[1], arg: fence[2].trim(), body, line: first + start })
      continue
    }
    if (line.startsWith('>')) {
      const start = i
      const body = []
      while (i < lines.length && lines[i].startsWith('>')) body.push(lines[i++].replace(/^>\s?/, ''))
      blocks.push({ type: 'quote', blocks: parse(body, first + start) })
      continue
    }
    if (line.startsWith('|') && /^\|?\s*:?-{3,}/.test(lines[i + 1] ?? '')) {
      const cells = (l) =>
        l
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim())
      const head = cells(line)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].startsWith('|')) rows.push(cells(lines[i++]))
      blocks.push({ type: 'table', head, rows })
      continue
    }
    const item = LIST.exec(line)
    if (item) {
      const indent = item[1].length
      const ordered = /\d/.test(item[2])
      const items = []
      while (i < lines.length) {
        const m = LIST.exec(lines[i])
        if (!m || m[1].length !== indent || /\d/.test(m[2]) !== ordered) break
        const start = i
        const body = [m[3]]
        i++
        while (i < lines.length) {
          const l = lines[i]
          if (!l.trim()) {
            const next = lines[i + 1] ?? ''
            if (next.trim() && /^\s+/.exec(next)?.[0].length > indent) {
              body.push('')
              i++
              continue
            }
            break
          }
          const lead = /^\s*/.exec(l)[0].length
          if (lead <= indent && LIST.test(l)) break
          if (lead <= indent && startsBlock(l)) break
          body.push(l.slice(Math.min(lead, indent + m[2].length + 1)))
          i++
        }
        items.push({ number: ordered ? Number(m[2]) : undefined, blocks: parse(body, first + start) })
      }
      blocks.push({ type: 'list', ordered, start: items[0].number, items })
      continue
    }
    const para = []
    while (i < lines.length && lines[i].trim() && !(para.length && startsBlock(lines[i]))) para.push(lines[i++].trim())
    blocks.push({ type: 'para', text: para.join(' ') })
  }
  return blocks
}

// ── diagrams ─────────────────────────────────────────────────────────────
const CHAR_W = 7.4
const textW = (s) => s.length * CHAR_W

// A structure diagram: boxes in rows and the dependencies between them, each with an optional number.
//   title Option A: reminders reads the clinic's channels
//   box app = Reception app
//   box reminders = Reminders context
//   row app
//   row patients reminders clinics
//   1 app -> patients write RegisterOwner(owner, contact)
//   - reminders -> clinics read GetClinicChannels(clinic)
function structureDiagram(block) {
  const boxes = new Map()
  const rows = []
  const steps = []
  let title
  block.body.forEach((raw, n) => {
    const line = raw.trim()
    const at = block.line + 1 + n
    if (!line || line.startsWith('//')) return
    let m
    if ((m = /^title\s+(.*)$/.exec(line))) title = m[1]
    else if ((m = /^box\s+(\S+)\s*=\s*(.*)$/.exec(line))) boxes.set(m[1], { id: m[1], label: m[2] })
    else if ((m = /^row\s+(.*)$/.exec(line))) rows.push(m[1].split(/\s+/))
    else if ((m = /^(\d+|-)\s+(\S+)\s*->\s*(\S+)(?:\s+(read|write))?\s*(.*)$/.exec(line))) {
      steps.push({ n: m[1] === '-' ? undefined : m[1], from: m[2], to: m[3], kind: m[4], text: m[5], at })
    } else fail(at, `the structure diagram doesn't understand "${line}"`)
  })
  if (!rows.length) rows.push([...boxes.keys()])
  for (const row of rows) for (const id of row) if (!boxes.has(id)) fail(block.line, `the row places "${id}", which has no box line`)
  for (const s of steps) for (const id of [s.from, s.to]) if (!boxes.has(id)) fail(s.at, `"${id}" has no box line`)

  const PAD = 24
  const GAP_X = 120
  const GAP_Y = 110
  const H = 58
  for (const b of boxes.values()) b.w = Math.max(132, textW(b.label) + 32)
  const rowW = rows.map((r) => r.reduce((sum, id) => sum + boxes.get(id).w, 0) + GAP_X * (r.length - 1))
  const W = Math.max(...rowW) + PAD * 2
  rows.forEach((row, r) => {
    let x = (W - rowW[r]) / 2
    for (const id of row) {
      const b = boxes.get(id)
      Object.assign(b, { x, y: r * (H + GAP_Y), h: H, cx: x + b.w / 2, cy: r * (H + GAP_Y) + H / 2 })
      x += b.w + GAP_X
    }
  })
  // The height comes from what is drawn, because a bent arrow can rise above the first row.
  let minY = 0
  let maxY = rows.length * H + (rows.length - 1) * GAP_Y

  // Where the ray from the centre of b towards (tx, ty) leaves the box, with a small margin.
  const edge = (b, tx, ty) => {
    const dx = tx - b.cx
    const dy = ty - b.cy
    const sx = dx === 0 ? Infinity : (b.w / 2 + 6) / Math.abs(dx)
    const sy = dy === 0 ? Infinity : (b.h / 2 + 6) / Math.abs(dy)
    const s = Math.min(sx, sy)
    return [b.cx + dx * s, b.cy + dy * s]
  }
  const crossesABox = (a, c) =>
    [...boxes.values()].some((b) => {
      if (b === a || b === c || b.x === undefined) return false
      for (let t = 0.1; t < 0.95; t += 0.05) {
        const x = a.cx + (c.cx - a.cx) * t
        const y = a.cy + (c.cy - a.cy) * t
        if (x > b.x - 4 && x < b.x + b.w + 4 && y > b.y - 4 && y < b.y + b.h + 4) return true
      }
      return false
    })

  const pairs = new Map()
  for (const s of steps) {
    const key = [s.from, s.to].sort().join('|')
    pairs.set(key, [...(pairs.get(key) ?? []), s])
  }
  const arrows = []
  for (const group of pairs.values()) {
    group.forEach((s, k) => {
      const a = boxes.get(s.from)
      const c = boxes.get(s.to)
      if (a.x === undefined || c.x === undefined) fail(s.at, 'both ends of a step need a place in a row')
      const len = Math.hypot(c.cx - a.cx, c.cy - a.cy) || 1
      // The normal is taken from the sorted pair so that 2 opposite steps bend to opposite sides.
      const [p, q] = s.from < s.to ? [a, c] : [c, a]
      const nx = -(q.cy - p.cy) / len
      const ny = (q.cx - p.cx) / len
      let bend = (k - (group.length - 1) / 2) * 34
      if (crossesABox(a, c)) bend += 64 * (bend >= 0 ? 1 : -1) || 64
      const mx = (a.cx + c.cx) / 2 + nx * bend * 2
      const my = (a.cy + c.cy) / 2 + ny * bend * 2
      const [x1, y1] = bend ? edge(a, mx, my) : edge(a, c.cx, c.cy)
      const [x2, y2] = bend ? edge(c, mx, my) : edge(c, a.cx, a.cy)
      const d = bend ? `M${x1},${y1} Q${mx},${my} ${x2},${y2}` : `M${x1},${y1} L${x2},${y2}`
      const bx = bend ? 0.25 * x1 + 0.5 * mx + 0.25 * x2 : (x1 + x2) / 2
      const by = bend ? 0.25 * y1 + 0.5 * my + 0.25 * y2 : (y1 + y2) / 2
      minY = Math.min(minY, by - 14)
      maxY = Math.max(maxY, by + 14)
      arrows.push(
        `<path class="d-arrow d-arrow--${s.kind ?? 'call'}" d="${d}" marker-end="url(#d-head-${s.kind ?? 'call'})"/>` +
          (s.n ? `<circle class="d-badge" cx="${bx}" cy="${by}" r="11"/><text class="d-badge-text" x="${bx}" y="${by + 4}">${esc(s.n)}</text>` : ''),
      )
    })
  }
  const boxSvg = [...boxes.values()]
    .filter((b) => b.x !== undefined)
    .map(
      (b) =>
        `<rect class="d-box" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="8"/>` +
        `<text class="d-label" x="${b.cx}" y="${b.cy + 5}">${esc(b.label)}</text>`,
    )
    .join('')
  const kinds = { read: 'reads', write: 'writes' }
  const legend = steps.length
    ? `<ol class="d-steps">${steps
        .map(
          (s) =>
            `<li>${s.n ? `<span class="d-step-n">${esc(s.n)}</span>` : '<span class="d-step-n d-step-n--none"></span>'}<span><strong>${esc(boxes.get(s.from).label)}</strong> → <strong>${esc(boxes.get(s.to).label)}</strong>${s.kind ? ` <span class="d-kind d-kind--${s.kind}">${kinds[s.kind]}</span>` : ''}${s.text ? ` ${inline(s.text)}` : ''}</span></li>`,
        )
        .join('')}</ol>`
    : ''
  const heads = ['call', 'read', 'write']
    .map((k) => `<marker id="d-head-${k}" class="d-head d-head--${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker>`)
    .join('')
  const top = minY - PAD
  const Ht = maxY - minY + PAD * 2
  return figure(title, `<svg class="d-svg" viewBox="0 ${top} ${W} ${Ht}" width="${W}" role="img" aria-label="${esc(title ?? 'Structure diagram')}"><defs>${heads}</defs>${boxSvg}${arrows.join('')}</svg>${legend}`)
}

// A sequence diagram: participants, the messages between them in order, and notes.
//   title Sending a rabies reminder
//   participant reminders = Reminders context
//   reminders -> patients: GetDueVaccinations(date)
//   patients --> reminders: the due vaccinations
//   reminders -> reminders: picks the channel
//   note reminders: The rule decides the channel
function sequenceDiagram(block) {
  const parts = []
  const rows = []
  let title
  block.body.forEach((raw, n) => {
    const line = raw.trim()
    const at = block.line + 1 + n
    if (!line || line.startsWith('//')) return
    let m
    if ((m = /^title\s+(.*)$/.exec(line))) title = m[1]
    else if ((m = /^participant\s+(\S+)\s*=\s*(.*)$/.exec(line))) parts.push({ id: m[1], label: m[2] })
    else if ((m = /^note\s+(\S+)\s*:\s*(.*)$/.exec(line))) rows.push({ type: 'note', on: m[1], text: m[2], at })
    else if ((m = /^(\S+)\s*(-->|->)\s*(\S+)\s*:\s*(.*)$/.exec(line))) rows.push({ type: 'msg', from: m[1], to: m[3], reply: m[2] === '-->', text: m[4], at })
    else fail(at, `the sequence diagram doesn't understand "${line}"`)
  })
  const col = new Map(parts.map((p, i) => [p.id, i]))
  for (const r of rows) for (const id of r.type === 'note' ? [r.on] : [r.from, r.to]) if (!col.has(id)) fail(r.at, `"${id}" has no participant line`)
  let count = 0
  for (const r of rows) if (r.type === 'msg') r.label = `${++count}. ${r.text}`

  const PAD = 20
  const widths = parts.map((p) => Math.max(120, textW(p.label) + 28))
  const gaps = widths.slice(1).map((w, i) => (widths[i] + w) / 2 + 36)
  let rightExtra = 0
  for (const r of rows) {
    const need = textW(r.type === 'note' ? r.text : r.label)
    if (r.type === 'msg' && r.from !== r.to) {
      const [a, b] = [col.get(r.from), col.get(r.to)].sort((x, y) => x - y)
      const span = gaps.slice(a, b).reduce((s, g) => s + g, 0)
      if (span < need + 36) for (let g = a; g < b; g++) gaps[g] += (need + 36 - span) / (b - a)
    } else {
      const c = col.get(r.type === 'note' ? r.on : r.from)
      const want = r.type === 'note' ? need + 40 : need + 64
      if (c < gaps.length) gaps[c] = Math.max(gaps[c], want + 20)
      else rightExtra = Math.max(rightExtra, want - widths[c] / 2)
    }
  }
  const xs = [PAD + widths[0] / 2]
  gaps.forEach((g) => xs.push(xs.at(-1) + g))
  const W = xs.at(-1) + widths.at(-1) / 2 + Math.max(0, rightExtra) + PAD
  const top = PAD
  let y = top + 40 + 34
  const body = []
  for (const r of rows) {
    if (r.type === 'note') {
      const w = textW(r.text) + 20
      // A note is centred on its lifeline, unless that would push it past the left edge.
      const x = Math.max(xs[col.get(r.on)], PAD + w / 2)
      body.push(`<rect class="d-note" x="${x - w / 2}" y="${y - 14}" width="${w}" height="26" rx="4"/><text class="d-note-text" x="${x}" y="${y + 4}">${esc(r.text)}</text>`)
      y += 42
    } else if (r.from === r.to) {
      const x = xs[col.get(r.from)]
      body.push(
        `<path class="d-arrow d-arrow--${r.reply ? 'reply' : 'call'}" d="M${x},${y} h34 v22 h-30" marker-end="url(#d-head-call)"/><text class="d-msg d-msg--self" x="${x + 42}" y="${y + 15}">${esc(r.label)}</text>`,
      )
      y += 52
    } else {
      const x1 = xs[col.get(r.from)]
      const x2 = xs[col.get(r.to)]
      const dir = Math.sign(x2 - x1)
      body.push(
        `<path class="d-arrow d-arrow--${r.reply ? 'reply' : 'call'}" d="M${x1},${y} L${x2 - dir * 4},${y}" marker-end="url(#d-head-call)"/><text class="d-msg" x="${(x1 + x2) / 2}" y="${y - 8}">${esc(r.label)}</text>`,
      )
      y += 44
    }
  }
  const Ht = y + PAD
  const heads = parts
    .map(
      (p, i) =>
        `<line class="d-life" x1="${xs[i]}" y1="${top + 40}" x2="${xs[i]}" y2="${Ht - PAD}"/><rect class="d-box" x="${xs[i] - widths[i] / 2}" y="${top}" width="${widths[i]}" height="40" rx="8"/><text class="d-label" x="${xs[i]}" y="${top + 25}">${esc(p.label)}</text>`,
    )
    .join('')
  const defs = `<defs><marker id="d-head-call" class="d-head d-head--call" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z"/></marker></defs>`
  return figure(title, `<svg class="d-svg" viewBox="0 0 ${W} ${Ht}" width="${W}" role="img" aria-label="${esc(title ?? 'Sequence diagram')}">${defs}${heads}${body.join('')}</svg>`)
}

// A live preview of a board that a diagram tool generated. The board fits itself into the frame and
// ignores the mouse, so the page scrolls over it. A click on the preview opens the board.
function boardPreview(b) {
  const file = /^file\s+(\S+)$/.exec(b.body.find((l) => l.trim()) ?? '')?.[1]
  if (!file) fail(b.line + 1, 'a board preview needs a line "file <board.html>"')
  const path = join(dirname(srcPath), file)
  if (!existsSync(path)) fail(b.line + 1, `there's no board at ${path}: generate it with a diagram tool first`)
  const html = readFileSync(path, 'utf8')
  const strip = (s) => s?.replace(/<[^>]+>/g, '').trim() ?? ''
  const kind = strip(/<div class="eyebrow">([\s\S]*?)<\/div>/.exec(html)?.[1])
  const title = strip(/<h1>([\s\S]*?)<\/h1>/.exec(html)?.[1])
  return `<figure class="board-preview"><iframe src="${esc(file)}" loading="lazy" tabindex="-1" aria-hidden="true"></iframe><figcaption><span class="board-preview__kind">${esc(kind)}</span><span class="board-preview__title">${esc(title)}</span><span class="board-preview__open">Open the board →</span></figcaption><a class="board-preview__link" href="${esc(file)}" aria-label="Open the board: ${esc(title)}"></a></figure>`
}

const figure = (title, inner) => `<figure class="diagram">${title ? `<figcaption>${inline(title)}</figcaption>` : ''}<div class="diagram__scroll">${inner}</div></figure>`

// ── rendering ────────────────────────────────────────────────────────────
function renderBlock(b) {
  switch (b.type) {
    case 'para':
      return `<p>${inline(b.text)}</p>`
    case 'quote':
      return `<blockquote>${renderBlocks(b.blocks)}</blockquote>`
    case 'table':
      return `<div class="table"><table><thead><tr>${b.head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${b.rows
        .map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`)
        .join('')}</tbody></table></div>`
    case 'list': {
      const tag = b.ordered ? 'ol' : 'ul'
      const start = b.ordered && b.start !== 1 ? ` start="${b.start}"` : ''
      return `<${tag}${start}>${b.items
        .map((it) => `<li>${it.blocks.length === 1 && it.blocks[0].type === 'para' ? inline(it.blocks[0].text) : renderBlocks(it.blocks)}</li>`)
        .join('')}</${tag}>`
    }
    case 'fence':
      if (b.lang === 'diagram' && b.arg === 'structure') return structureDiagram(b)
      if (b.lang === 'diagram' && b.arg === 'sequence') return sequenceDiagram(b)
      if (b.lang === 'diagram' && b.arg === 'board') return boardPreview(b)
      if (b.lang === 'diagram') fail(b.line, `there's no "${b.arg}" diagram: use structure, sequence or board`)
      return `<pre class="code"><code>${esc(b.body.join('\n'))}</code></pre>`
    case 'heading':
      return `<h${b.level} id="${b.id}">${inline(b.text)}</h${b.level}>`
  }
}

// A heading of level 2 to 4 opens a section that runs to the next heading of the same level or higher.
function renderBlocks(blocks) {
  let out = ''
  let i = 0
  while (i < blocks.length) {
    const b = blocks[i]
    if (b.type === 'heading' && b.level >= 2 && b.level <= 4) {
      let j = i + 1
      while (j < blocks.length && !(blocks[j].type === 'heading' && blocks[j].level <= b.level)) j++
      const inner = renderBlocks(blocks.slice(i + 1, j))
      const h = renderBlock(b)
      out += b.collapsed
        ? `<details class="fold fold--${b.level}"><summary>${h}</summary>${inner}</details>`
        : `<section class="section--${b.level}">${h}${inner}</section>`
      i = j
    } else {
      out += renderBlock(b)
      i++
    }
  }
  return out
}

// ── the page ─────────────────────────────────────────────────────────────
const lines = readFileSync(srcPath, 'utf8').replace(/\r\n/g, '\n').split('\n')
const blocks = parse(lines)
const h1 = blocks.findIndex((b) => b.type === 'heading' && b.level === 1)
if (h1 === -1) fail(1, 'the source needs a "# " title')
const title = blocks[h1].text
const rest = blocks.filter((_, i) => i !== h1)
const firstSection = rest.findIndex((b) => b.type === 'heading' && b.level === 2)
const intro = firstSection === -1 ? rest : rest.slice(0, firstSection)
const sections = firstSection === -1 ? [] : rest.slice(firstSection)

const headings = sections.filter((b) => b.type === 'heading' && b.level >= 2 && b.level <= 4)
const groups = []
for (const h of headings) {
  if (h.level === 2) groups.push({ top: h, children: [] })
  else groups.at(-1)?.children.push(h)
}
const sideNav = groups
  .map((g) => {
    const top = `<a href="#${g.top.id}" data-target="${g.top.id}">${esc(plain(g.top.text))}</a>`
    if (!g.children.length) return `<li class="nav__group"><div class="nav__row">${top}</div></li>`
    const children = g.children
      .map((h) => `<li class="nav__item nav__item--${h.level}"><a href="#${h.id}" data-target="${h.id}" data-group="${g.top.id}">${esc(plain(h.text))}</a></li>`)
      .join('')
    return `<li class="nav__group"><div class="nav__row">${top}<button class="nav__toggle" type="button" aria-expanded="false" aria-label="Show the sub-sections of ${esc(plain(g.top.text))}">›</button></div><ul class="nav__children" hidden>${children}</ul></li>`
  })
  .join('\n')
const toc = groups.length
  ? `<nav class="toc" aria-label="Table of contents"><p class="toc__title">Table of contents</p><ol>${groups
      .map((g) => {
        const subs = g.children.filter((h) => h.level === 3)
        return `<li><a href="#${g.top.id}">${inline(g.top.text)}</a>${subs.length ? `<ol>${subs.map((h) => `<li><a href="#${h.id}">${inline(h.text)}</a></li>`).join('')}</ol>` : ''}</li>`
      })
      .join('')}</ol></nav>`
  : ''

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(plain(title))}</title>
<style>
${here('page.css')}
</style>
</head>
<body>
<div class="layout">
<nav class="nav" aria-label="Sections">
<a class="nav__title" href="#top">${esc(plain(title))}</a>
<ul>
${sideNav}
</ul>
</nav>
<main class="reading" id="top">
<article class="text">
<h1>${inline(title)}</h1>
${renderBlocks(intro)}
${toc}
${renderBlocks(sections)}
</article>
</main>
</div>
<script>
${here('page.js')}
</script>
</body>
</html>
`
writeFileSync(outPath, page)
console.log(`wrote ${outPath}`)
