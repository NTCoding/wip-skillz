// Pan, zoom and drag. Drag the background to pan, scroll or pinch to zoom, and drag
// any element with a data-drag attribute to move it. Moved elements keep their place in
// localStorage until "Reset layout". A move dispatches "board:change" on the world.
{
  // In a frame, the board is a preview on another page: board.css hides the controls and the diagram fills the frame.
  const preview = self !== top
  if (preview) document.documentElement.classList.add('preview')
  const board = document.querySelector('.board')
  const world = board.querySelector('.world')
  const topbar = document.querySelector('.topbar')
  const zoomLabel = document.querySelector('.toolbar .zoom')
  const store = 'board:' + location.pathname
  const view = { x: 0, y: 0, k: 1 }
  const MIN = 0.2
  const MAX = 3

  const apply = () => {
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.k})`
    world.dataset.k = view.k
    board.style.backgroundSize = `${24 * view.k}px ${24 * view.k}px`
    board.style.backgroundPosition = `${view.x}px ${view.y}px`
    if (zoomLabel) zoomLabel.textContent = Math.round(view.k * 100) + '%'
  }
  const zoomAt = (k, px, py) => {
    const next = Math.min(MAX, Math.max(MIN, k))
    view.x = px - ((px - view.x) * next) / view.k
    view.y = py - ((py - view.y) * next) / view.k
    view.k = next
    apply()
  }
  // A preview fits the cards, rather than the whole world, so that it has no empty band around the diagram.
  const bounds = () => {
    if (!preview) return [0, 0, world.offsetWidth, world.offsetHeight]
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const el of world.children) {
      if (el.tagName === 'svg') continue
      const x = el.offsetLeft + Number(el.dataset.dx || 0)
      const y = el.offsetTop + Number(el.dataset.dy || 0)
      ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + el.offsetWidth), Math.max(y1, y + el.offsetHeight)]
    }
    return [x0, y0, x1, y1]
  }
  const fit = () => {
    const [x0, y0, x1, y1] = bounds()
    const w = x1 - x0
    const h = y1 - y0
    // The page that holds the preview sets the height of the frame from the shape of the diagram.
    if (preview) parent.postMessage({ boardPreview: location.href, ratio: h / w }, '*')
    const margin = preview ? 24 : 96
    const k = Math.min((board.clientWidth - margin) / w, (board.clientHeight - margin) / h, 1)
    view.k = Math.max(MIN, k)
    view.x = (board.clientWidth - w * view.k) / 2 - x0 * view.k
    view.y = Math.max(margin / 2, (board.clientHeight - h * view.k) / 2) - y0 * view.k
    apply()
  }

  // ── element offsets ──
  const saved = JSON.parse(localStorage.getItem(store) || '{}')
  const offset = (el, dx, dy) => {
    el.dataset.dx = dx
    el.dataset.dy = dy
    el.style.translate = dx || dy ? `${dx}px ${dy}px` : ''
  }
  const changed = () => world.dispatchEvent(new CustomEvent('board:change'))
  const save = () => {
    const all = {}
    for (const el of world.querySelectorAll('[data-drag][id]')) {
      if (Number(el.dataset.dx) || Number(el.dataset.dy)) all[el.id] = [Number(el.dataset.dx), Number(el.dataset.dy)]
    }
    localStorage.setItem(store, JSON.stringify(all))
  }

  // Elements placed by their centre (data-cx, data-cy) are centred once their size is known.
  for (const el of world.querySelectorAll('[data-cx]')) {
    el.style.left = Number(el.dataset.cx) - el.offsetWidth / 2 + 'px'
    el.style.top = Number(el.dataset.cy) - el.offsetHeight / 2 + 'px'
  }
  for (const [id, [dx, dy]] of Object.entries(saved)) {
    const el = document.getElementById(id)
    if (el) offset(el, dx, dy)
  }

  // ── pointer ──
  let gesture = null
  board.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    const el = e.target.closest('[data-drag]')
    gesture = el
      ? { kind: 'drag', el, x: e.clientX, y: e.clientY, dx: Number(el.dataset.dx || 0), dy: Number(el.dataset.dy || 0), moved: false }
      : { kind: 'pan', x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }
    board.setPointerCapture(e.pointerId)
    if (!el) board.classList.add('panning')
  })
  board.addEventListener('pointermove', (e) => {
    if (!gesture) return
    const mx = e.clientX - gesture.x
    const my = e.clientY - gesture.y
    if (gesture.kind === 'pan') {
      view.x = gesture.vx + mx
      view.y = gesture.vy + my
      apply()
      return
    }
    if (!gesture.moved && Math.hypot(mx, my) < 3) return
    gesture.moved = true
    gesture.el.classList.add('dragging')
    offset(gesture.el, gesture.dx + mx / view.k, gesture.dy + my / view.k)
    changed()
  })
  const end = () => {
    if (gesture?.kind === 'drag') {
      gesture.el.classList.remove('dragging')
      if (gesture.moved) save()
    }
    gesture = null
    board.classList.remove('panning')
  }
  board.addEventListener('pointerup', end)
  board.addEventListener('pointercancel', end)

  board.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const r = board.getBoundingClientRect()
      // The wheel always zooms. A notch is capped so that it doesn't jump, while a pinch zooms smoothly.
      const d = Math.max(-60, Math.min(60, e.deltaY))
      zoomAt(view.k * Math.exp(-d * 0.004), e.clientX - r.left, e.clientY - r.top)
    },
    { passive: false },
  )

  // ── toolbar and keys ──
  const centre = () => [board.clientWidth / 2, board.clientHeight / 2]
  const actions = {
    in: () => zoomAt(view.k * 1.2, ...centre()),
    out: () => zoomAt(view.k / 1.2, ...centre()),
    fit,
    reset: () => {
      localStorage.removeItem(store)
      for (const el of world.querySelectorAll('[data-drag]')) offset(el, 0, 0)
      changed()
      fit()
    },
  }
  document.querySelector('.toolbar')?.addEventListener('click', (e) => actions[e.target.closest('button')?.dataset.act]?.())
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea')) return
    if (e.key === '+' || e.key === '=') actions.in()
    if (e.key === '-') actions.out()
    if (e.key === '0' || e.key === 'f') actions.fit()
  })

  // The board and any side panel start under the top bar, whose height depends on its text.
  const place = () => document.documentElement.style.setProperty('--top', (topbar?.offsetHeight ?? 0) + 'px')
  window.addEventListener('resize', place)
  if (preview) window.addEventListener('resize', fit)
  place()
  fit()
  changed()
}
