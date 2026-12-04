// Draws a wire for each card that has data-from and data-to: from the sender to the card, then from
// the card to the receiver, again after every move. The card's data-type picks the colour of the wire.
// A card with data-beside is a label beside its wire rather than on it, so the wire stays whole. The
// value is the side of the wire that the label sits on: above, below, left or right.
// Pointing at a card or a list item with a data-step highlights that step and dims the rest.
{
  const world = document.querySelector('.world')
  const svg = world.querySelector('.wires')
  const NS = 'http://www.w3.org/2000/svg'
  const scale = () => Number(world.dataset.k || 1)
  const box = (el) => {
    const r = el.getBoundingClientRect()
    const w = world.getBoundingClientRect()
    const k = scale()
    return { cx: (r.left - w.left + r.width / 2) / k, cy: (r.top - w.top + r.height / 2) / k, hw: r.width / 2 / k, hh: r.height / 2 / k }
  }
  // Where the line from the centre of b towards (tx, ty) leaves b, with a margin.
  const edge = (b, tx, ty, m) => {
    const dx = tx - b.cx
    const dy = ty - b.cy
    if (!dx && !dy) return [b.cx, b.cy]
    const s = Math.min(dx ? (b.hw + m) / Math.abs(dx) : Infinity, dy ? (b.hh + m) / Math.abs(dy) : Infinity)
    return [b.cx + dx * s, b.cy + dy * s]
  }
  const GAP = 6
  // Runs before board.js centres the cards: moves each label off the point of its wire, by its own size.
  for (const card of world.querySelectorAll('[data-beside]')) {
    const s = card.dataset.beside || 'above'
    card.dataset.side = s
    const dy = card.offsetHeight / 2 + GAP
    const dx = card.offsetWidth / 2 + GAP
    if (s === 'above' || s === 'below') card.dataset.cy = Number(card.dataset.cy) + (s === 'above' ? -dy : dy)
    else card.dataset.cx = Number(card.dataset.cx) + (s === 'left' ? -dx : dx)
  }
  // The point that a wire passes through: the centre of a card on its wire, or the point next to a label.
  const anchor = (card, c) => {
    if (card.dataset.side === 'above') return { cx: c.cx, cy: c.cy + c.hh + GAP, hw: 0, hh: 0 }
    if (card.dataset.side === 'below') return { cx: c.cx, cy: c.cy - c.hh - GAP, hw: 0, hh: 0 }
    if (card.dataset.side === 'right') return { cx: c.cx - c.hw - GAP, cy: c.cy, hw: 0, hh: 0 }
    if (card.dataset.side === 'left') return { cx: c.cx + c.hw + GAP, cy: c.cy, hw: 0, hh: 0 }
    return c
  }
  const path = (cls) => {
    const p = document.createElementNS(NS, 'path')
    p.setAttribute('class', cls)
    return p
  }
  const wires = [...world.querySelectorAll('[data-from][data-to]')].map((card) => {
    const g = document.createElementNS(NS, 'g')
    g.setAttribute('class', `wire ${card.dataset.type}`)
    if (card.dataset.step) g.dataset.step = card.dataset.step
    const into = path('in')
    const out = path('out')
    out.setAttribute('marker-end', `url(#head-${card.dataset.type})`)
    g.append(into, out)
    svg.append(g)
    return { card, into, out, from: document.getElementById(card.dataset.from), to: document.getElementById(card.dataset.to) }
  })
  // A label beside its wire gets a straight wire, parallel to the line between the 2 ends and moved
  // sideways to pass the label. The move stays inside both ends, so the wire still meets them.
  const parallel = (w) => {
    const a = box(w.from)
    const b = box(w.to)
    const c = anchor(w.card, box(w.card))
    const len = Math.hypot(b.cx - a.cx, b.cy - a.cy) || 1
    const nx = -(b.cy - a.cy) / len
    const ny = (b.cx - a.cx) / len
    const reach = (e) => Math.abs(nx) * e.hw + Math.abs(ny) * e.hh
    const limit = 0.8 * Math.min(reach(a), reach(b))
    const off = Math.max(-limit, Math.min(limit, (c.cx - a.cx) * nx + (c.cy - a.cy) * ny))
    const p = { ...a, cx: a.cx + nx * off, cy: a.cy + ny * off }
    const q = { ...b, cx: b.cx + nx * off, cy: b.cy + ny * off }
    w.into.setAttribute('d', '')
    w.out.setAttribute('d', `M${edge(p, q.cx, q.cy, 6)} L${edge(q, p.cx, p.cy, 8)}`)
  }
  const draw = () => {
    for (const w of wires) {
      if (w.card.dataset.side) {
        parallel(w)
        continue
      }
      const a = box(w.from)
      const c = box(w.card)
      const b = box(w.to)
      w.into.setAttribute('d', `M${edge(a, c.cx, c.cy, 6)} L${edge(c, a.cx, a.cy, 0)}`)
      w.out.setAttribute('d', `M${edge(c, b.cx, b.cy, 0)} L${edge(b, c.cx, c.cy, 8)}`)
    }
  }
  let queued = false
  world.addEventListener('board:change', () => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      draw()
    })
  })

  let lit = null
  const light = (n) => {
    if (n === lit) return
    lit = n
    document.body.classList.toggle('focusing', Boolean(n))
    for (const el of document.querySelectorAll('[data-step]')) el.classList.toggle('lit', el.dataset.step === n)
  }
  document.addEventListener('pointerover', (e) => light(e.target.closest('[data-step]')?.dataset.step ?? null))
}
