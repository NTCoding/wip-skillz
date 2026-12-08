import {
  nickComments,
  nickCommentsOnTask,
  nickDeletesImprovement,
  nickEditsImprovement,
  nickEditsQueuedItem,
  nickMarksPageRead,
  nickMarksPageUnread,
  nickMarksSectionRead,
  nickQueuesComment,
  nickQueuesReply,
  nickRemovesQueuedItem,
  nickReplies,
  nickResolves,
  nickSendsOutbox,
} from '../nick-actions/nick-actions'
import { nickFinishesTask } from '../nick-actions/task-nick-actions'
import { glossaryOf } from '../nick-views/glossary-of'
import { improvementsOf } from '../nick-views/improvements-of'
import {
  decisionLogOf,
  decisionsOfPad,
  nickInboxItems,
  outboxOf,
  pageSummaries,
  readMarksOf,
  searchPages,
  threadsOfPad,
  threadsOfPage,
  viewPage,
  withPositions,
} from '../nick-views/nick-views'
import { progressTrackerOf } from '../nick-views/progress-tracker-of'
import { ScratchPadError } from '../scratch-pad-error'
import { type ScratchPadFolder } from '../scratch-pad-folder/scratch-pad-folder'
import { padSummaries } from '../scratch-pads-home/pad-summary'
import {
  chooseScratchPad,
  scratchPadNames,
  UnknownScratchPadError,
} from '../scratch-pads-home/scratch-pads-home'
import { imageFileOf, imageReference, UnknownImageError } from '../pad-images/pad-images'
import { saveUploadedImage } from '../pad-images/uploaded-image'
import { type Thread } from '../threads/thread'
import { browserPageHtml, homePageHtml } from './browser-page'
import {
  nickAnswersDecisionBlock,
  nickQueuesDecisionBlock,
  nickQueuesQuestionnaireAnswers,
  nickRequestsDecisionBlockChanges,
  nickSubmitsQuestionnaire,
} from './decision-api-actions'
import { toolBuild } from './tool-build'
import {
  answerRequestFrom,
  commentRequestFrom,
  imageUploadFrom,
  improvementEditFrom,
  questionnaireRequestFrom,
  RequestBody,
  reviewRequestFrom,
  sectionHashesFrom,
} from './request-body'

export type ApiResponse =
  | { readonly kind: 'json'; readonly status: number; readonly body: unknown }
  | { readonly kind: 'html'; readonly html: string }
  | { readonly kind: 'redirect'; readonly location: string }
  | { readonly kind: 'changes'; readonly folder: ScratchPadFolder }
  | { readonly kind: 'browser-page-bundle'; readonly part: 'script' | 'stylesheet' }
  | { readonly kind: 'html-block-frame' }
  | {
      readonly kind: 'image'
      readonly contentType: string
      readonly bytes: Buffer
    }

interface ApiRequest {
  readonly home: string
  readonly method: string
  readonly path: string
  readonly body: string
}

interface Route {
  readonly method: 'GET' | 'POST'
  readonly path: RegExp
  readonly respond: (request: ApiRequest, ...parts: string[]) => ApiResponse
}

export class UnknownRouteError extends ScratchPadError {
  constructor(method: string, path: string) {
    super(`There isn't any route for ${method} ${path}.`)
  }
}

export class InvalidPathError extends ScratchPadError {
  constructor(part: string) {
    super(`The path contains "${part}", which isn't a valid URL part.`)
  }
}

function json(body: unknown, status = 200): ApiResponse {
  return { kind: 'json', status, body }
}

function html(text: string): ApiResponse {
  return { kind: 'html', html: text }
}

function padFolder(request: ApiRequest, name: string): ScratchPadFolder {
  const names = scratchPadNames(request.home)
  if (!names.includes(name)) {
    throw new UnknownScratchPadError(name, request.home, names)
  }
  return chooseScratchPad(request.home, name)
}

function bodyOf(request: ApiRequest): RequestBody {
  return RequestBody.parse(request.body)
}

function threadBody(folder: ScratchPadFolder, thread: Thread): { readonly thread: unknown } {
  const [positioned] = withPositions(folder, [thread])
  return { thread: positioned }
}

// A request without a query is searched in the same way as an empty query, which doesn't find
// anything.
function searchResultsFor(folder: ScratchPadFolder, request: ApiRequest): ApiResponse {
  const query = new URL(request.path, 'http://localhost').searchParams.get('query')
  return json({ results: query === null ? [] : searchPages(folder, query) })
}

const padApi = String.raw`^/api/scratch-pads/([^/]+)`

function padRoute(
  method: Route['method'],
  path: string,
  respond: (folder: ScratchPadFolder, request: ApiRequest, ...parts: string[]) => ApiResponse,
): Route {
  return {
    method,
    path: new RegExp(`${padApi}${path}$`),
    respond: (request, pad, ...parts) => respond(padFolder(request, pad), request, ...parts),
  }
}

const routes: readonly Route[] = [
  {
    method: 'GET',
    path: /^\/$/,
    respond: (request) => html(homePageHtml(request.home)),
  },
  {
    method: 'GET',
    path: /^\/api\/server$/,
    respond: (request) => json({ home: request.home, pid: process.pid, build: toolBuild }),
  },
  {
    method: 'GET',
    path: /^\/api\/scratch-pads$/,
    respond: (request) => json({ scratchPads: padSummaries(request.home) }),
  },
  padRoute('GET', '/pages', (folder) => json({ pages: pageSummaries(folder) })),
  padRoute('GET', '/pages/([^/]+)', (folder, _request, file) => json(viewPage(folder, file))),
  padRoute('GET', '/search', searchResultsFor),
  padRoute('GET', '/pages/([^/]+)/threads', (folder, _request, file) =>
    json({ threads: threadsOfPage(folder, file) }),
  ),
  // An image is a file in the images folder of the scratch pad, which a page refers to as
  // images/<name>. The browser page loads it from this route, because a file on the disk isn't a
  // path that the page can read.
  padRoute('GET', '/images/([^/]+)', (folder, _request, name) => {
    const file = imageFileOf(imageReference(name))
    const bytes = file === undefined ? undefined : folder.readImageFile(file.path)
    if (file === undefined || bytes === undefined) {
      throw new UnknownImageError(imageReference(name))
    }
    return { kind: 'image', contentType: file.contentType, bytes }
  }),
  padRoute('GET', '/nick-inbox', (folder) => json(nickInboxItems(folder))),
  padRoute('GET', '/progress-tracker', (folder) => json(progressTrackerOf(folder))),
  padRoute('GET', '/decision-log', (folder) => json({ decisions: decisionLogOf(folder) })),
  padRoute('GET', '/decisions', (folder) => json(decisionsOfPad(folder))),
  padRoute('GET', '/improvements', (folder) => json(improvementsOf(folder))),
  padRoute('GET', '/glossary', (folder) => json(glossaryOf(folder))),
  padRoute('GET', '/outbox', (folder) => json(outboxOf(folder))),
  padRoute('GET', '/read-marks', (folder) => json(readMarksOf(folder))),
  padRoute('GET', '/threads', (folder) => json({ threads: threadsOfPad(folder) })),
  padRoute('GET', '/changes', (folder) => ({ kind: 'changes', folder })),
  // Nick adds an image to a comment. The server saves it in the images folder and answers with the
  // reference that the comment shows it with.
  padRoute('POST', '/images', (folder, request) => {
    const { contentType, base64 } = imageUploadFrom(bodyOf(request))
    return json({ reference: saveUploadedImage(folder, contentType, base64) }, 201)
  }),
  padRoute('POST', '/threads', (folder, request) =>
    json(threadBody(folder, nickComments(folder, commentRequestFrom(bodyOf(request)))), 201),
  ),
  padRoute('POST', '/threads/([^/]+)/replies', (folder, request, id) =>
    json(threadBody(folder, nickReplies(folder, id, bodyOf(request).messageText('message')))),
  ),
  padRoute('POST', '/threads/([^/]+)/resolve', (folder, _request, id) =>
    json(threadBody(folder, nickResolves(folder, id))),
  ),
  padRoute('POST', '/decisions/([^/]+)', (folder, request, id) =>
    json({
      decision: nickAnswersDecisionBlock(folder, id, answerRequestFrom(bodyOf(request))),
    }),
  ),
  padRoute('POST', '/decisions/([^/]+)/request-changes', (folder, request, id) =>
    json({
      decision: nickRequestsDecisionBlockChanges(folder, id, reviewRequestFrom(bodyOf(request))),
    }),
  ),
  padRoute('POST', '/questionnaires/([^/]+)', (folder, request, id) =>
    json({
      questionnaire: nickSubmitsQuestionnaire(
        folder,
        id,
        questionnaireRequestFrom(bodyOf(request)),
      ),
    }),
  ),
  padRoute('POST', '/tasks/([^/]+)/threads', (folder, request, id) =>
    json(
      threadBody(folder, nickCommentsOnTask(folder, id, bodyOf(request).messageText('message'))),
      201,
    ),
  ),
  padRoute('POST', '/tasks/([^/]+)/done', (folder, _request, id) =>
    json({ task: nickFinishesTask(folder, id) }),
  ),
  padRoute('POST', '/improvements/([0-9]+)', (folder, request, number) =>
    json({
      improvement: nickEditsImprovement(
        folder,
        Number(number),
        improvementEditFrom(bodyOf(request)),
      ),
    }),
  ),
  padRoute('POST', '/improvements/([0-9]+)/delete', (folder, _request, number) => {
    nickDeletesImprovement(folder, Number(number))
    return json({ deleted: Number(number) })
  }),
  padRoute('POST', '/outbox/comments', (folder, request) => {
    nickQueuesComment(folder, commentRequestFrom(bodyOf(request)))
    return json(outboxOf(folder), 201)
  }),
  padRoute('POST', '/outbox/replies', (folder, request) => {
    const body = bodyOf(request)
    nickQueuesReply(folder, body.text('thread'), body.messageText('message'))
    return json(outboxOf(folder), 201)
  }),
  padRoute('POST', '/outbox/decisions/([^/]+)', (folder, request, id) => {
    nickQueuesDecisionBlock(folder, id, answerRequestFrom(bodyOf(request)))
    return json(outboxOf(folder), 201)
  }),
  padRoute('POST', '/outbox/questionnaires/([^/]+)', (folder, request, id) => {
    nickQueuesQuestionnaireAnswers(folder, id, questionnaireRequestFrom(bodyOf(request)))
    return json(outboxOf(folder), 201)
  }),
  padRoute('POST', '/outbox/([0-9]+)', (folder, request, number) => {
    nickEditsQueuedItem(folder, Number(number), bodyOf(request).messageText('message'))
    return json(outboxOf(folder))
  }),
  padRoute('POST', '/outbox/([0-9]+)/delete', (folder, _request, number) => {
    nickRemovesQueuedItem(folder, Number(number))
    return json(outboxOf(folder))
  }),
  // The browser reads the read marks again after it has marked a page or a section, so these routes
  // only return the page rather than the read marks of every page.
  padRoute('POST', '/pages/([^/]+)/read', (folder, request, file) => {
    nickMarksPageRead(folder, file, sectionHashesFrom(bodyOf(request)))
    return json({ page: file })
  }),
  padRoute('POST', '/pages/([^/]+)/unread', (folder, _request, file) => {
    nickMarksPageUnread(folder, file)
    return json({ page: file })
  }),
  padRoute('POST', '/pages/([^/]+)/sections/([^/]+)/read', (folder, request, file, section) => {
    nickMarksSectionRead(folder, file, { id: section, hash: bodyOf(request).text('hash') })
    return json({ page: file })
  }),
  padRoute('POST', '/outbox/send', (folder) =>
    json({ threads: withPositions(folder, nickSendsOutbox(folder)) }),
  ),
  {
    method: 'GET',
    path: /^\/browser-page\/scratch-pad\.js$/,
    respond: () => ({ kind: 'browser-page-bundle', part: 'script' }),
  },
  {
    method: 'GET',
    path: /^\/browser-page\/scratch-pad\.css$/,
    respond: () => ({ kind: 'browser-page-bundle', part: 'stylesheet' }),
  },
  {
    method: 'GET',
    path: /^\/browser-page\/html-block-frame\.html$/,
    respond: () => ({ kind: 'html-block-frame' }),
  },
  {
    method: 'GET',
    path: /^\/(?!api$)([^/]+)$/,
    respond: (request, pad) => ({
      kind: 'redirect',
      location: `/${encodeURIComponent(padFolder(request, pad).name)}/`,
    }),
  },
  {
    method: 'GET',
    path: /^\/(?!api\/)([^/]+)\/[^/]*$/,
    respond: (request, pad) => html(browserPageHtml(padFolder(request, pad).name)),
  },
]

export function respondToApiRequest(request: ApiRequest): ApiResponse {
  const path = new URL(request.path, 'http://localhost').pathname
  for (const route of routes) {
    const match = route.method === request.method ? route.path.exec(path) : null
    if (match !== null) {
      return route.respond(request, ...match.slice(1).map(decodedPart))
    }
  }
  throw new UnknownRouteError(request.method, path)
}

function decodedPart(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    throw new InvalidPathError(part)
  }
}
