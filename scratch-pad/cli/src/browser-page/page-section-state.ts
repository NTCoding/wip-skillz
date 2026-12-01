import { useState } from 'react'
import { type PageAddress } from './current-section'
import { collapsedSectionsOf, type PageSection } from './page-sections'

// The sections that are collapsed, which the page keeps as it shows them, and the function that
// collapses or expands a section when Nick presses the control beside its title.
export interface PageSectionState {
  readonly closed: ReadonlySet<string>
  readonly onToggle: (id: string, open: boolean) => void
}

interface CollapsedSections {
  // The ids of the sections that are not on the page
  readonly closed: ReadonlySet<string>
  readonly toggle: (id: string, open: boolean) => void
  // Closes every section on the page, or opens every one of them when they are all closed
  readonly toggleAll: () => void
}

function without(current: ReadonlySet<string>, id: string): ReadonlySet<string> {
  return new Set([...current].filter((each) => each !== id))
}

// The sections that Nick has collapsed. The page starts with the sections that the agent collapsed
// with the marker after the heading, apart from the sections that the address points into, because
// a link to a section opens it. A page that the agent saves again starts with the agent's choice,
// and following a link opens the section that it points into.
export function useCollapsedSections(
  sections: readonly PageSection[],
  // The ids of the sections that a link to the address opens
  opening: readonly string[],
  body: Element,
  address: PageAddress,
): CollapsedSections {
  const initialState = (): ReadonlySet<string> =>
    new Set([...collapsedSectionsOf(sections)].filter((id) => !opening.includes(id)))
  const [closed, setClosed] = useState<ReadonlySet<string>>(initialState)
  const [shownBody, setShownBody] = useState(body)
  const [followed, setFollowed] = useState(address)
  if (shownBody !== body) {
    setShownBody(body)
    setClosed(initialState())
  }
  if (followed.navigations !== address.navigations) {
    setFollowed(address)
    setClosed((current) => new Set([...current].filter((id) => !opening.includes(id))))
  }
  const toggle = (id: string, open: boolean): void => {
    setClosed((current) => (open ? without(current, id) : new Set([...current, id])))
  }
  const toggleAll = (): void => {
    setClosed((current) =>
      sections.every((section) => current.has(section.id))
        ? new Set()
        : new Set(sections.map((section) => section.id)),
    )
  }
  return { closed, toggle, toggleAll }
}
