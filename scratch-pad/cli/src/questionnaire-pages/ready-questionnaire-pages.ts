import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { readyQuestionnairePageIds } from './questionnaire-page'

// The ids of the questionnaire pages that the agent has made ready with the command `ready`
export function readyQuestionnairePages(folder: ScratchPadFolder): ReadonlySet<string> {
  return readyQuestionnairePageIds(folder.read((pad) => pad.readEvents()))
}
