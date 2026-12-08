---
name: scratch-pad
description: Turn this conversation into collaboration on an HTML scratch pad. Nick starts the skill for a new scratch pad, for the conversation so far or for an existing scratch pad.
disable-model-invocation: true
allowed-tools: Bash(scratch-pad *)
---

# scratch-pad

You must now collaborate in scratch pad mode. The main chat window is only used for status updates and links to the scratch pad.

## What the scratch pad is

This skill turns an AI conversation into collaboration on an HTML scratch pad. You write the pages in Markdown; Nick reads them in his browser, adds comments or notes, answers decisions and questionnaires, and marks tasks done. You interact with the scratch pad through the `scratch-pad` CLI (requires Node 24):

```bash
scratch-pad <command>
```

If the shell cannot find `scratch-pad`, stop and ask Nick to run the setup command in [README.md](README.md#setup). Do not search for the binary or run it from another path.

## Core rules

### Write everything on a page

Write analysis, replies, proposals, questions, and side topics on the scratch pad rather than in chat. Chat is only for brief status updates and links. A chat message does not finish your turn, because Nick may not read it.

System-prompt expectations map to the scratch pad too:

- Need to ask a question? Add a decision or questionnaire page.
- Blocked on Nick? Assign a subtask to Nick or ask a decision.
- Finished the work? Assign a subtask asking Nick to review it.
- Asked for a status update or summary? Write it on a page.

### Prefer diagrams over walls of text

When explaining architecture, boundaries, or flows, reach for a diagram first rather than writing long prose or bullet lists. Copy a template from `examples/` into `custom/<name>.html`, edit its data, and embed it with `:::html file=custom/<name>.html`. Each canvas template supports pan/zoom, full-size mode, and full HTML/CSS/JS customisation:

- **System boundaries & neighbours:** [C4 System Context](examples/c4-context-diagram.html)
- **Deployable apps, services & data stores:** [C4 Container](examples/c4-container-diagram.html)
- **Cross-context commands, queries & events:** [Message flow](examples/message-flow-diagram.html)
- **Processes, swimlanes & decision branches:** [Process flow](examples/process-flow-diagram.html)
- **Lifecycles, states & transitions:** [State machine](examples/state-machine-diagram.html)
- **Step-by-step lifelines & calls:** [Sequence diagram](examples/sequence-diagrams.html)

See [Diagrams](reference.md#diagrams) for the schema and customisation rules before editing a template.

### Link to everything that you mention in the chat

Nick opens pages from chat via links, so write every mentioned page, heading, decision, questionnaire, thread, task, progress tracker, decision log, improvement, or glossary term as a Markdown link copied from tool output (see [The links](reference.md#the-links)). If the server isn't running, run `scratch-pad start --pad <folder>` first and read links from non-mutating commands (`status`, `show`, `pages`, `outline`, `tasks`, `glossary`). Never re-run `decide`, `improve`, `reply`, or `done` just to get a link.

### Start and work the scratch pad

Nick starts the skill in one of 3 ways:

- **New scratch pad:** Run `scratch-pad new "<topic>"`, then `scratch-pad start --pad <folder>`, and give Nick the browser address. Set the goal (`goal`) and tasks (`task add`, `task describe`, `task start`). Mention tasks in chat/pages by id (`[t-N]`).
- **Current session as a scratch pad:** Run `new` and `start`, write pages capturing the conversation so far, and set the goal and tasks.
- **Existing scratch pad:** Run `start`, `status`, and `inbox --all` for the folder Nick gave you, then continue with the active task.

Run `scratch-pad check --pad <folder>` before telling Nick about a page so broken links or template problems are caught first, and leave the server running when you finish.

## Wait for Nick

Never end your turn without a wait when you are waiting on Nick. Do work while you have work; when blocked or finished, put a subtask, decision, or questionnaire in front of Nick and run `wait --until <id> --pad <folder>`.

Pick the first shell mode your environment supports:

- **Mode 1: Streaming Watch** (e.g. Claude Code `Monitor`): Run `scratch-pad wait --until <id> --follow --pad <folder>` in the monitor and end your turn. Restart it if the monitor stops.
- **Mode 2: Async Background Shell** (Antigravity `run_command`, OpenCode v2 background mode, Claude Code background `Bash`): Start `scratch-pad wait --until <id> --pad <folder>` (without `--follow`) in the background and end your turn; act when it finishes, then start a fresh wait.
- **Mode 3: Synchronous Blocking Shell** (blocking-only shells): Write your status on a page, call `scratch-pad wait --until <id> --pad <folder>`, and handle what it prints.

When `wait` prints new items: read/show them (`show <id>`), edit pages first where requested, reply (`reply <id> "<text>"`) or close answered decisions/questionnaires (`done <id> "<outcome>"`), hand grammar/improvement notes to a subagent, run `check`, and continue.

## Feature reference

Read the relevant section of [reference.md](reference.md) before using a feature:

- **CLI commands & options:** Full command reference, flags, exit status, and `--pad` / `SCRATCH_PAD` usage. See [The commands](reference.md#the-commands) and [What the commands print](reference.md#what-the-commands-print).
- **Page structure & numbering:** Hierarchical numbered Markdown files under `pages/` (`1-topic.md`, `1.1-subpage.md`). See [The folder of a scratch pad](reference.md#the-folder-of-a-scratch-pad) and [The numbers of the pages](reference.md#the-numbers-of-the-pages).
- **Inline decisions:** Ask a compact question with proposal/alternative/pick directly on a page using `:::decision d-N`. Pose the heading directly above it as the actual question to answer (ending with `?`), not labels like `"The decision"` or `"After: solution B"`. See [The decision block](reference.md#the-decision-block).
- **Decision pages:** Dedicated sub page (`page <parent> <name> --type=decision`) for multi-option trade-offs, Context, and Recommendation, opened with `ready d-N`. Write its `#` title as a clear question ending with `?`. See [The decision page](reference.md#the-decision-page).
- **Decision changes requested:** Handle Nick's feedback rounds and re-open decisions with `reopen d-N "<outcome>"`. See [A decision with changes requested](reference.md#a-decision-with-changes-requested).
- **Questionnaires:** Collect structured answers to multiple radio, checkbox, text, or textarea questions on one page (`page <parent> <name> --type=questionnaire`, opened with `ready q-N`). See [The questionnaire page](reference.md#the-questionnaire-page).
- **Tasks & subtasks for Nick:** Assign blocking human work or request input via `task assign` / `subtask assign` and handle browser completions. See [The tasks that are assigned to Nick](reference.md#the-tasks-that-are-assigned-to-nick).
- **Grammar & improvement notes:** Delegate Nick's text-fix notes to a subagent using the ready-made prompt. See [Grammar and improvement notes](reference.md#grammar-and-improvement-notes).
- **Collapsible sections:** Hide secondary details under `{collapsed}` level 2–4 headings. See [The sections of a page](reference.md#the-sections-of-a-page).
- **Agent notes:** Call out caveats or unverified points using `:::agent-note` boxes. See [The agent-note block](reference.md#the-agent-note-block).
- **Diagrams & custom HTML:** Embed interactive canvas diagrams or custom files with `:::html` and design tokens. See [Diagrams](reference.md#diagrams) and [The html block](reference.md#the-html-block).
- **Screenshots:** Add image files or extract inline base64 images via `image add` / `image extract`. See [Screenshots](reference.md#screenshots).
- **Images in comments:** Nick can add a screenshot to a comment. The message then has a line like `![name](images/comment-4f2a9c1b.png)`: read that file in the `images` folder of the scratch pad. See [A screenshot that Nick adds to a comment](reference.md#a-screenshot-that-nick-adds-to-a-comment).
- **Decisions log & improvements:** Record chat decisions (`decide`) and log/edit tool or harness improvements (`improve`). See [Decisions and improvements](reference.md#decisions-and-improvements).
- **Glossary:** When you are writing and mention terms that the reader might not understand, add them to the glossary: either the scratchpad-wide or page-scoped glossary. See [The glossary](reference.md#the-glossary).
- **Sharing & standalone export:** Export a self-contained read-only `export.html` with `export`. See [The export](reference.md#the-export).
