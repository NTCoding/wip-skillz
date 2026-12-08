# The design system of the browser page

The browser page is the React page in `src/browser-page` that shows a scratch pad in the Medium theme. We want every part of the page to look consistent, including every part that's added later. So every part of the page is built from the components in this folder rather than styled on its own.

This file describes the folders and the rules of the design system first. Some of the sections after the rules explain how a part of the page works, like the layout in a narrow window or the frame of an html block. The other sections describe how to change the page, like adding a component or a token.

## The folders

| Folder or file           | What it contains                                                                                |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| `tokens/tokens.css`      | The tokens as custom properties, which are listed by group in that file                         |
| `page-base.css`          | The styles of `body`, the selection and the focus ring                                          |
| `components/<name>/`     | One component in 4 files, which are listed in [How to add a component](#how-to-add-a-component) |
| `gallery/`               | The frame that shows each story in the gallery                                                  |
| `design-system.ts`       | The only module that a feature imports                                                          |
| `design-system.spec.tsx` | Checks each component folder and renders every story                                            |

## The rules

1. Every value in a CSS file is a token, like `var(--space-md)` or `var(--text)`. Outside `tokens/`, the lint rejects a literal value of every kind that's listed in the table below.
2. A colour in a TypeScript string is a lint error too. An inline SVG uses `currentcolor` instead.
3. A theme only overrides tokens. It never adds a rule for a component.
4. A component only imports its own CSS. It uses another component through that component's React function.
5. A feature only imports components from `design-system.ts` so it never imports a CSS file. It doesn't pass `className` or `style` to an element either.
6. A component never sets its own outer margin, because the reading column sets the space between a page's blocks.
7. Each component folder contains the 4 files that are listed in [How to add a component](#how-to-add-a-component).
8. `design-system.ts` exports each component under the name in its stories' title.
9. Every story and every test uses invented text, like an export job or an invoice template.

## The values that need a token

The Stylelint rule `tokens/value-from-token` checks each declaration outside `tokens/`. This table lists what the rule rejects and what it accepts without a token:

| Kind    | Properties                                           | Rejected                         | Accepted                       |
| ------- | ---------------------------------------------------- | -------------------------------- | ------------------------------ |
| Colour  | every property                                       | `#242424`, `rgb(0 0 0 / 5%)`     | `currentcolor`, `transparent`  |
| Font    | the font properties, `font` and `line-height`        | `14px`, `700`, `bold`, `Georgia` | `inherit`, `normal`            |
| Spacing | `margin`, `padding`, `gap`                           | `13px`, `5%`, `20vh`             | `0`, `auto`                    |
| Spacing | `top`, `inset` and the other offsets                 | `12px`                           | `0`, `100%`                    |
| Size    | `width`, `height`, `flex-basis`, the grid            | `683px`, `20rem`                 | `100%`, `100vh`, `auto`, `1fr` |
| Radius  | `border-radius`                                      | `7px`, `50%`                     | `0`                            |
| Shadow  | `box-shadow`, `text-shadow`                          | `0 2px 9px var(--tint)`          | `none`                         |
| Border  | `border`, `outline`, `outline-offset`, the underline | `1px solid var(--line)`, `4px`   | `0`, `none`                    |
| Any     | a custom property like `--gutter`                    | `4px`                            | `calc(var(--space-md) * 2)`    |

The rule recognises every colour format that's defined in CSS Colour 4 and 5. The rule also checks the fallback in `var()`, which is why `var(--gap, 12px)` is rejected.

## How the rules are checked

`pnpm verify` runs every check in this table. It also builds the gallery of the components with Storybook through `pnpm gallery:build`. The second column describes what makes each check fail:

| Check                                                                       | What fails the check                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The Stylelint rule `tokens/value-from-token`, on every CSS file in `src`    | A value like `padding: 13px`, `width: 683px` or `color: #242424`. Use a token instead. If there isn't a token that fits, add a token to `tokens/tokens.css` as described in [How to add a token](#how-to-add-a-token). The values that are accepted without a token are listed in [The values that need a token](#the-values-that-need-a-token). |
| The ESLint rule `tokens/no-colour-in-string`, on the browser page's strings | A colour in a TypeScript string                                                                                                                                                                                                                                                                                                                  |
| `tokens/token-contrast.spec.ts`                                             | A text colour that has too little contrast on its background. `token-contrast.spec.ts` checks each pair of a text token and a background token. Text needs 4.5 to 1, whereas a focus ring and an icon need 3 to 1.                                                                                                                               |
| `no-restricted-imports`                                                     | A feature that imports `design-system/components/...` or a CSS file                                                                                                                                                                                                                                                                              |
| `react/forbid-dom-props`                                                    | `className` or `style` on an element in a feature                                                                                                                                                                                                                                                                                                |
| `design-system.spec.tsx`                                                    | A component folder that doesn't have one of its 4 files, like its story, its `<name>.css` or its `<name>.spec.tsx`. A component that `design-system.ts` doesn't export fails `design-system.spec.tsx` too.                                                                                                                                       |

`no-restricted-imports` and `react/forbid-dom-props` make sure that a feature only uses the public components.

The custom lint rules `tokens/value-from-token` and `tokens/no-colour-in-string` are in `.token-lint/` at the root of the project. The rules in that folder need 100 per cent test coverage, like the code in `src`.

Run `pnpm build` after every change to `src`, because the skill runs the built tool in `dist/scratch-pad`. The last step of `pnpm verify` will fail if `dist/scratch-pad` isn't the bundle of the current source.

## The layout in a narrow window

In a window that's narrower than 900px, an open sidebar would squeeze the text too much. So these 2 things change below 900px:

- In a narrow window, the sidebar has a separate state that's never saved so the choice that Nick saved in a wide window doesn't change. The sidebar will be collapsed whenever the page opens and after every navigation. It will be collapsed every time the window crosses 900px too. The code for this state is in `sidebar-state.ts`.
- An open sidebar is shown on top of the page rather than beside the page. The page behind the sidebar is faded. If Nick clicks the faded page, the sidebar will collapse.

`narrowAppFrameQuery` in `app-frame.tsx` is `(width < 900px)`. The same width is written out in `app-frame.css`, because a media query can't read a custom property. `app-frame.spec.tsx` will fail if the 2 widths differ.

Below 600px, there isn't enough space on the left of the Inbox button for the panel of the Inbox. That's why the panels of the Inbox and the Outbox are placed at the right edge of the window instead. A panel is never wider than the space between the sidebar rail and that edge. The CSS for this is in `top-bar-panel.css`.

The reading column is the area beside the sidebar. Its layout depends on its own width rather than on the width of the window:

- Below 1040px, the text is centred and the margin with the comments is hidden. Each thread is shown as a marker beside the text instead. If Nick clicks a marker, the card of the thread will open below the text that the thread is about.
- From 1040px, the margin is shown beside the text and the markers are hidden. The margin is `--lane-w-narrow` wide below 1152px and `--lane-w` wide from 1152px.
- From 1040px, the card for a resolved thread is hidden behind its marker in the margin. `resolved-threads.ts` works out which cards are hidden. If Nick clicks the marker, the card opens below the text that the thread is about, in the same way as it does in a narrow reading column.
- Every card of a resolved thread has a Hide button, which hides the card behind its marker. When the card is open below its text, the Hide button will close the card too. The focus moves to the marker of the card, because the button that Nick pressed is hidden. A reply reopens the thread and shows the card in the margin again.

The widths are written out in `reading-column.css` and `margin-lane.css`, because a container query can't read a custom property. `reading-column.spec.tsx` will fail if the widths in the 2 files differ.

The lane only takes space when the column has a margin. A page without one, like the progress tracker or the home page, keeps its text centred at every width. The wide rules in `reading-column.css` therefore match only a column with `data-margin-scope`.

## Positions that are measured at runtime

The position of the selection tools and of the cards in the margin is only known in the browser, because they're placed beside text. Only a design system component is allowed to place an element like that. The design system component measures the page in a layout effect and then sets the position as a custom property through a ref.

A component uses a ref for this rather than a `style` prop, because the ESLint rule `react/forbid-dom-props` bans `style` in every file of the browser page apart from the tests. That ban includes the components of the design system as well as the features.

```tsx
// src/browser-page/design-system/components/selection-tools/selection-tools.tsx
element?.style.setProperty(
  '--selection-tools-top',
  `${Math.round(top - element.offsetHeight - 8)}px`,
)
```

```css
/* src/browser-page/design-system/components/selection-tools/selection-tools.css */
.selection-tools {
  position: absolute;
  top: var(--selection-tools-top, 0);
}
```

Each card in the margin is placed beside its anchor. The anchor is the thread's `Highlight`, which has the thread id in `data-highlight`. If a thread's text doesn't have a highlight, the card will be anchored to the block whose `data-lines` is the same as the card's `anchorLines`. `MarginLane` looks for both kinds of anchor inside the closest element with `data-margin-scope`, which `ReadingColumn` sets when the column has a margin.

A component that measures the page can't be tested in a real layout, because the browser page's tests run in jsdom. jsdom doesn't have `ResizeObserver`, `Range.getBoundingClientRect`, `showPopover` or `HTMLDialogElement.showModal`. `browser-page-test-setup.ts` stubs all 4 of them so a component can use them without checking for jsdom.

## The frame of an html block

`HtmlBlock` shows the HTML of an `:::html` block in an iframe. The agent writes that HTML so the page has to treat the HTML as untrusted. That's why the frame is sandboxed with `allow-scripts` but without `allow-same-origin`. The frame that the server sends is sandboxed by the `sandbox` directive in the Content-Security-Policy header of the frame document, because the Claude desktop app blocks every iframe that has a `sandbox` attribute. An export doesn't have a server so the frame in an export is sandboxed by `sandbox="allow-scripts"` on the iframe. The scripts and the styles of the block still work inside the frame, but they can't read or change anything outside the frame or call the API.

The page and the frame talk to each other in these steps:

1. The server returns a small frame document at `/browser-page/html-block-frame.html`. The frame document has its own content security policy, because the browser page's policy doesn't allow the block's inline scripts. The frame's policy allows inline scripts and inline styles, but it only allows a connection to an `https:` address. It doesn't allow a form to be sent either.
2. The frame sends a ready message and a `MessagePort` to the page.
3. `connectHtmlBlockFrame` sends the block's HTML through the `MessagePort`. The HTML is wrapped in a document with a `:root` rule, which contains the page's tokens.
4. The frame sends its content's height through the `MessagePort` and `HtmlBlock` sets that height as `--html-block-height`.
5. If Nick clicks a link in the frame, the frame will send the link's address through the `MessagePort` rather than open the link itself. If the address is a page of the scratch pad, `followLink` will open that page in the browser page. It opens an `http:`, `https:` or `mailto:` address in a new tab and ignores every other address.

`HtmlBlock` has a comment button beside the full size control, because the page can't see a selection inside the frame. Nick uses that button to comment on the block as a whole.

The full size view shows the same frame in the top layer rather than rendering the block a second time.

## How to use the design system in a feature

Import the components from `design-system/design-system` and compose them, because [the rules](#the-rules) don't allow a feature to style anything itself. Plain elements like `<h1>` and `<p>` are fine inside `ReadingColumn` because `ReadingColumn` sets their fonts and spacing.

```tsx
// src/browser-page/pad-views.tsx
import { Notice, ReadingColumn, TaskList, TaskSection } from './design-system/design-system'

export function ProgressTrackerView(props: ProgressTrackerViewProps) {
  const { tracker, context } = props
  const rows = tracker.tasks.map((task) => ({
    ...rowOf(task, hasSection(task), context),
    subtasks: task.subtasks.map((subtask) => rowOf(subtask, subtask.html !== undefined, context)),
  }))
  return (
    <ReadingColumn>
      <h1>Progress tracker</h1>
      {tracker.tasks.length === 0 ? (
        <Notice tone="info">There aren’t any tasks yet.</Notice>
      ) : (
        <TaskList tasks={rows} onNavigate={context.onNavigate} openTask={props.openSection} />
      )}
      {/* … one collapsed TaskSection for each task that has a description */}
    </ReadingColumn>
  )
}
```

If there isn't a component that fits, add a component to the design system rather than styling the feature.

## How to add a component

A component is one folder in `src/browser-page/design-system/components`. The folder's name is in kebab case, like `thread-card`. Write these 4 files in the folder:

1. `thread-card.tsx`, which only imports its own CSS file.
2. `thread-card.css`, which only uses tokens.
3. `thread-card.stories.tsx`, whose title is `Design system/ThreadCard`. Every story title has the form `Design system/<ComponentName>`.
4. `thread-card.spec.tsx`, which tests what Nick sees and what happens when he clicks.

Then export `ThreadCard` from `src/browser-page/design-system/design-system.ts`.

```tsx
// src/browser-page/design-system/components/thread-card/thread-card.tsx
import { type ReactNode } from 'react'
import './thread-card.css'

interface ThreadCardProps {
  readonly author: string
  readonly children: ReactNode
}

export function ThreadCard({ author, children }: ThreadCardProps) {
  return (
    <article className="thread-card">
      <p className="thread-card__author">{author}</p>
      {children}
    </article>
  )
}
```

```css
/* src/browser-page/design-system/components/thread-card/thread-card.css */
.thread-card {
  padding: var(--space-3xl) var(--space-4xl);
  border-radius: var(--r-md);
  background: var(--surface-raised);
  box-shadow: var(--shadow-sm);
}

.thread-card__author {
  color: var(--text-2);
  font-size: var(--fs-sm);
  line-height: var(--lh-sm);
}
```

```tsx
// src/browser-page/design-system/components/thread-card/thread-card.stories.tsx
import { type Meta, type StoryObj } from '@storybook/react-vite'
import { ThreadCard } from './thread-card'

const meta = {
  title: 'Design system/ThreadCard',
  component: ThreadCard,
  args: { author: 'Nick', children: 'Is 5 retries enough for the export job?' },
} satisfies Meta<typeof ThreadCard>

export default meta

export const OneMessage: StoryObj<typeof meta> = {}
```

Run `pnpm gallery` to look at your new component on port 6106, where the gallery shows every story.

## How to add a token

Add the token to `tokens/tokens.css` in the group it belongs to.

```css
/* src/browser-page/design-system/tokens/tokens.css */
--thread-highlight: #e0f0e0;
```

## How to add a theme

A theme overrides the tokens under its own attribute. The Medium theme's values are the defaults in `tokens/tokens.css`. Here is an example theme called `editorial`:

```css
/* src/browser-page/design-system/tokens/editorial.css */
[data-theme='editorial'] {
  --font-body: Georgia, serif;
  --fs-body: 19px;
  --col-w: 640px;
}
```

Import the theme's CSS file in `design-system.ts` and then set `data-theme` on `<html>` in `src/local-server/browser-page.ts`.

## How the comments are attached to the page

The comments feature is made of these files:

| File                          | What it does                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `selected-block.ts`           | Turns Nick's selection into the selected text and the lines of its block. It also adds the text before and after the selection.                                                                                                                                                                                                                                                                                 |
| `visible-text.ts`             | Builds a block's text in the same way as the server does. It puts a space between table cells and between list items. It leaves out a code block's bar and the text of every button. It also leaves out a task reference (`data-task-reference`), because the server doesn't know the number and the title that the browser shows for the task. So a comment is never attached to the text of a task reference. |
| `thread-anchors.ts`           | Shows each card beside the block where the server found the thread's text. If the thread is detached, the card will be shown near the thread's old lines.                                                                                                                                                                                                                                                       |
| `text-highlights.tsx`         | Finds the selected text in a block and splits the text nodes into `Highlight` components                                                                                                                                                                                                                                                                                                                        |
| `resolved-threads.ts`         | Finds which resolved threads are hidden behind their markers in the margin. A resolved thread is hidden if it was already resolved when the thread was first shown on the page. It's hidden too after Nick has resolved the thread or pressed its Hide button. If the agent resolves a thread that Nick has seen open, the card will stay in the margin until Nick presses Hide or reloads the page.            |
| `page-with-threads.tsx`       | Shows the page with its cards in the margin. It also shows the draft of a new thread and the selection tools.                                                                                                                                                                                                                                                                                                   |
| `missing-page-view.tsx`       | Shows the threads that are waiting for Nick on a page that the agent has deleted. Nick can still reply to those threads or resolve them there. It also shows the items in the outbox for that page, which Nick can edit or remove there. The Hide button leaves a resolved thread out of the view.                                                                                                              |
| `page-element-context.ts`     | Builds the context that `page-elements.tsx` needs to show a page. If the context doesn't have the action for a decision, the page is read only so Nick can't comment on a block or answer a decision.                                                                                                                                                                                                           |
| `answered-decision-items.tsx` | Shows each decision that Nick has answered as a marker beside the heading of its question. A thread on the text of that decision is shown beside the same heading.                                                                                                                                                                                                                                              |

The server builds a block's text from the Markdown in the same way as `visible-text.ts` does in the browser. The server's code for this is in `src/rendered-page/page-blocks.ts`. `visible-text.ts` and `page-blocks.ts` are both tested against `visible-text-fixtures.ts`. If you change how one of them builds the text, a test will fail until the other one builds the same text again.

Nick comments on an `:::html` block with its comment button. The draft of that comment has an empty `selectedText` so the server stores the whole block's text as the selected text.

The server adds 2 headings to the index page in `src/rendered-page/index-page.ts`. The "Introduction" heading is shown under the title of index.md. The "Table of contents" heading is shown after the rest of index.md. Each heading that the agent writes in index.md is shown one level lower. The id of the heading stays the same.

The 2 headings of the server aren't in index.md so they don't have any `data-lines`. That's why a thread can't be attached to them by `selected-block.ts` or by `thread-anchors.ts`. A decision that Nick has decided isn't shown beside them either.

A change to how the server finds a thread's text again belongs in `src/threads/thread-position.ts` rather than in the browser page. The server works out where each thread's text is now and returns that as the `position` of every thread from the API. `thread-anchors.ts` only turns that position into a block on the page.

## How changes are requested on a decision

Nick can press "Request changes" on the card of a decision. The button asks the agent to change the content around the decision or its wording. It opens a box for the reason. The server doesn't accept an empty reason.

The table `decision_reviews` of pad.db stores every round of changes that Nick has requested on a decision. Each round has a number, which starts at 1 for each decision. Each round also has the reason of Nick. A round doesn't have an outcome until the agent runs `reopen`. The command stores the line that the agent wrote as the outcome. Every round stays as history. A second request doesn't replace the first request.

The newest round decides the state of the decision. A decision with changes requested has a newest round without an outcome. A reopened decision has a newest round with an outcome. A new request on a decision with an open round returns an error. The command `reopen` only closes the open round. A decision never has both a row in the table `decisions` and an open round. It can have neither. The code is in `src/decisions/decision-review.ts`.

The Inbox doesn't list a decision with changes requested. The card of the decision doesn't have an answer form either. A reopened decision is open again. The card shows the form again. The card lists every round oldest first. Each round has the reason of Nick and the line of the agent. The Decisions page only shows the newest round of each decision.

The Decisions page has a filter button for each of these states:

- Open
- Changes requested
- Decided

The page is made of the components `FilterPills` and `ItemList`, which the Inbox / Outbox page uses too. There isn't an "All" button. The page opens on Open. Decided shows the log of decisions.

| File                 | What it does                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `decision-form.tsx`  | Shows the form of a decision that Nick can still decide. The form passes the id of the decision to the functions of the page. |
| `decisions-view.tsx` | Shows the Decisions page and its filter buttons. `DecisionsRoute` waits until the log and the decisions are read.             |

## How a decision page works

A decision page is a sub page that the agent writes from a template. The command `page <parent> <file-name> --type=decision` creates the file. The first block of the file is the marker `:::decision-page d-6`. The server recognises a decision page by the marker. The code that scans the page is in `src/decision-pages/decision-page.ts`. `renderPage` calls the scan each time that the page is rendered.

The scan reports a problem for each exact placeholder of the template. Other text in angle brackets, like `List<Invoice>`, is content. It reports a missing section and a renamed section too. It also reports fewer than 2 options and an option without any text. The marker block shows the problems as notices. A page that was never ready and has a problem doesn't have a decision.

A new decision page is a draft. The agent runs `ready d-6` after the page is finished. The command scans the page. Then the command appends a `decision-ready` event for the id. `readyDecisionPages` in `src/decision-pages/ready-decision-pages.ts` reads the ids from the events. `renderPage` receives the ids as `readyDecisionPages`. A page that isn't in that set is a draft.

A draft page differs from a ready page in 3 ways:

- `draftPageHtml` renders the status Draft without a table of contents or a Decision section.
- The draft doesn't have a decision. The Inbox and the Decisions page don't list the draft because of that.
- The marker block doesn't show the problems of the draft. The commands `check` and `ready` report the problems.

A page that was ready has a decision even if a later edit breaks the template. This is how the code treats such a page:

- `keptId` in `rendered-page.ts` returns the id of the marker for a ready page although the scan reports a problem.
- A later edit doesn't remove the page from the Inbox or from the Decisions page.
- A later edit doesn't change the answer of Nick.
- `brokenDecisionPageLines` in `decision-page-commands.ts` builds the lines about the page for `inbox` and `wait`. The first line depends on the state of the decision.
- `waitForAgentInbox` also ends when a ready page breaks.
- The notification key of a decision is the page and the id of the decision. The browser shows one notification for each key.

A ready page has the decision with the id of the marker. The decision has `options` instead of a proposal and an alternative. The server adds 3 parts to the HTML of the page:

- an empty element for the status under the title
- a table of contents of links to the headings
- the Decision section at the end

The browser fills in the status from the answer and the rounds of the decision. `decision-page-elements.tsx` renders the status with `DecisionPageStatus`. It also renders the Decision section with `DecisionCard` without the fields. The form of the section is `DecisionAnswerForm` with a button for each option. The choice of an option is `option-N`. A decision page isn't moved to the margin when Nick has decided, because the Decision section is at the end of the page.

| File                                           | What it does                                                                        |
| ---------------------------------------------- | ----------------------------------------------------------------------------------- |
| `src/decision-pages/decision-page.ts`          | Writes the template, checks the page against the template and builds the added HTML |
| `src/agent-commands/decision-page-commands.ts` | Creates the file of a page with `page --type=decision` and lists the broken pages   |
| `decision-page-elements.tsx`                   | Renders the status and the Decision section of a decision page                      |

## How an image is added to a comment

Nick adds an image to a comment or to a reply in one of 3 ways: he chooses a file with the picture button below the box, he drops a file on the box, or he pastes a screenshot into the field. `MessageBox` takes images when a feature passes `images` and the page has a server. `ThreadDraft` and the reply box of `ThreadCard` pass it. A decision's reason and a queued item that Nick edits don't take images.

These are the steps:

1. `MessageBox` gives the file to `uploadImage` of the connection, which posts the type and the bytes (as base64 text) to `/api/scratch-pads/<pad>/images`. `useImageUploads` in `image-uploads-context.tsx` gives `MessageBox` that function, and `ScratchPadApp` supplies it only when it has `writing`. So an export doesn't offer the picture button.
2. The server checks the type and the first bytes of the file. It saves the file in the `images` folder of the scratch pad under a new name, like `comment-4f2a9c1b.png`, and answers with the reference `images/comment-4f2a9c1b.png`. A file can be 10 MB at most, which is why that route is the only one that takes a body larger than 1 MB. `pad-images/uploaded-image.ts` has the rules.
3. `MessageBox` shows a small preview of the image with a button that removes it from the message. Sending is disabled while an image is being saved. The removed image stays in the folder, because the folder is cheap and an agent might still refer to it.
4. When Nick sends the message, the text of the message gets one `![name](images/comment-4f2a9c1b.png)` line for each image. The message is still only text, so the outbox, the Inbox and the agent's commands keep working without a change.
5. `MessageText` turns that line into an `ImageAttachment` below the text, which opens at full size when Nick presses it. A reference that isn't a file in the images folder, and every reference in an export, is shown as the text that was written.

The agent reads the line in the text of the message and opens the file in the `images` folder of the scratch pad.

## How a link in a comment works

`Message` shows the text of a comment as plain text. A link and an image are the exceptions. `MessageText` finds each `[text](address)` and each bare address with `markdown-it`, and each `![text](images/name.png)` as well. Only the rules for links and images are switched on in `markdown-it`. A Markdown character outside a link or an image, like `*`, stays `*` on the page. [How an image is added to a comment](#how-an-image-is-added-to-a-comment) describes the images.

An address in the scratch pad is opened in the browser page through the function that `NavigationProvider` supplies. An `http:`, `https:` or `mailto:` address on another site is opened in a new tab. Any other address is shown as text.

## How a page collapses its sections

Every heading of level 2, 3 or 4 collapses the blocks below it, up to the next heading of the same level or a higher one. The agent writes `{collapsed}` at the end of a heading to make that section start collapsed. `collapsed-heading.ts` in `src/rendered-page` takes the marker out of the heading and sets `data-collapsed` on it, so the marker never shows on the page or in the outline.

`page-sections.ts` works out the sections from the HTML of the page. Each block belongs to the section of the heading above it, and a section keeps the last line of its last block so that a card in the margin can tell which section holds its text. `page-block-elements.tsx` shows a section as its heading followed by the blocks of the section, and leaves those blocks off the page when the section is closed. The page never hides a block with CSS, so the spacing of the reading column and the anchors of the cards stay the same as on a page without sections.

`PageSectionToggle` is the control that collapses a section. It floats at the right edge of the first line of the title, so the title keeps its own spacing and the control never reaches into the blocks below it. The control rather than the whole title collapses the section, because a click on the title of a section that has changed marks that section as read.

`useCollapsedSections` in `page-section-state.ts` keeps the sections that are closed. It starts with the sections that the agent collapsed, and it opens the sections that the address points into, because a section inside a closed section isn't on the page. A card in the margin whose block is in a closed section is shown beside the heading of that section, which is `anchoredInOpenSections` in `page-sections.ts`.

## How the outline marks the decisions

`PageOutline` gives each heading of level 2 to 4 to `Outline` with the state of the decision that the heading asks. It finds the decision by the `headingId` that the server puts on each decision. A decision whose newest round of changes doesn't have an outcome waits for the agent rather than for Nick, so it isn't marked as open.

The bar of a heading that asks a decision has a dot: a filled dot is a decision that waits for Nick, and an outlined dot is a decision that waits for the agent or that Nick has decided. The card of the outline names the state under the question, because a dot alone doesn't say which state the decision is in.

Each bar is a link to its section, with a box that's taller and wider than the bar so that Nick can hit it. The link is inside the `aria-hidden` list of bars, so it's out of the tab order and a screen reader gets the links of the card instead. The label of a decision in the card is a link to the decision too, because the label looks like the way in when Nick scans the card for a decision.

The card opens beside the bars rather than over them, so a bar stays clickable while the card is open. The row of the button above the bars is `pointer-events: none` like the map around it, because the map only takes a click on one of its bars and on the button.

The button above the bars goes to the decision after the current section, or the first decision of the page when every decision is above the current section. It's a button rather than a link, because it moves Nick to the next decision of the page rather than to a place that he would open in another tab.

## How the read marks work

The scratch pad remembers which pages and which sections Nick has read. A section starts at a heading of level 2 or 3 and ends before the next heading whose level is 3 or less. The read marks are Nick's own state. The agent never sees them and a click on "Mark as read" doesn't end `wait`.

The server stores the marks in the tables `read_pages` and `read_sections` of pad.db. A section counts as changed when the hash of its text is different from the stored hash. The code for this is in `src/read-marks/read-marks.ts`.

The read marks from the API contain the hash of each section that the browser shows. When Nick marks a page or a section as read, the browser will post those hashes and the server will store them rather than the hashes of the text on disk. So if the agent saves the page after the browser showed it, the changed sections will still show as changed.

The read marks feature is made of these files:

| File                        | What it does                                                                                                                                                           |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `read-marks.ts`             | Finds the read mark of a page and the dot of the page in the sidebar. It also builds one entry of the Inbox for each new page and for each page with changed sections. |
| `changed-section-items.tsx` | Shows the line at the top of a new page and the card in the margin beside each changed section                                                                         |
| `item-places.ts`            | Builds the place of an item from the page and the section of the item, like "Invoice template › 1.1 Tax number › Shops outside the EU"                                 |
| `outbox-entries.ts`         | Builds the entries of the Outbox in the top bar. Each entry links to the card of its item on its page, where Nick edits or removes the item.                           |
| `inbox-outbox-view.tsx`     | Shows every item of the Inbox and of the Outbox under the heading of its status. The buttons at the top filter the items by status.                                    |

Each block of a changed section has `data-changed-section`, which `ReadingColumn` draws as a bar on the left of the block. A click anywhere inside one of those blocks marks the section as read, which removes the bar and the card of the section. If the server can't mark the section as read, the card of the section will show the problem. The card is opened too, because the cards are hidden behind their markers below a reading width of 1040px.

The Inbox shows the replies and the decisions under "Needs your answer". They're sorted together by their time with the newest first. The time of a decision is the time that its page file was last written when the server first found the decision. The row of a decision shows the first paragraph of its context and the links of the context, which Nick can follow from the Inbox.

The tasks and the subtasks that the agent has assigned to Nick are listed under "Needs your answer" too. They're listed below the replies and the decisions in the order of the progress tracker. Only the tasks that aren't done yet are listed. The row of a task links to its row on the progress tracker, like `progress-tracker#t-5`, which is opened by the link.

Nick marks a task as done with the button on its row in the Inbox. A task with subtasks doesn't have that button, because its state follows the states of its subtasks. When Nick marks a task as done, the server will record a `task-done` event by Nick. If the server starts the next task, it will record a `task-started` event by Nick straight after. The agent's `inbox` and `wait` print the task once, together with the decisions and the task that was started.

The button isn't disabled while the server marks the task as done. It ignores a press instead, because the browser moves the focus away from a disabled button and the Inbox would close. If the server can't mark the task as done, the problem will be shown under the button and the Inbox will stay open. The problem is read out from an announcer outside the menu, because a menu can only contain its items. Once the task is done, the focus will move to the next item of the menu, or to the panel of the Inbox if there aren't any other items.

The row of an assigned task on the progress tracker is the anchor of the task. That's why the heading of its description below the list has the anchor `t-5-description` instead.

The row of an assigned task has a speech bubble, which opens the thread for the task below the row. The row of an unassigned task only has the speech bubble when the task already has a thread. A thread for a task is identified by the id of the task, like `t-5`, rather than by a page so it doesn't have an anchor.

`task-threads.tsx` renders the thread as a `ThreadCard`. If the task doesn't have a thread yet, `task-threads.tsx` shows a `ThreadDraft` for the first message instead. A link to the thread, like `progress-tracker#c-4`, opens the thread. The HTML export of a pad doesn't have any speech bubbles, because only the server returns the threads for tasks.

The new pages and the pages with changed sections are collapsed under "Updates to pages", below them. When Nick opens the updates, the focus will stay on their button. The count on the Inbox button only includes the items under "Needs your answer". If there are only updates to pages, the button will show a red dot without a number.

The export doesn't contain any read marks, because a reader can't mark anything as read in the file. The sidebar of the export doesn't link to the Inbox / Outbox view either.

## How the progress tracker hides the tasks that are done

The progress tracker shows every task when Nick opens it. Two pills above the list, which are the `FilterPills` of the Inbox / Outbox page, let him show only the tasks that aren't done yet. Each pill counts tasks rather than rows, because a subtask is part of its task. The choice isn't saved, because a filter that's still on the next time he looks would hide work without him asking for it.

`tracker-filter.ts` keeps or drops each row. A task with subtasks takes its state from its subtasks, so the filter drops a done task together with its done subtasks. It drops the done subtasks of a task that's still in progress too, because the filter would otherwise show rows that it promises to hide. A row keeps its number whatever the filter hides, so task 2 doesn't become task 1 in the commands.

A link to a row keeps that row on the page whatever the filter is, so `progress-tracker#t-1` still opens the row of a task that's done. The sections below the list follow the rows that are left. Nothing is renumbered.

## How the search works

The search lets Nick find a piece of content on any page of the scratch pad he has open, rather than only on the page he's reading. He opens a command palette with ⌘K or with the search button to the left of the Inbox. The palette only sends the query to the server once he has stopped typing for 1 second, because results that change on every key press are annoying.

The server searches the raw Markdown of every page rather than the text that the page shows. That's why a match can be in a link's URL or in a code block too. It skips each `:::decision` block, because the search is only for the content of the pages. The results are listed in the same order as the pages in the sidebar. There's one result for each line that contains the query. Each result has the heading that the line is under, the id of that heading and a snippet of the line.

When Nick opens a result, the page scrolls to the heading the match is under. Every match between that heading and the next one is highlighted in yellow until Nick clicks the page or presses Escape. If the match isn't in the text that the page shows (for example, it's in a link's URL), the page only scrolls to the heading.

The code for the search is in these files:

| File                          | What it does                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/pages/page-search.ts`    | Searches the Markdown of every page for the lines that contain the query. It builds the snippet and works out where each match is in the snippet. |
| `pad-search.tsx`              | Shows the search button and the palette. When Nick opens the palette again, the palette still shows his last query and the result he selected.    |
| `text-highlights.tsx`         | Highlights the matches under the heading of the result that Nick has opened. It uses `Highlight` with `kind` set to `'search'`.                   |
| `components/command-palette/` | Shows the search field and the results over the dimmed page. ↑ and ↓ move the selection. Escape or a click on the dimmed page closes the palette. |

## How the glossary works

The glossary stores terms, optional page scopes (`scope`, nullable for pad-wide terms), optional aliases, and Markdown definitions in `pad.db` (`glossary_terms` table) and serves them from `/glossary` (also included in `export.html`). Page-scoped entries use `<page-slug>--<term-slug>` as their slug so multiple scopes can define the same term independently. Glossary appears as the last item in the left navigation views list (`PadSidebar`) and groups entries into Pad-wide, page sections in sidebar order, and orphaned deleted-page scopes via `GlossaryList` (`components/glossary-list/`).

When rendering a page, `glossary-scope.ts` (`scopedGlossaryTerms`) filters the glossary to the current page, its ancestor pages in `parentsOf` order, and pad-wide entries, ordered most-specific first so narrower scopes override broader definitions for the same phrase without leaking across sibling subtrees. `glossary-highlights.ts` scans eligible prose text nodes (skipping headings, links, code, warnings, and decision labels) for defined terms and aliases using longest-first, case-insensitive, Unicode word-boundary matching. `text-highlights.tsx` wraps each matched span in `GlossaryTerm` (`components/glossary-term/`), preserving any overlapping thread or search `Highlight` marks inside so comment anchors stay intact. Hovering or focusing `GlossaryTerm` displays the definition popover with its scope pill (`Pad-wide`, `This page`, or ancestor page title), and clicking expands and scrolls to the collapsible `Terms on this page` drawer (`PageGlossary`, wired by `page-glossary-section.tsx`) at the bottom of the page while keeping `/glossary#<slug>` on the anchor `href`.

## How the export uses the same page

`scratch-pad export` writes one HTML file, which contains the same bundle that the server sends to the browser. It also contains the scratch pad's data in a `<script id="scratch-pad-export">` element. If that element is there, `start-browser-page.tsx` reads the element and starts the page in its read-only mode. The export differs from the page from the server in these 6 ways:

| The page from the server                         | The export                                                         |
| ------------------------------------------------ | ------------------------------------------------------------------ |
| `scratchPadConnection` sends requests to the API | `exportedScratchPad` reads the data in the file                    |
| `servedAddresses`, like `/<pad>/retry-limit.md`  | `exportedAddresses`, like `#/retry-limit.md`                       |
| `writing` is the connection                      | `writing` is `undefined`                                           |
| `notifications` is `browserNotifications()`      | `notifications` is `undefined`                                     |
| `search` is `connection.search`                  | `search` is `undefined` so the page doesn't show the search button |
| The frame of an `:::html` block has a `src`      | The frame of an `:::html` block has a `srcdoc`                     |

If you add a control that changes something, like a reply box or a decision button, only show the control when `writing` isn't `undefined`, because that's how the read-only mode hides the existing controls. `exported-scratch-pad.spec.tsx` tests the page in its read-only mode.
