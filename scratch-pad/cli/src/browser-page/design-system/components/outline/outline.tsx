import { navigationClick, type Navigate } from '../../navigation-click'
import { Icon } from '../icon/icon'
import { type ContentsEntry } from '../table-of-contents/table-of-contents'
import './outline.css'

// The state of a decision whose question is a heading of the page. A decision that waits for Nick
// is the only one that he can answer, so it's the only one that the button above the bars goes to.
export type OutlineDecisionState = 'open' | 'changes-requested' | 'decided'

export interface OutlineEntry extends ContentsEntry {
  // The state of the decision that the heading asks, if the heading asks one
  readonly decision?: OutlineDecisionState | undefined
}

// The decision that Nick has to answer next, with the number of decisions that wait for him
export interface NextDecision {
  readonly id: string
  readonly waiting: number
}

interface OutlineProps {
  readonly label: string
  readonly entries: readonly OutlineEntry[]
  readonly currentId: string | undefined
  readonly hrefOf: (id: string) => string
  readonly onNavigate: Navigate
  readonly nextDecision: NextDecision | undefined
}

const decisionLabels: Readonly<Record<OutlineDecisionState, string>> = {
  open: 'Decision',
  'changes-requested': 'Changes requested',
  decided: 'Decided',
}

function waitingText(waiting: number): string {
  return waiting === 1 ? '1 decision waits for you' : `${waiting} decisions wait for you`
}

// The mini map of the page. Each bar is a section, and the bar of the current section is
// highlighted. A dot beside a bar shows that the heading asks a decision: a filled dot is a
// decision that waits for Nick. The bar of a section goes to that section, and so does the label of
// a decision in the card, so Nick reaches a decision from the map as well as from the card. The
// button above the bars goes to the next decision that waits for Nick, which is how he moves from
// one decision to the next without scrolling the page.
export function Outline({
  label,
  entries,
  currentId,
  hrefOf,
  onNavigate,
  nextDecision,
}: OutlineProps) {
  // A page with a single section doesn't get a map of bars, but the button to the next decision is
  // still the shortest way to the decision that waits for Nick.
  if (entries.length < 2 && nextDecision === undefined) {
    return null
  }
  return (
    <nav className="outline" aria-label={label}>
      {nextDecision !== undefined && (
        <div className="outline__next-row">
          <button
            type="button"
            className="outline__next"
            aria-label={`${waitingText(nextDecision.waiting)}. Go to the next one.`}
            onClick={() => onNavigate(hrefOf(nextDecision.id))}
          >
            <Icon name="decision" />
            <span aria-hidden="true">{nextDecision.waiting}</span>
          </button>
        </div>
      )}
      <div className="outline__bars" aria-hidden="true">
        {entries.map((entry) => (
          <a
            key={entry.id}
            className="outline__bar-link"
            href={hrefOf(entry.id)}
            tabIndex={-1}
            onClick={navigationClick(hrefOf(entry.id), onNavigate)}
          >
            <span
              className="outline__bar"
              data-level={entry.level}
              data-current={entry.id === currentId}
            >
              {entry.decision !== undefined && (
                <span className="outline__decision-dot" data-state={entry.decision} />
              )}
            </span>
          </a>
        ))}
      </div>
      <div className="outline__card">
        <ul className="outline__list">
          {entries.map((entry) => (
            <li key={entry.id} className="outline__entry" data-level={entry.level}>
              <a
                className="outline__link"
                href={hrefOf(entry.id)}
                aria-current={entry.id === currentId ? 'location' : undefined}
                onClick={navigationClick(hrefOf(entry.id), onNavigate)}
              >
                {entry.text}
              </a>
              {entry.decision !== undefined && (
                <a
                  className="outline__decision"
                  data-state={entry.decision}
                  href={hrefOf(entry.id)}
                  onClick={navigationClick(hrefOf(entry.id), onNavigate)}
                >
                  {decisionLabels[entry.decision]}
                </a>
              )}
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
