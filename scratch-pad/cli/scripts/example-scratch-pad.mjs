// The invented scratch pad that pnpm try and the screenshots of the browser page show. It contains
// an example of every feature that Nick checks on the browser page.
import { execFileSync } from 'node:child_process'
import {
  closeSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

// Returns a function that runs the built tool `tool` with the words it's passed, as the agent does,
// and returns what the tool printed. If the last argument is { input }, the tool reads the input
// from standard input, like a heredoc. The tool only reads standard input from a file or a pipe,
// but Node connects a child process to a socket. That's why the input is written to a file first.
export function toolRunner(tool, environment) {
  return (...words) => {
    const last = words.at(-1)
    if (typeof last !== 'object') {
      return execFileSync(process.execPath, [tool, ...words], {
        env: environment,
        encoding: 'utf8',
      })
    }
    const folder = mkdtempSync(join(tmpdir(), 'scratch-pad-input-'))
    writeFileSync(join(folder, 'input.md'), last.input)
    const input = openSync(join(folder, 'input.md'), 'r')
    try {
      return execFileSync(process.execPath, [tool, ...words.slice(0, -1)], {
        env: environment,
        encoding: 'utf8',
        stdio: [input, 'pipe', 'inherit'],
      })
    } finally {
      closeSync(input)
      rmSync(folder, { recursive: true, force: true })
    }
  }
}

export const indexPage = `# Invoice export

The export job will write the paid invoices of each shop to a CSV file every night. This scratch pad describes how the job will work before anybody builds it.

[How the job runs](how-the-job-runs.md) describes the steps of one night, from the invoices of the day to the file in the storage of each shop. The [retry limit](retry-limit.md) describes how often the job tries a shop again after a failure. The pages under the retry limit describe the wait between 2 retries.

The [invoice template](invoice-template.md#tax-number) describes what each invoice shows, like the tax number of the shop. Each page in the list below describes one part of the export job.
`

const howTheJobRunsPage = `# How the job runs

The export job runs once a night and handles every shop in 3 steps.

## The steps

The job reads the paid invoices of the day. It then writes one file per shop and uploads the file to the storage of the shop.

| Step | What the job does | Time |
|---|---|--:|
| Read | Reads the paid invoices of the day from \`invoices\` | 2 min |
| Write | Writes one CSV file per shop with \`toCsv\` | 5 min |
| Upload | Uploads each file to the storage of the shop | 3 min |

:::html
<div style="display:flex;gap:var(--space-md);font-family:var(--font-ui);font-size:var(--fs-ui);line-height:var(--lh-ui)">
  <p style="flex:1;margin:0;padding:var(--space-xl);border-radius:var(--r-md);background:var(--accent-pale);color:var(--state-done)">1. Read the paid invoices</p>
  <p style="flex:1;margin:0;padding:var(--space-xl);border-radius:var(--r-md);background:var(--tint);color:var(--text)">2. Write one CSV file per shop</p>
  <p style="flex:1;margin:0;padding:var(--space-xl);border-radius:var(--r-md);background:var(--tint);color:var(--text)">3. Upload each file</p>
</div>
:::

## The code for one shop

The code for one shop is short:

\`\`\`ts
export async function exportShop(shop: Shop): Promise<ExportResult> {
  const invoices = await paidInvoices(shop.id, today())
  // A shop without any invoices still receives an empty file.
  return uploadCsv(shop, toCsv(invoices), { retries: retryLimit })
}
\`\`\`

### What a shop sees

> Your invoices for March are ready. The file is in your storage.

## Will the export job retry 8 times?

The network of a small shop can be slow in the evening. That's why 5 retries aren't always enough.

:::decision d-1
context: A slow network in the evening can make an upload fail. Read these in order:
  1. [The steps](#the-steps) show where the upload happens.
  2. [The retry limit](retry-limit.md) explains why the limit is 5 today.
proposal: Raise the retry limit to 8.
alternative: Keep the retry limit at 5.
pick: proposal, because the network of a shop can be slow.
:::
`

export const retryLimitPage = `# Retry limit

The export job retries a failed shop 5 times. Each retry waits twice as long as the retry before it.

## What counts as a failure

A failure is a timeout of the storage of the shop or an error of the network. A shop without any invoices isn't a failure.

## What the agent logs

The agent logs one line for each retry with the id of the shop and the number of the retry.
`

const waitBetweenRetriesPage = `# Wait between retries

The first retry waits 30 seconds. The fifth retry waits 8 minutes, because each retry waits twice as long as the retry before it.

:::agent-note
I haven't measured how long the storage of a shop takes to come back after a timeout. The waits on this page are based on the timeouts in the logs of last month.
:::

## Will the wait stop at 10 minutes?

A retry limit of 8 would make the last retry wait more than an hour.

:::decision d-2
context: The job has to finish before the shops open in the morning. Read these in order:
  1. [Timeout of the storage](storage-timeout.md) explains how long a shop takes to come back.
  2. [The steps](how-the-job-runs.md#the-steps) show how long one night of the job takes.
proposal: Stop the wait at 10 minutes.
alternative: Keep doubling the wait.
pick: proposal, because the job has to finish before the shops open.
:::
`

const firstRetryPage = `# First retry

The first retry waits 30 seconds after the shop has failed.

## Why 30 seconds

The storage of a shop is often back after a short timeout. A wait of 30 seconds is long enough for most of them.

## What the agent logs

The agent logs the id of the shop and the time of the first retry.
`

const storageTimeoutPage = `# Timeout of the storage

The storage of a shop times out after 20 seconds. The first retry starts 30 seconds after that timeout.

## Why 20 seconds

The storage service of the shops closes every connection that has been quiet for 20 seconds.
`

export const invoiceTemplatePage = `# Invoice template

Each invoice uses one template. The template is the same for every shop.

## Tax number

Each invoice shows the tax number of the shop at the top right. A guest without a company doesn't have a tax number, so the line is left out.

- A company shows its number with the prefix of its country.
- A guest sees the word "Private" instead.

## Layout

Each invoice has one page. A long invoice continues on a second page with the same header.

## Fonts

The template uses the fonts of the shop. A shop without its own fonts uses the default fonts.

## Footer

The footer shows the address of the shop and the bank details.
`

const invoiceNumbersPage = `# Invoice numbers

Each shop numbers its own invoices. The export job copies the number of each invoice into the CSV file without changing it.

## Gaps in the numbers

A cancelled invoice keeps its number. That's why the numbers in a file can have gaps.
`

// The file name of each page in the pages folder of the example
export const examplePages = {
  'index.md': indexPage,
  '1-how-the-job-runs.md': howTheJobRunsPage,
  '2-retry-limit.md': retryLimitPage,
  '2.1-wait-between-retries.md': waitBetweenRetriesPage,
  '2.1.1-first-retry.md': firstRetryPage,
  '2.1.1.1-storage-timeout.md': storageTimeoutPage,
  '3-invoice-template.md': invoiceTemplatePage,
  '3.1-invoice-numbers.md': invoiceNumbersPage,
}

// Creates the invented scratch pad in the folder `home` and returns the name of its folder. The
// server doesn't have to run yet. `run` runs the built tool with the words it's passed and returns
// what the tool printed.
export function createExampleScratchPad(run, home) {
  const pad = basename(
    run('new', 'Invoice export')
      .split('\n')[0]
      .replace(/^created /, ''),
  )
  const runInPad = (...words) => run('--pad', pad, ...words)
  runInPad('goal', 'Ship the invoice export job.')
  runInPad('task', 'add', 'Design the export job')
  runInPad('task', 'add', 'Write the invoice template')
  runInPad('task', 'add', 'Check the retry limit')
  runInPad('task', 'start', '1')
  runInPad('task', 'done', '1')
  runInPad('decide', 'The export job runs every night.')
  runInPad('decide', 'A guest without a company sees the word Private.')
  const pages = join(home, pad, 'pages')
  for (const [file, markdown] of Object.entries(examplePages)) {
    writeFileSync(join(pages, file), markdown)
  }
  return pad
}

// The id of a page is its file name without the number, like pages/retry-limit.md.
function pageOf(file) {
  return `pages/${file.replace(/^[\d.]+-/, '')}`
}

// The anchor that the browser sends for a selection of `selectedText` in the page `file`. Each
// selected text in the examples is in a paragraph on one line.
function anchorOf(file, selectedText) {
  const lines = examplePages[file].split('\n')
  const index = lines.findIndex((line) => line.includes(selectedText))
  const [prefix, suffix] = lines[index].split(selectedText)
  return {
    firstLine: index + 1,
    lastLine: index + 1,
    selectedText,
    prefix: prefix.trim(),
    suffix: suffix.trim(),
  }
}

const minute = 60_000

// The examples of the features that Nick checks on the demo, in the order they're added. The
// agent's part of each example is made with the agent's commands. Nick's part is made with the API
// of the browser page, in the same way as the browser makes it. The only exception is writtenAgo,
// which changes the time of a message in pad.db directly. The API always stamps a message with the
// current time, so a comment that has waited for a while can't be made through the API. Add an
// example to this list for every new feature.
// A small image of the demo, which is 3 bands rather than a screenshot of a real screen
const failureScreen =
  'iVBORw0KGgoAAAANSUhEUgAAAUAAAABaCAIAAABGyBi0AAAA9klEQVR42u3TwQkAIBADwevHTq3Npw/LEe6qCMyQCgJbC4hVLgABAwIGBAwCBgQMCBgQMAgYEDAgYBAwIGBAwICAQcCAgAEBAwIGAQMCBgQMAgYEDAgYEDAIGBAwIGCgA95ALAGDgAEBAwIGAQMCBgQMCBgEDAgYEDAIGBAwIGBAwCBgQMCAgAEBg4ABAQMCBgEDAgYEDAgYBAwIGBAwMAG/e8wsdAI2E7CZCdjMBGwmYDMTsJkJ2MwEbCZgMxOwmQnYTMBmJmAzE7CZCdhMwGYmYDMTsJkJ2EzAZiZgMxOwmYDNTMBmJmAzE7CZCdhMxGYmYDPrfVP7KJU2MChhAAAAAElFTkSuQmCC'

const featureExamples = [
  {
    feature:
      'A section that the agent collapsed, which Nick opens with the control at the right end of its title',
    add: (demo) =>
      demo.changePage(
        '1-how-the-job-runs.md',
        (text) =>
          `${text}
## The columns of the file {collapsed}

The file has one column for the invoice number, one for the shop and one for the total.

A shop without any invoices still receives the file, with the header row and no lines.
`,
      ),
  },
  {
    feature:
      'The mini map marks a decision with a dot beside its section, and its button goes to the next decision that waits for Nick',
    // The pages of the demo already ask 3 decisions, so this example doesn't change anything. Page
    // 1 asks a decision that Nick has answered, and page 2 and page 2.1 ask one that waits for him.
    add: () => undefined,
  },
  {
    feature: 'An image that is a file in the images folder, which the page shows at its full width',
    add: (demo) => {
      demo.image('failure-screen.png', failureScreen)
      demo.changePage(
        '2-retry-limit.md',
        (text) =>
          `${text}
## The screen that Nick sees when a shop fails

![The failure screen of the export job](images/failure-screen.png)

The screen names the shop and the invoice that the job couldn't read.
`,
      )
    },
  },
  {
    feature:
      'A comment with a screenshot that Nick added. Nick adds an image with the picture button under a comment or a reply box, by dropping a file on the box or by pasting a screenshot. The agent reads the file in the images folder',
    // The example sends the screenshot to the same route as the browser does, so the example also
    // checks that the server saves the file.
    add: async (demo) => {
      const { reference } = await demo.post('images', {
        contentType: 'image/png',
        base64: failureScreen,
      })
      await demo.comment('comment', '2-retry-limit.md', {
        selectedText:
          'A failure is a timeout of the storage of the shop or an error of the network.',
        message: `The shop of this screen has invoices, so this is a failure.\n\n![the failure screen](${reference})`,
      })
    },
  },
  {
    feature: 'A text block that shows Markdown in a box',
    add: (demo) =>
      demo.changePage(
        '1-how-the-job-runs.md',
        (text) =>
          `${text}\n:::text type=markdown\nThe **goal** of this MR is one sentence.\n\n- the first point\n- the second point\n:::\n`,
      ),
  },
  {
    feature: 'The progress tracker shows the item that the agent waits for',
    add: (demo) => demo.agentWaitsFor('t-1'),
  },
  {
    feature: 'A comment that the agent has replied to, which waits for Nick',
    add: async (demo) => {
      await demo.comment('comment', '1-how-the-job-runs.md', {
        selectedText: 'uploads the file to the storage of the shop',
        message: 'Does the upload retry with the same limit as the export job?',
      })
      demo.agent('show', 'c-1')
      demo.agent(
        'reply',
        'c-1',
        'Yes. The upload uses the retry limit of the job, so it will retry 8 times too.',
      )
    },
  },
  {
    feature: 'A comment that has waited for the agent for longer than 15 minutes',
    add: async (demo) => {
      await demo.comment('comment', '2-retry-limit.md', {
        selectedText: "A shop without any invoices isn't a failure.",
        message: 'Does a shop without any invoices still receive an empty file?',
      })
      demo.writtenAgo('c-2', 40 * minute)
    },
  },
  {
    feature: 'A resolved comment',
    add: async (demo) => {
      await demo.comment('comment', '3-invoice-template.md', {
        selectedText: 'the line is left out',
        message: 'Is the line left out for a company outside the EU too?',
      })
      demo.agent('show', 'c-3')
      demo.agent(
        'reply',
        'c-3',
        'No. A company outside the EU shows the number of its own country.',
      )
      await demo.post('threads/c-3/resolve', {})
    },
  },
  {
    feature: 'A grammar note that waits for a subagent',
    add: async (demo) => {
      await demo.comment('grammar', '2.1.1-first-retry.md', {
        selectedText: 'most of them',
        message: 'Write which shops “them” means.',
      })
    },
  },
  {
    feature: 'A decision that Nick has answered, which is shown in the margin',
    add: async (demo) => {
      await demo.post('decisions/d-1', {
        page: pageOf('1-how-the-job-runs.md'),
        choice: 'proposal',
      })
    },
  },
  {
    feature: 'A comment and a reply in the outbox',
    add: async (demo) => {
      await demo.post('outbox/comments', {
        type: 'comment',
        page: pageOf('2.1-wait-between-retries.md'),
        ...anchorOf('2.1-wait-between-retries.md', 'more than an hour'),
        message: 'Is an hour a problem if the job starts at 02:00?',
      })
      await demo.post('outbox/replies', {
        thread: 'c-1',
        message: 'Then the upload can log its retries in the same line as the export job.',
      })
    },
  },
  {
    feature:
      'The search, where ⌘K and “retry” find a line on most pages, and “limit.md” only finds the address of a link on the index page, which the page scrolls to without a highlight',
    // The pages of the demo already contain both searches, so this example doesn't change anything.
    add: () => undefined,
  },
  {
    feature: 'A new page, and a read page whose section has changed',
    add: async (demo) => {
      const { pages } = await demo.get('read-marks')
      for (const page of pages.filter((each) => each.page !== pageOf('3.1-invoice-numbers.md'))) {
        await demo.post(`pages/${encodeURIComponent(page.page.replace(/^pages\//, ''))}/read`, {
          sections: page.sections,
        })
      }
      demo.changePage('3-invoice-template.md', (markdown) =>
        markdown.replace(
          'continues on a second page with the same header.',
          'continues on a second page with the same header. The total is only shown on the last page.',
        ),
      )
    },
  },
  {
    feature:
      'The Inbox with 2 decisions and a reply that need an answer, above the collapsed updates to a page with several changed sections, a page with one changed section and a new page',
    add: async (demo) => {
      demo.changePage('3-invoice-template.md', (markdown) =>
        markdown
          .replace('at the top right.', 'at the top right, under the logo of the shop.')
          .replace('uses the default fonts.', 'uses the default fonts of the export job.')
          .replace('and the bank details.', 'and the bank details of the shop.'),
      )
      demo.changePage(
        '2-retry-limit.md',
        (markdown) => `${markdown}
## Will the job tell the team after the last retry?

The team only reads the log in the morning. That's why a shop that fails every retry can wait a whole day for its file.

:::decision d-3
context: A shop that fails every retry can wait a whole day for its file. Read these in order:
  1. [What counts as a failure](#what-counts-as-a-failure) explains when the job retries a shop.
  2. [What the agent logs](#what-the-agent-logs) shows what the team reads in the morning.
proposal: Send an email to the team after the last retry.
alternative: Only write the failure to the log.
pick: proposal, because a shop expects its file in the morning.
:::
`,
      )
    },
  },
  {
    feature:
      'The decisions and the replies in the Inbox sorted together by time, with decision d-2 older than the reply of the agent and decision d-3 newer',
    add: async (demo) => {
      demo.writtenAgo('c-1', 30 * minute)
      demo.savedAgo('2.1-wait-between-retries.md', 2 * 60 * minute)
    },
  },
  {
    feature:
      'A resolved comment with 4 messages, which is shown as its marker in the margin above the card of the open comment c-1',
    add: async (demo) => {
      await demo.comment('comment', '1-how-the-job-runs.md', {
        selectedText: 'handles every shop in 3 steps',
        message: 'Does the job handle the shops one after another or all at the same time?',
      })
      demo.agent('show', 'c-4')
      demo.agent('reply', 'c-4', 'One after another, so a slow shop delays the shops after it.')
      await demo.post('threads/c-4/replies', {
        message: 'Can a slow shop make the job run past the morning?',
      })
      demo.agent('show', 'c-4')
      demo.agent(
        'reply',
        'c-4',
        'No. Each shop has a limit of 10 minutes. The job moves on to the next shop once the limit is reached.',
      )
      await demo.post('threads/c-4/resolve', {})
    },
  },
  {
    feature:
      "The descriptions of the first 2 tasks below the list of tasks on the progress tracker, whose titles link to them. The last task doesn't have a description.",
    add: async (demo) => {
      demo.agent('task', 'describe', '1', {
        input: `- The job runs once a night in 3 steps, which are listed in [how the job runs](how-the-job-runs.md#the-steps).
- A slow shop can make an upload fail. [The retry limit](retry-limit.md) explains when the job tries a shop again.
- Nick has decided to raise the retry limit to 8 in [the decision about the retry limit](how-the-job-runs.md#will-the-export-job-retry-8-times).
`,
      })
      demo.agent('task', 'describe', '2', {
        input: `- Every shop uses the same template, which is described in [the invoice template](invoice-template.md).
- A guest without a company doesn't have a tax number, so [the tax number](invoice-template.md#tax-number) is left out.
- The export copies the number of each invoice without changing it, as explained in [the invoice numbers](invoice-numbers.md).
`,
      })
    },
  },
  {
    feature:
      'Task 4 "Build the export job" with 3 subtasks in mixed states. Its chevron on the progress tracker shows 4.1 done, 4.2 in progress and 4.3 to do. The description of subtask 4.1 is in a collapsed section inside the collapsed section of task 4.',
    add: async (demo) => {
      demo.agent('task', 'add', 'Build the export job')
      demo.agent('subtask', 'add', '4', 'Retry a failed export')
      demo.agent('subtask', 'add', '4', 'Log each retry')
      demo.agent('subtask', 'add', '4', 'Alert the team after the last retry')
      demo.agent('subtask', 'start', '4.1')
      demo.agent('subtask', 'done', '4.1')
      demo.agent('subtask', 'describe', '4.1', {
        input: `- A failed shop is tried again after a wait, which is explained in [the wait between retries](wait-between-retries.md#will-the-wait-stop-at-10-minutes).
- Each retry is one line of the log, which is the next subtask <task:t-6>.
`,
      })
    },
  },
  {
    feature:
      'Task 2 "Agree the retry limit with Jo", which was added as task 5 and then moved before the invoice template. The tasks after it were numbered again, so the export job is task 5 with the subtasks 5.1 to 5.3.',
    add: async (demo) => {
      demo.agent('task', 'add', 'Agree the retry limit with Jo')
      demo.agent('task', 'move', '5', '--before', '2')
    },
  },
  {
    feature:
      'The chips "Part of task" at the top of the retry limit and of each page below it, like the first retry. Task 1 and task 4 "Check the retry limit" both link to the retry limit, so each of those pages shows 2 chips. Task 1 also links to a heading of how the job runs, which doesn\'t count.',
    add: async (demo) => {
      demo.agent('task', 'describe', '4', {
        input: `- The job retries a failed shop 5 times, which is explained in [the retry limit](retry-limit.md).
`,
      })
    },
  },
  {
    feature:
      'A task reference on the new page invoice numbers, which shows the current number and title of the task "3 Write the invoice template" as a link to the task on the progress tracker. The task was task 2 when the reference was written.',
    add: async (demo) => {
      demo.changePage(
        '3.1-invoice-numbers.md',
        (markdown) => `${markdown}
The template that shows the numbers is built in <task:t-2>.
`,
      )
    },
  },
  {
    feature:
      'Subtask 5.3 "Alert the team after the last retry" and task 2 "Agree the retry limit with Jo" are assigned to Nick. Each row shows the dark mark on the progress tracker and task 5 shows a small dot. A click on the row of 5.3 shows what Nick has to do, why the agent can\'t do it and a link to its description. Both are in the Inbox below the decisions, where Nick can mark them as done.',
    add: async (demo) => {
      demo.agent(
        'subtask',
        'assign',
        '5.3',
        '--do',
        'Ask the support team which channel they read at night.\nThe alert will be sent to that channel after the last retry of a shop.\n\nWrite the name of the channel in a comment on the retry limit.',
        '--why',
        "The agent can't talk to the support team. The channel isn't written down anywhere in the code either.",
      )
      demo.agent('subtask', 'describe', '5.3', {
        input: `- The alert is sent once per shop, after the last of its retries, which are explained in [the retry limit](retry-limit.md).
`,
      })
      demo.agent(
        'task',
        'assign',
        '2',
        '--do',
        'Agree the retry limit with Jo before the job goes live.',
        '--why',
        'Jo only talks to Nick about the limits of the shops.',
      )
    },
  },
  {
    feature:
      "The threads of the tasks that are assigned to Nick. Each assigned row on the progress tracker has a speech bubble, which opens the thread below the row. Nick asked a question in the thread of subtask 5.3 and the agent has replied so the reply is in the Inbox. Task 6 doesn't have a thread yet. Click its bubble to write the first message. Task 3 isn't assigned to Nick any more, but the row of task 3 still has the speech bubble because Nick had already written in the thread.",
    add: async (demo) => {
      const tracker = await demo.get('progress-tracker')
      const alertTeam = tracker.tasks
        .flatMap((task) => task.subtasks)
        .find((subtask) => subtask.number === '5.3')
      const { thread } = await demo.post(`tasks/${alertTeam.id}/threads`, {
        message: 'Does the alert go to the support team or to the shop as well?',
      })
      demo.agent('show', thread.id)
      demo.agent(
        'reply',
        thread.id,
        'Only to the support team. The shop sees the failed export in its own dashboard.',
      )
      const template = tracker.tasks.find((task) => task.title === 'Write the invoice template')
      demo.agent(
        'task',
        'assign',
        String(template.number),
        '--do',
        'Send the invoice template to Jo.',
        '--why',
        'Only Nick talks to Jo.',
      )
      const { thread: templateThread } = await demo.post(`tasks/${template.id}/threads`, {
        message: 'Is the version with the new logo the one to send?',
      })
      demo.agent('show', templateThread.id)
      demo.agent('reply', templateThread.id, 'Yes. The new logo was added yesterday.')
      demo.agent('task', 'unassign', String(template.number))
    },
  },
  {
    feature:
      'Task 6 "Run the export on staging" was assigned to Nick before the agent added its subtask 6.1. Until the agent assigns 6.1, the commands status and check report task 6 as a problem. The command task show 6 prints the assignment of task 6, which the agent can reuse for 6.1. Run the tool with SCRATCH_PADS_HOME set to the folder that pnpm try prints to see the output.',
    add: async (demo) => {
      demo.agent('task', 'add', 'Run the export on staging')
      demo.agent(
        'task',
        'assign',
        '6',
        '--do',
        'Run the export job on staging for one shop and open the file that it writes.',
        '--why',
        "The agent can't log in to staging.",
      )
      demo.agent('subtask', 'add', '6', 'Open the file of one shop')
    },
  },
  {
    feature:
      'The Hide button on the card of a resolved thread, which hides the card behind its marker. The card of the resolved comment c-3 on the invoice template shows the button when the card is opened from its marker. To see a card that the agent resolved while Nick was on the page, open the first retry. Then run the command done g-1 "Wrote which shops." with SCRATCH_PADS_HOME set to the folder that pnpm try prints. The card of g-1 stays in the margin until Nick presses Hide.',
    // The grammar note g-1 still waits for the agent. That's why this example doesn't need to add
    // anything.
    add: () => undefined,
  },
  {
    feature:
      'A comment of Nick that contains a link to a page of the scratch pad, a link to another site and a bare address. The comment waits for the agent, so it adds nothing to the Inbox.',
    add: async (demo) => {
      await demo.comment('comment', '1-how-the-job-runs.md', {
        selectedText: 'The network of a small shop can be slow in the evening.',
        message:
          'The [retry limit](2-retry-limit.md) page covers this, as does [the Node docs](https://nodejs.org/docs). See also https://example.com/retries.',
      })
    },
  },
  {
    feature:
      'A decision with changes requested and a decision that the agent has reopened. Open the Decisions page, which starts on Open, and press Changes requested. The decision d-4 is not in the Inbox because Nick has asked the agent to change it. The decision d-5 is open again after 2 rounds of changes. The card of d-5 lists both rounds oldest first, each with the reason of Nick and the line of the agent.',
    add: async (demo) => {
      demo.changePage(
        '2-retry-limit.md',
        (markdown) => `${markdown}
## Who receives the email after the last retry?

:::decision d-4
context: The team reads the log in the morning. Read these in order:
  1. [What the agent logs](#what-the-agent-logs) shows what the team reads.
proposal: Send the email to the whole team.
alternative: Send the email to the person on call.
pick: proposal, because the team reads the log together.
:::

## Will the job retry a shop at night?

:::decision d-5
context: The storage of a shop is often down at night. Read these in order:
  1. [What counts as a failure](#what-counts-as-a-failure) explains when the job retries a shop.
proposal: Retry a failed shop at night.
alternative: Retry a failed shop in the morning.
pick: proposal, because the storage is often back after a few minutes.
:::
`,
      )
      const page = pageOf('2-retry-limit.md')
      await demo.post('decisions/d-4/request-changes', {
        page,
        reason: "The options don't say who the team is.",
      })
      await demo.post('decisions/d-5/request-changes', {
        page,
        reason: 'Say how long the storage of a shop is down at night.',
      })
      demo.agent('reopen', 'd-5', 'Added how long the storage is down at night to the context.')
      await demo.post('decisions/d-5/request-changes', {
        page,
        reason: 'Say which shops are down at night, because only some shops are.',
      })
      demo.agent(
        'reopen',
        'd-5',
        'Added that only the shops in other time zones are down at night.',
      )
    },
  },
  {
    feature:
      'A decision page, which the agent creates with page --type=decision and fills in. The page "When does the job retry a shop?" is a sub page of the retry limit. The agent filled in the page and ran ready d-6, so the page is open. It is in the Inbox as d-6 and the row links to the page. The page shows the status under its title, a table of contents and a Decision section with a button for each of its 3 options. The second option has a before and after of code. The parent page links to the decision page.',
    add: async (demo) => {
      demo.agent('page', '2-retry-limit.md', 'night-retries.md', '--type=decision')
      demo.changePage(
        '2.2-night-retries.md',
        (template) => `${template.split('\n').slice(0, 3).join('\n')}
# When does the job retry a shop?
The job retries a shop that has failed. This page decides when the retry starts.

## Context
The storage of a shop is often down at night. For example, shop 12 fails 3 nights a week between 01:00 and 02:00. The job starts at 01:00, so the first retry also fails.

## Options

### Option 1: Retry at once
The job retries a failed shop straight after the failure.

### Option 2: Retry after the storage is back
The job waits until the storage of the shop answers. The current text of the step:

\`\`\`text
retry(shop)
\`\`\`

The proposed text of the step:

\`\`\`text
waitUntilStorageIsBack(shop)
retry(shop)
\`\`\`

### Option 3: Retry in the morning
The job retries every failed shop at 07:00.

## Agent recommendation
Option 2, because the storage is back after a few minutes and a shop gets its file before the morning.
`,
      )
      demo.changePage(
        '2-retry-limit.md',
        (markdown) => `${markdown}
The page [When does the job retry a shop?](night-retries.md) compares 3 options for the first retry.
`,
      )
      demo.agent('ready', 'd-6')
    },
  },
  {
    feature:
      'A draft decision page. The agent created the page with page --type=decision and has not filled in the template. Nick can open the page. It shows the status Draft without a table of contents or a Decision section, and the decision d-7 is not in the Inbox or on the Decisions page. check lists the placeholders and reports that the retry limit page does not link to the page. The command ready d-7 fails and lists the same problems.',
    add: async (demo) => {
      demo.agent('page', '2-retry-limit.md', 'storage-costs.md', '--type=decision')
    },
  },
  {
    feature:
      'A decision page that was open and then broke the template. The agent made the page ready and then deleted the second option from the file. The page stays in the Inbox with the status Open and a button for the remaining option. The server shows the problems under the marker. The agent sees the same problems in check, inbox and wait.',
    add: async (demo) => {
      demo.agent('page', '2-retry-limit.md', 'tax-rounding.md', '--type=decision')
      demo.changePage(
        '2.4-tax-rounding.md',
        (template) => `${template.split('\n').slice(0, 3).join('\n')}
# Which module rounds the tax?
The invoice and the export both round the tax. This page decides which module rounds it.

## Context
The invoice rounds each line and the export rounds the total. For example, 3 lines of 0.333 give 1.00 in the invoice and 0.99 in the export.

## Options

### Option 1: The invoice module
The invoice module rounds every line.

### Option 2: The export module
The export module rounds the total.

## Agent recommendation
Option 1, because the invoice is the legal document.
`,
      )
      demo.agent('ready', 'd-8')
      demo.changePage('2.4-tax-rounding.md', (markdown) =>
        markdown.replace(/### Option 2[\s\S]*?(?=## Agent recommendation)/u, ''),
      )
    },
  },
  {
    feature:
      'The links in what Nick has to do for task 2 "Agree the retry limit with Jo". Open the row of task 2 on the progress tracker, the Inbox or the Inbox / Outbox page. The first line has all 3 kinds of link. The link to what counts as a failure opens that section of the retry limit in the scratch pad. The link to the rules of the bank and the bare URL of the notes open another site in a new tab. In the Inbox, a click anywhere else on the entry opens task 2. The asterisks around *before* are shown as text. The URL of the old limit is in backticks, which is why it is shown as code rather than as a link.',
    add: async (demo) => {
      demo.agent(
        'task',
        'assign',
        '2',
        '--do',
        "Agree the retry limit with Jo *before* the job goes live. Read [what counts as a failure](retry-limit.md#what-counts-as-a-failure), [the rules of the bank](https://example.com/bank-rules) and Jo's notes at https://example.com/jo-notes.\n\nThe old limit is at `https://example.com/old-limit`. Write the new limit in a comment on the retry limit.",
        '--why',
        'Jo only talks to Nick about the limits of the shops.',
      )
    },
  },
  {
    feature:
      'The title of the tab, which switches to "(9) Waiting for you · Invoice export" for 3 seconds every 15 seconds while Nick looks at another tab or another app. The count is the count on the Inbox button.',
    // Every item that the examples above add to the Inbox already waits for Nick. That's why this
    // example doesn't need to add anything.
    add: async () => {},
  },
  {
    feature:
      'Draft mode in the top bar and a queued decision in the outbox. Search and desktop notifications are in the footer of the left sidebar. Toggle Draft mode on in the top bar to queue comments, replies and decisions instead of sending them straight away. Decision d-2 on "Wait between retries" is already queued in the outbox so Nick can review and send all.',
    add: async (demo) => {
      await demo.post('outbox/decisions/d-2', {
        page: 'pages/wait-between-retries.md',
        choice: 'proposal',
      })
    },
  },
  {
    feature:
      'A comment with a message of Nick that the agent has not read. The agent read the first message before Nick wrote the second one, so the tool refuses the reply until the agent has read the thread. Run `scratch-pad reply <id> "..."` with SCRATCH_PADS_HOME set to the folder that pnpm try prints to see the reason it prints, then `scratch-pad reply` again after `scratch-pad show <id>`.',
    add: async (demo) => {
      const { thread } = await demo.comment('comment', '1-how-the-job-runs.md', {
        selectedText: 'The job reads the paid invoices of the day',
        message: 'Does the job read an invoice that a shop paid twice?',
      })
      demo.agent('show', thread.id)
      await demo.post(`threads/${thread.id}/replies`, {
        message: 'And does it read an invoice that was paid after the job ran?',
      })
    },
  },
  {
    feature:
      'Page 1 has several threads that aren’t resolved, so each press of the key T opens the card of the next one down the page, and the last press starts again at the first card',
    // The examples above already add most of the threads of page 1. This example adds one more,
    // which is further down the page than the others.
    add: async (demo) => {
      await demo.comment('grammar', '1-how-the-job-runs.md', {
        selectedText: 'The code for one shop is short',
        message: 'Say which shop the code is for.',
      })
    },
  },
  {
    feature:
      'The key O opens the Outbox in the top bar with the focus on the first item in it, or on the panel itself when the Outbox is empty',
    // The example of the comment and the reply in the outbox already puts 2 items in it, so this
    // example doesn't change anything.
    add: () => undefined,
  },
  {
    feature:
      'The filter "Not done" on the progress tracker, which hides the tasks that are done. Task 1 "Design the export job" is done, so All counts 6 tasks and Not done counts 5. Subtask 5.1 stays under task 5 although it is done, because task 5 is not complete. An address that names task 1, like progress-tracker#t-1, still opens the row of that task.',
    // The examples above have already marked task 1 and subtask 5.1 as done, so this example
    // doesn't change anything.
    add: () => undefined,
  },
  {
    feature:
      'A questionnaire page, which the agent creates with page --type=questionnaire and fills in. The page "Export requirements" is a sub page of the retry limit. The agent filled in the page and ran ready q-1, so the page is open. It is in the Inbox as q-1 and the row links to the page. The page shows numbered radio, checkbox, text and textarea questions and keeps the submit button disabled until required questions are answered.',
    add: async (demo) => {
      demo.agent('page', '2-retry-limit.md', 'export-requirements.md', '--type=questionnaire')
      demo.changePage(
        '2.5-export-requirements.md',
        (template) => `${template.split('\n').slice(0, 2).join('\n')}

# Export requirements

Confirm these constraints before designing the nightly export job.

## 1. Preferred export format {required}
type: radio
hint: Choose the primary nightly file format.
- CSV (one row per line item)
- Parquet (columnar archive)
- JSONL (newline-delimited)
- other: Specify another format

## 2. Included invoice statuses {required}
type: checkbox
hint: Select every status that downstreams expect.
- Paid
- Voided
- Refunded

## 3. Nightly schedule window (UTC) {required}
type: text
placeholder: e.g. 02:00 UTC

## 4. Rollback notes
type: textarea
hint: Anything else the engineering team should keep in mind.
placeholder: Optional context or constraints
`,
      )
      demo.changePage(
        '2-retry-limit.md',
        (markdown) => `${markdown}
Complete [Export requirements](export-requirements.md) before the retry window changes.
`,
      )
      demo.agent('ready', 'q-1')
    },
  },
  {
    feature:
      'A draft questionnaire page. The agent created the page with page --type=questionnaire and has not run ready q-2. Nick can open the page. It shows only the title and the Draft notice without questions or form controls, and q-2 is not in the Inbox.',
    add: async (demo) => {
      demo.agent('page', '2-retry-limit.md', 'access-review.md', '--type=questionnaire')
    },
  },
  {
    feature:
      'A scoped hybrid glossary: pad-wide terms (CSV) and page-scoped terms (--page invoice-template.md for Tax number, --page retry-limit.md for Timeout inherited across retry subpages) are highlighted inline with a leading book icon, show their scope on hover, expand the collapsible Terms on this page drawer on click, and appear grouped by scope on the Glossary page in the left navigation.',
    add: async (demo) => {
      demo.agent(
        'glossary',
        'add',
        'CSV',
        '--definition',
        'Comma-separated values file written once per shop every night.',
      )
      demo.agent(
        'glossary',
        'add',
        'Tax number',
        '--page',
        'invoice-template.md',
        '--aliases',
        'tax numbers',
        {
          input:
            'The VAT registration identifier printed at the top right of an invoice. See [Tax number](invoice-template.md#tax-number) for guest handling.',
        },
      )
      demo.agent(
        'glossary',
        'add',
        'Timeout',
        '--page',
        'retry-limit.md',
        '--aliases',
        'timeouts',
        '--definition',
        'When a shop storage connection closes after 20 seconds without answering.',
      )
    },
  },
]

// Adds every example of `featureExamples` to the scratch pad `pad` while its server is running at
// `address`, like http://127.0.0.1:4800/.
export async function addFeatureExamples({ run, home, pad, address }) {
  const api = `${address}api/scratch-pads/${encodeURIComponent(pad)}/`
  const request = async (path, init) => {
    const response = await fetch(`${api}${path}`, init)
    if (!response.ok) {
      throw new Error(
        `${init?.method ?? 'GET'} ${path} returned ${response.status}: ${await response.text()}`,
      )
    }
    return response.json()
  }
  const post = (path, body) =>
    request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  const demo = {
    agent: (...words) => run('--pad', pad, ...words),
    get: (path) => request(path),
    post,
    comment: (type, file, { selectedText, message }) =>
      post('threads', { type, page: pageOf(file), ...anchorOf(file, selectedText), message }),
    // The row that `scratch-pad wait` writes when it starts a wait, and that it deletes when the wait
    // ends. The tracker shows it while it is there.
    agentWaitsFor: (item) => {
      const database = new DatabaseSync(join(home, pad, 'pad.db'), { timeout: 5000 })
      try {
        database
          .prepare(
            `INSERT INTO agent_wait (id, item, time) VALUES (1, ?, ?)
             ON CONFLICT (id) DO UPDATE SET item = excluded.item, time = excluded.time`,
          )
          .run(item, new Date().toISOString())
      } finally {
        database.close()
      }
    },
    // Moves the time of every message of a thread back, as if Nick had written it earlier
    writtenAgo: (thread, milliseconds) => {
      const database = new DatabaseSync(join(home, pad, 'pad.db'), { timeout: 5000 })
      try {
        database
          .prepare('UPDATE messages SET time = ? WHERE thread_id = ?')
          .run(new Date(Date.now() - milliseconds).toISOString(), thread)
      } finally {
        database.close()
      }
    },
    // Moves the time that a page was last written back, as if the agent had saved the page earlier.
    // When the server first finds a decision, it records the time that the page of the decision was
    // last written as the time of the decision. That's why this only changes the time of a decision
    // that the server hasn't found yet.
    savedAgo: (file, milliseconds) => {
      const saved = new Date(Date.now() - milliseconds)
      utimesSync(join(home, pad, 'pages', file), saved, saved)
    },
    // Changes a page on the disk, as the agent does with its own tools. `change` is passed the
    // text that is on the disk now so that an example can change a page again after an earlier
    // example.
    changePage: (file, change) => {
      const path = join(home, pad, 'pages', file)
      writeFileSync(path, change(readFileSync(path, 'utf8')))
    },
    // Writes an image into the images folder of the scratch pad, as the agent does with its own
    // tools. A page shows it with the line that `scratch-pad image add` prints.
    image: (name, base64) => {
      mkdirSync(join(home, pad, 'images'), { recursive: true })
      writeFileSync(join(home, pad, 'images', name), base64, 'base64')
    },
  }
  for (const example of featureExamples) {
    await example.add(demo)
  }
}
