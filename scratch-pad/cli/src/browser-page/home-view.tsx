import { Notice, ReadingColumn } from './design-system/design-system'
import { useLoadedValue } from './loaded-value'
import { LoadingView } from './pad-views'

interface HomeViewProps {
  readonly home: string
  // The folder of the server, which the page passes as the subject of the load
  readonly loadPads: (home: string) => Promise<string[]>
}

// The home page lists the scratch pads in the home of the server so Nick can open one. The list is
// the only thing on the page, so it doesn't have the top bar or the sidebar of a scratch pad.
export function HomeView({ home, loadPads }: HomeViewProps) {
  const loaded = useLoadedValue(home, 0, loadPads)
  if (loaded.status !== 'loaded') {
    return <LoadingView loaded={loaded} />
  }
  return (
    <ReadingColumn>
      <h1>Scratch pads</h1>
      <p>{home}</p>
      {loaded.value.length === 0 ? (
        <Notice tone="info">There aren’t any scratch pads in this folder yet.</Notice>
      ) : (
        <ul>
          {loaded.value.map((name) => (
            <li key={name}>
              <a href={`/${encodeURIComponent(name)}/`}>{name}</a>
            </li>
          ))}
        </ul>
      )}
    </ReadingColumn>
  )
}
