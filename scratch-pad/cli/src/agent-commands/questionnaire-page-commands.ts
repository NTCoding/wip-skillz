import { readyQuestionnairePages } from '../questionnaire-pages/ready-questionnaire-pages'
import { renderPage } from '../rendered-page/rendered-page'
import { pageLink, textWithLink, type ItemLinks } from '../item-links/item-links'
import { ScratchPadError } from '../scratch-pad-error'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { readyProblemLines } from './decision-page-commands'

export class UnknownQuestionnairePageError extends ScratchPadError {
  constructor(id: string) {
    super(
      `There isn't any questionnaire page with the id ${id}. Create one with page <parent> <file-name> --type=questionnaire.`,
    )
  }
}

export class QuestionnairePageReadyError extends ScratchPadError {
  constructor(id: string) {
    super(`Questionnaire ${id} is already ready.`)
  }
}

export class QuestionnairePageProblemsError extends ScratchPadError {
  constructor(id: string, problems: readonly string[]) {
    super(
      [
        `Questionnaire ${id} isn't ready. Fix these problems and run ready ${id} again:`,
        ...problems,
      ].join('\n'),
    )
  }
}

export function makeQuestionnairePageReady(
  folder: ScratchPadFolder,
  id: string,
  links: ItemLinks,
): string {
  const found = folder.pages().flatMap((page) => {
    const { file, lines } = folder.readPage(page)
    const rendered = renderPage({
      page,
      markdown: lines.join('\n'),
      readCustomFile: folder.readCustomFile.bind(folder),
    })
    const questionnairePage = rendered.questionnairePage
    return questionnairePage?.id === id
      ? [{ page, file, rendered, problems: questionnairePage.problems }]
      : []
  })
  const [questionnairePage] = found
  if (questionnairePage === undefined) {
    throw new UnknownQuestionnairePageError(id)
  }
  if (readyQuestionnairePages(folder).has(id)) {
    throw new QuestionnairePageReadyError(id)
  }
  const problems = readyProblemLines(
    questionnairePage.file,
    questionnairePage.rendered,
    questionnairePage.problems,
  )
  if (problems.length > 0) {
    throw new QuestionnairePageProblemsError(id, problems)
  }
  folder.change((pad) =>
    pad.appendEvent({
      time: new Date().toISOString(),
      kind: 'questionnaire-ready',
      by: 'agent',
      item: id,
    }),
  )
  return textWithLink(
    links,
    `${id} is ready. Nick can answer the questionnaire.`,
    pageLink(links, questionnairePage.page, id),
  )
}

function brokenQuestionnaireHeading(file: string, id: string, answered: boolean): string {
  const broken = `${file} is a broken questionnaire page.`
  return answered
    ? `${broken} Nick has answered ${id} and his answers are kept, but the page doesn't match the template. Fix these problems:`
    : `${broken} Nick can still answer ${id}, but the page doesn't match the template. Fix these problems:`
}

function brokenQuestionnaireLines(
  folder: ScratchPadFolder,
  page: string,
  ready: ReadonlySet<string>,
): string[] {
  const { file, lines } = folder.readPage(page)
  const { questionnairePage, draft } = renderPage({
    page,
    markdown: lines.join('\n'),
    readCustomFile: folder.readCustomFile.bind(folder),
    readyQuestionnairePages: ready,
  })
  if (questionnairePage?.id === undefined || draft || questionnairePage.problems.length === 0) {
    return []
  }
  const answered = folder
    .read((pad) => pad.readQuestionnaireAnswers())
    .some((each) => each.id === questionnairePage.id)
  return [
    brokenQuestionnaireHeading(file, questionnairePage.id, answered),
    ...questionnairePage.problems.map((problem) => `  ${file}:${problem.line} ${problem.text}`),
  ]
}

export function brokenQuestionnairePageLines(folder: ScratchPadFolder): string[] {
  const ready = readyQuestionnairePages(folder)
  if (ready.size === 0) {
    return []
  }
  const broken = folder.pages().flatMap((page) => brokenQuestionnaireLines(folder, page, ready))
  return broken.length === 0 ? [] : ['', ...broken]
}
