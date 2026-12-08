import { type PageLink } from '../rendered-page/page-links'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { renderedDetails } from './progress-tracker-of'

interface ImprovementOnTab {
  readonly number: number
  readonly time: string
  readonly title: string
  readonly details: string | undefined
  readonly html: string | undefined
  readonly links: readonly PageLink[]
}

interface NoteOnTab {
  readonly id: string
  readonly type: 'grammar' | 'improvement'
  readonly page: string
  readonly text: string
  readonly time: string
  readonly outcome: string | undefined
}

interface ImprovementsTab {
  readonly improvements: readonly ImprovementOnTab[]
  readonly notes: readonly NoteOnTab[]
}

export function improvementsOf(folder: ScratchPadFolder): ImprovementsTab {
  const { improvements, threads } = folder.read((pad) => ({
    improvements: pad.readImprovements(),
    threads: pad.readThreads(),
  }))
  return {
    improvements: improvements.map((improvement) => {
      const details = renderedDetails(folder, improvement.details)
      return {
        number: improvement.number,
        time: improvement.time,
        title: improvement.title,
        details: improvement.details,
        html: details?.html,
        links: details?.links ?? [],
      }
    }),
    notes: threads.flatMap((thread) =>
      thread.type === 'comment'
        ? []
        : [
            {
              id: thread.id,
              type: thread.type,
              page: thread.page,
              text: thread.messages[0].text,
              time: thread.messages[0].time,
              outcome: thread.outcome,
            },
          ],
    ),
  }
}
