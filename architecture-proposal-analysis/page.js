// The sidebar starts with only the top-level sections. A toggle opens the sub-sections of one,
// and the highlight stays on the top-level entry while its sub-sections are hidden.
{
  const nav = document.querySelector('.nav')
  const links = new Map([...nav.querySelectorAll('a[data-target]')].map((a) => [a.dataset.target, a]))
  const visible = (el) => el.getClientRects().length > 0
  const markCurrent = () => {
    const targets = [...links.keys()].map((id) => document.getElementById(id)).filter((t) => t && visible(t))
    let current = targets[0]
    for (const t of targets) if (t.getBoundingClientRect().top <= 120) current = t
    const link = current && links.get(current.id)
    const groupId = link && (link.dataset.group || current.id)
    const childHidden = link && link.closest('[hidden]') !== null
    for (const [id, a] of links) {
      const isCurrent = id === current?.id && !childHidden
      const isGroup = childHidden && id === groupId
      a.setAttribute('aria-current', String(isCurrent || isGroup))
    }
  }
  let queued = false
  window.addEventListener(
    'scroll',
    () => {
      if (queued) return
      queued = true
      requestAnimationFrame(() => {
        queued = false
        markCurrent()
      })
    },
    { passive: true },
  )
  nav.addEventListener('click', (event) => {
    const button = event.target.closest('.nav__toggle')
    if (!button) return
    const open = button.getAttribute('aria-expanded') !== 'true'
    button.setAttribute('aria-expanded', String(open))
    button.closest('.nav__group').querySelector('.nav__children').hidden = !open
    markCurrent()
  })
  // A link to a heading inside a collapsed section opens that section first.
  const reveal = (id) => {
    const target = document.getElementById(id)
    if (!target) return
    for (let el = target.parentElement; el; el = el.parentElement) if (el.tagName === 'DETAILS') el.open = true
  }
  document.addEventListener('click', (event) => {
    const a = event.target.closest('a[href^="#"]')
    if (a) reveal(decodeURIComponent(a.getAttribute('href').slice(1)))
  })
  if (location.hash) reveal(decodeURIComponent(location.hash.slice(1)))
  document.addEventListener('toggle', markCurrent, true)
  markCurrent()
}

// A board preview tells the page the shape of its diagram, so that the frame has no empty band.
window.addEventListener('message', (e) => {
  const { boardPreview, ratio } = e.data ?? {}
  if (!boardPreview || !(ratio > 0)) return
  for (const frame of document.querySelectorAll('.board-preview iframe')) {
    if (frame.contentWindow !== e.source) continue
    const height = Math.round(Math.min(720, Math.max(240, frame.clientWidth * ratio + 24)))
    if (Math.abs(frame.clientHeight - height) > 2) frame.style.height = height + 'px'
  }
})
