---
name: architecture-proposal-analysis
description: Analyse an architecture proposal and write the analysis on an HTML page. The agent writes the content in Markdown. A script generates the HTML. Trigger on "analyse this architecture proposal" or "/architecture-proposal-analysis".
---

# Architecture proposal analysis

This skill analyses an architecture proposal. You write the analysis in a Markdown file, while `render.mjs` generates the HTML page from that file.

`$skill` below is the base directory of this skill, which is the folder that the harness prints when it loads the skill.

## The principles

These are principles, not exact quantifiable checks. The example under a principle shows one case. It isn't a rule.

The examples come from [the example analysis](examples/vaccination-reminders.md), which is about the reminders of a veterinary clinic.

### The agent writes the content, code handles the scaffolding

`render.mjs` generates the HTML, which includes these parts:

- the sidebar
- the table of contents
- the diagrams

### Start with a crisp and clear definition of exactly what the proposal is

In the example, the first paragraph defines the proposal: the vaccination reminder rules will move from the `clinics` context into the planned `reminders` context.

### Use diagrams where possible and avoid walls of text

In the example, a diagram shows the dependencies of the planned context. Another diagram shows the dependency that exists today.

### Start with the structure and minimal details

The user decides where more information is required. [The procedure](#the-procedure) shows the steps.

### Progressive disclosure, the anti-Hollywood principle

Don't dump lots of unconnected points and then join them all together at the end.

### The title tells a first-time reader what the page is about

In the example, the title is a question: "Should the vaccination reminder rules move into the planned reminders context?"

### Precision over vagueness

State what actually happens. In the example, "`reminders` reads `GetOwnerContact(owner)` from `patients`" replaces a vague sentence like "reminders gets the details".

### Explain a rule at the level that a reader needs to act on the rule

In the example, the rule about the owner's contact details is explained in 3 layers:

- the business rule, as Given/When/Then scenarios
- where each part of the rule is stored
- the options for the context that enforces the rule

### Make the kind of each dependency visible

In the example, each arrow shows whether the dependency is a read or a write.

### Make the direction of each dependency explicit

In the example, the text states that `reminders` depends on `patients`. The arrow points from `reminders` to `patients`.

### Fit the diagram to the reader's question

In the example, a sequence diagram answers the question "why does `reminders` need the owner's contact details?".

### Collapse detail that only some readers need

In the example, the section with the sequence diagram is collapsed.

## The procedure

1. Write the structure of the analysis with minimal details. [The skeleton of the example](examples/vaccination-reminders-skeleton.md) shows one first draft.
2. Render the page and open it:

   ```bash
   node "$skill/render.mjs" <file>.md
   open <file>.html
   ```

3. The user decides where more information is required. Add it, then render the page again.

## The recipe for a bounded context

Use this recipe when a proposal adds a new bounded context, or when you analyse a context that exists. [The example analysis of the reminders context](examples/reminders-context/analysis.md) shows the full output.

1. Write the analysis with [the procedure](#the-procedure).
2. Write a JSON file for each of these diagrams:
   - a bounded context canvas, which shows the parts of the context on one page
   - a system context diagram, which puts the context in the middle with its neighbours around it
   - a message flow diagram for each scenario that the reader must follow
3. Generate the HTML of each diagram:

   ```bash
   node "$skill/diagrams/<tool>.mjs" <file>.json
   ```

4. Show each board in the analysis with a [board preview](#board-previews), under the sentence that makes the point of its section.

The tool generates the first version of a diagram. After that, you can edit the HTML directly, for example to add a card or to change a label. A new run of the tool overwrites those edits.

Each diagram is on a board that the reader can pan and zoom. The reader can also drag each card. The browser keeps the position of each card that the reader moves.

## The diagram tools

In each JSON file, text between backticks shows as code.

### The bounded context canvas

`bounded-context-canvas.mjs` reads these fields. [canvas.json](examples/reminders-context/canvas.json) is an example.

| Field | Content |
| --- | --- |
| `name`, `summary` | The title of the context and a sentence that sums it up. |
| `purpose` | Why the context exists. |
| `classification` | `domain`, `businessModel` (a list) and `evolution`. |
| `roles` | A list of `{ name, why }`. |
| `inbound`, `outbound` | A list of collaborators: `{ name, kind, messages }`. `kind` is `context`, `actor` or `external`. The default is `context`. Each message is `{ type, name }`, where `type` is `command`, `query` or `event`. |
| `language` | A list of `{ term, meaning }`. |
| `decisions`, `assumptions`, `metrics`, `questions` | Lists of sentences. |

### The system context diagram

`system-context.mjs` reads these fields. [system-context.json](examples/reminders-context/system-context.json) is an example.

| Field | Content |
| --- | --- |
| `title`, `summary` | The heading of the page and one sentence under it. |
| `system` | The context in the middle: `{ id, name, description }`. |
| `neighbours` | A list of `{ id, name, kind, description }`. The tool puts them around the context in the order of the list, clockwise from the top. |
| `relations` | A list of `{ from, to, label }`. The arrow points from the side that depends to the side that it depends on. |

In the example, `reminders` reads booked vaccinations from `booking` and also listens to events from `booking`. These are 2 relations, which makes the kind of each dependency visible.

### The message flow diagram

`message-flow.mjs` reads these fields. [flow-reminder-sent.json](examples/reminders-context/flow-reminder-sent.json) is an example.

| Field | Content |
| --- | --- |
| `title`, `summary` | The heading of the page and one sentence under it. |
| `participants` | A list of `{ id, name, kind, at }`. `kind` is `context`, `actor` or `external`. `at` is `[column, row]` on the grid. |
| `steps` | A list of `{ from, to, type, name, note }` in order. `type` is `command`, `query` or `event`. `note` is optional. |

The tool numbers the steps. In a message flow, the arrow points from the sender of the message to the receiver. That's different from the system context diagram, where the arrow shows the direction of the dependency.

## The source format

### The page

- The first `# ` heading is the title of the page.
- The text before the first `## ` heading is the introduction. The table of contents goes after the introduction.
- Each `## ` heading is a top-level entry in the sidebar. The `### ` and `#### ` headings under it are its sub-sections.
- `{collapsed}` at the end of a `## `, `### ` or `#### ` heading starts that section closed.
- The rest of the text is normal Markdown, like a list or a table.

### Structure diagrams

A structure diagram draws boxes in rows and the dependencies between them:

````text
```diagram structure
title Option A
box app = Reception app
box patients = Patients context
box reminders = Reminders context
row app
row patients reminders
1 app -> patients write `RegisterOwner(owner, contact details)`
2 patients -> reminders read `GetRequiredContactFields(clinic)`
```
````

- `box <id> = <label>` declares a box.
- `row <id> <id> …` places boxes side by side, one row per line. Without a `row` line, all the boxes go in one row.
- A step is `<number> <from> -> <to> [read|write] <operation>`. Write `-` instead of a number for a dependency without a step number.
- The arrow points from the context that depends to the context that it depends on.

### Sequence diagrams

A sequence diagram draws the messages between participants, in order. The script numbers the messages:

````text
```diagram sequence
title The daily reminder job
participant reminders = Reminders context
participant patients = Patients context
reminders -> patients: GetDueVaccinations(1 June)
patients --> reminders: Rex, rabies, owner 41
reminders -> reminders: finds the rule for rabies
note reminders: sends the SMS 14 days before the due date
```
````

- `->` is a call and `-->` is a reply.
- A message from a participant to itself draws a loop.
- `note <id>: <text>` draws a note on the participant's lifeline.

The script stops with the line number when it can't read a line of a diagram.

### Board previews

A board preview shows a live, scaled-down copy of a board that a diagram tool generated. The path is relative to the Markdown file:

````text
```diagram board
file system-context.html
```
````

- The caption comes from the kind and the title of the board, so the caption always matches the board.
- The preview ignores the mouse, which lets the page scroll over it. A click on the preview opens the full board.
- Generate the board before you render the page, because the script stops when the board doesn't exist.

