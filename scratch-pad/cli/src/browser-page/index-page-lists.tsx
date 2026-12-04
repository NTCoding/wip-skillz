import { type PageSummary } from './api-responses'
import { type PadAddresses } from './browser-route'
import { FullTree, type Navigate, PageList } from './design-system/design-system'
import { fullTreeNodes, pageListEntries } from './page-tree'

interface IndexPageListsProps {
  readonly pages: readonly PageSummary[]
  readonly addresses: PadAddresses
  readonly onNavigate: Navigate
  // An export of one page leaves the lists out, because every link would leave the file.
  readonly withPageLists: boolean
}

// The list of the pages and the full tree, which the index page shows under its text.
export function IndexPageLists(props: IndexPageListsProps) {
  if (!props.withPageLists) {
    return null
  }
  return (
    <>
      <PageList
        label="Pages"
        entries={pageListEntries(props.addresses, props.pages)}
        onNavigate={props.onNavigate}
      />
      <FullTree
        label="Full tree"
        nodes={fullTreeNodes(props.addresses, props.pages)}
        onNavigate={props.onNavigate}
      />
    </>
  )
}
