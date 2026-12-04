// The side panel folds to a narrow strip and back. The board takes the width that the panel frees,
// and the panel stays folded or open on the next visit.
{
  const button = document.querySelector('.panel-toggle')
  const key = 'panel:' + location.pathname
  const set = (open) => {
    document.body.classList.toggle('panel-closed', !open)
    button.setAttribute('aria-expanded', String(open))
    button.setAttribute('aria-label', open ? 'Hide the steps' : 'Show the steps')
    localStorage.setItem(key, open ? 'open' : 'closed')
  }
  button.addEventListener('click', () => set(document.body.classList.contains('panel-closed')))
  set(localStorage.getItem(key) !== 'closed')
}
