import { Notice, PadList, ReadingColumn } from './design-system/design-system'
import { useLoadedValue } from './loaded-value'
import { LoadingView } from './pad-views'
import { padNameParts } from './pad-name'

interface HomeViewProps {
  readonly home: string
  // The folder of the server, which the page passes as the subject of the load
  readonly loadPads: (home: string) => Promise<string[]>
}

function countedPads(count: number): string {
  return count === 1 ? '1 scratch pad' : `${count} scratch pads`
}

// The home page lists the scratch pads in the home of the server so Nick can open one. The list is
// the only thing on the page, so it doesn't have the top bar or the sidebar of a scratch pad.
export function HomeView({ home, loadPads }: HomeViewProps) {
  const loaded = useLoadedValue(home, 0, loadPads)
  if (loaded.status !== 'loaded') {
    return <LoadingView loaded={loaded} />
  }
  const entries = loaded.value.map((name) => ({
    href: `/${encodeURIComponent(name)}/`,
    ...padNameParts(name),
  }))
  return (
    <ReadingColumn>
      <h1>Scratch pads</h1>
      <p>
        {countedPads(entries.length)} in {home}
      </p>
      {entries.length === 0 ? (
        <Notice tone="info">There aren’t any scratch pads in this folder yet.</Notice>
      ) : (
        <PadList label="Scratch pads" entries={entries} />
      )}
    </ReadingColumn>
  )
}
