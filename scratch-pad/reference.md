# Reference for the scratch-pad tool

This file describes the details that aren't in [SKILL.md](SKILL.md), such as the options for each command. Read the section that you need rather than the whole file.

## The commands

Every command prints a few short lines. If a command fails, it will exit with a code that isn't zero. Before it exits, it will print a message to the error stream so that you know how to fix the problem.

| Command                                                                         | What it does                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new <topic>`                                                                   | Creates a scratch pad with an index page and a progress tracker                                                                                                                                                                                                                                    |
| `start [--port <port>]`                                                         | Starts the server in the background and prints the address. It never starts a second server, but it restarts a server that's running another version.                                                                                                                                              |
| `stop`                                                                          | Stops the server, which is shared by every scratch pad. It doesn't take `--pad`.                                                                                                                                                                                                                   |
| `serve [--port <port>]`                                                         | Runs the server in the foreground. `start` runs this command in the background.                                                                                                                                                                                                                    |
| `status`                                                                        | Prints the current task and what's waiting for the agent and for Nick. It will also print the scratch pad's address if the server is running.                                                                                                                                                      |
| `inbox [--type <types>]`                                                        | Prints the new items that are waiting for the agent. `--all` also prints the items that were printed before.                                                                                                                                                                                       |
| `wait --until <id> [--follow]`                                                  | Waits until Nick has been quiet for 2 minutes and then prints the new items in the same way as `inbox`. `--until` is the id of the subtask, decision or questionnaire that Nick has. It is required. `--follow` keeps running and prints each new batch.                                           |
| `show <id>`                                                                     | Prints one whole thread, decision or questionnaire                                                                                                                                                                                                                                                 |
| `reply <id> <text>`                                                             | Adds your reply to a thread, which then waits for Nick. It refuses the reply while the thread has a message of Nick that you haven't read, so run `show` first.                                                                                                                                    |
| `done <id> <outcome>`                                                           | Closes a note, decision or questionnaire with one line about what you changed                                                                                                                                                                                                                      |
| `page <parent> <file-name> [--type=<type>]`                                     | Creates a blank sub page of the parent page. With `--type=decision` or `--type=questionnaire`, the page is written from that template and gets the next free `d-N` or `q-N` id. It prints the path and the link.                                                                                   |
| `ready <id>`                                                                    | Makes a draft decision page or questionnaire page ready after the server has checked the template. Nick can then answer it.                                                                                                                                                                        |
| `reopen <id> <outcome>`                                                         | Opens a decision with changes requested again with one line about what you changed. The decision then waits for Nick.                                                                                                                                                                              |
| `pages`                                                                         | Lists the pages with their titles and their open threads, in the order of their numbers                                                                                                                                                                                                            |
| `outline <page>`                                                                | Prints the headings of a page with their line numbers                                                                                                                                                                                                                                              |
| `check [page...]`                                                               | Prints each problem in the given pages or in every page. A broken link is one example of a problem.                                                                                                                                                                                                |
| `image add <file> --alt <text>`                                                 | Copies an image from the disk into the `images` folder. It prints the Markdown line that shows the image on a page. `--alt` is the text that a reader sees when the image doesn't load.                                                                                                            |
| `goal <text>`                                                                   | Sets the progress tracker's goal                                                                                                                                                                                                                                                                   |
| `tasks`                                                                         | Lists the tasks and the subtasks with their ids and their states                                                                                                                                                                                                                                   |
| `task add <title>`                                                              | Adds a task to the end of the progress tracker                                                                                                                                                                                                                                                     |
| `task describe <number>`                                                        | Replaces the description of a task. It reads the Markdown description from standard input.                                                                                                                                                                                                         |
| `task assign <number> --do <text> --why <text>`                                 | Assigns a task without any subtasks to Nick. `--do` is what Nick has to do and `--why` is why you can't do the work yourself.                                                                                                                                                                      |
| `task unassign <number>`                                                        | Removes the assignment to Nick from a task. Use it when you've split an assigned task into subtasks and none of them are Nick's.                                                                                                                                                                   |
| `task show <number>`                                                            | Prints the state and the description of a task. When the task has subtasks, the command will list them too. When the task is assigned to Nick, the command prints what he has to do. It prints why you can't do the work too. You can edit the description and write it back with `task describe`. |
| `task start <number>`                                                           | Starts a task. A task with subtasks can't be started, because its state is worked out from the states of its subtasks.                                                                                                                                                                             |
| `task done <number>`                                                            | Finishes a task and starts the next task that's still to do and isn't assigned to Nick. A task with subtasks can't be finished, because its state is worked out from the states of its subtasks.                                                                                                   |
| `task move <number> --before <number>`                                          | Moves a task and its subtasks before another task, then numbers every task again from the top. `--after <number>` moves the task after the other task instead.                                                                                                                                     |
| `subtask add <task number> <title>`                                             | Adds a subtask after the last subtask of a task, like 2.1 under task 2. A subtask can't have subtasks.                                                                                                                                                                                             |
| `subtask describe <number>`                                                     | Replaces the description of a subtask, like 2.1. It reads the Markdown description from standard input.                                                                                                                                                                                            |
| `subtask assign <number> --do <text> --why <text>`                              | Assigns a subtask to Nick, like 2.1. `--do` is what Nick has to do and `--why` is why you can't do the work yourself.                                                                                                                                                                              |
| `subtask unassign <number>`                                                     | Removes the assignment to Nick from a subtask.                                                                                                                                                                                                                                                     |
| `subtask show <number>`                                                         | Prints the state and the description of a subtask. When the subtask is assigned to Nick, the command prints what he has to do. It prints why you can't do the work too. You can edit the description and write it back with `subtask describe`.                                                    |
| `subtask start <number>`                                                        | Starts a subtask                                                                                                                                                                                                                                                                                   |
| `subtask done <number>`                                                         | Finishes a subtask and starts the next subtask that's still to do in the same task. After the last subtask, it starts the next task that's still to do. Both commands skip the tasks and the subtasks that are assigned to Nick.                                                                   |
| `subtask move <number> --before <number>`                                       | Moves a subtask before another subtask of the same task, then numbers the subtasks again. `--after <number>` moves the subtask after the other subtask instead.                                                                                                                                    |
| `decide <text>`                                                                 | Adds a decision from the chat to the log of decisions                                                                                                                                                                                                                                              |
| `improve <title>`                                                               | Logs an improvement to the harness, the skill, the tool or the UX. It reads the Markdown details from standard input.                                                                                                                                                                              |
| `improvement edit <number> <title>`                                             | Replaces the title and the details of an improvement. It reads the new Markdown details from standard input.                                                                                                                                                                                       |
| `improvement delete <number>`                                                   | Deletes an improvement                                                                                                                                                                                                                                                                             |
| `glossary [--page <page>]`                                                      | Lists the glossary terms with their slugs, scopes, aliases and links (all terms, or filtered to `--page`)                                                                                                                                                                                          |
| `glossary add <term> [--page <page>] [--definition <text>] [--aliases <list>]`  | Defines a concept in the glossary (pad-wide by default, or scoped to `--page` and its subpages)                                                                                                                                                                                                    |
| `glossary edit <term> [--page <page>] [--definition <text>] [--aliases <list>]` | Updates the definition and optional aliases of a glossary term (use `--page` or `<slug>` when overloaded)                                                                                                                                                                                          |
| `glossary delete <term> [--page <page>]`                                        | Deletes a term from the glossary (use `--page` or `<slug>` when overloaded)                                                                                                                                                                                                                        |
| `export [--out <file>]`                                                         | Writes one HTML file that a reader can open without the server. The default file is `export.html` in the scratch pad.                                                                                                                                                                              |

### A page in a command

You can pass a page to a command with or without its number. `1.1-retry-limit.md` and `retry-limit` are the same page for every command. `retry-limit.md` is the same page too. But the tool's own output always shows the path of the file, like `pages/1.1-retry-limit.md:3` for line 3 of that page.

### The type of an item

The types for `--type` are `comment`, `decision`, `grammar` or `improvement`. You can pass several of them with a comma between them. Without `--type`, `inbox` prints the full text of a comment or a decision. `wait` prints it in the same way. A grammar note or an improvement note gets one line, because a subagent reads those notes.

`--all` prints an item again for as long as the item waits for you. A thread waits for you until you reply to it or close it with `done`, whereas a decision waits for you until you close it with `done`. A decision with changes requested waits for you until you run `reopen`.

### The options of `wait`

`wait` takes 4 more options:

- `--until <id>` is the id of the subtask or the decision that Nick has, such as `t-5` or `d-3`. It is required. The id isn't looked up in the pad, so a wait for an item that isn't there still waits.
- `--quiet <seconds>` changes how long Nick has to be quiet, which is 2 minutes by default.
- `--timeout <seconds>` ends the wait after that many seconds, even if there aren't any new items.
- `--follow` keeps `wait` running when the new items have been printed. The next batch is printed in the same way after Nick was quiet again. `wait --follow` only ends when somebody stops it. A stopped `wait --follow` doesn't print anything and exits with 0. Start it with the `Monitor` tool, which adds each batch to the conversation as a notification. `--follow` doesn't work with `--timeout`.

Put `--pad` before the text of `new`, `goal`, `task add`, `subtask add`, `decide`, `improve`, `improvement edit`, `reply` or `done`, because an option after the text is read as part of the text:

```text
$ scratch-pad reply --pad 2026-11-21-invoice-export c-1 "Every shop can pick a time."
c-1 now waits for Nick
link: http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#c-1
Check that `wait` is still running before you end your turn.
```

## The environment variables

| Variable                  | What it changes                                                                                             |
| ------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `SCRATCH_PADS_HOME`       | The folder that contains every scratch pad. The default folder is `~/scratchpads`.                          |
| `SCRATCH_PAD`             | The scratch pad that a command works on when `--pad` isn't given                                            |
| `SCRATCH_PAD_PROSE_CHECK` | A script that `check` runs on each page's text. It prints each place where that text breaks a writing rule. |

## What the commands print

### The links

When a command's output includes something that Nick can open in the browser, the command will also print the address of that thing. The address of a decision or a thread ends with its id after a `#`, like `http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#d-1`. This table lists where each command prints the links:

| Command                                                                                             | Where the link is                                                                                              |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `status`                                                                                            | The scratch pad's address on the second line and a `link:` line to the progress tracker under the current task |
| Any of `inbox`, `wait` or `show`                                                                    | A `link:` line under the first line of an item                                                                 |
| Any of `reply`, `done` or `reopen`                                                                  | A `link:` line to the thread, the decision or the questionnaire                                                |
| `page`                                                                                              | A `link:` line to the decision or the questionnaire on the new typed page                                      |
| `pages`                                                                                             | The address of each page at the end of its line                                                                |
| `outline`                                                                                           | The address of each heading at the end of its line                                                             |
| `new`                                                                                               | A `link:` line to the scratch pad                                                                              |
| `goal`, `tasks` and the commands that add, start, finish or move a task or a subtask                | A `link:` line to the progress tracker                                                                         |
| `task describe`, `task assign`, `task show`, `subtask describe`, `subtask assign` or `subtask show` | A `link:` line to the task or the subtask on the progress tracker, like `progress-tracker#t-4`                 |
| `decide`                                                                                            | A `link:` line to the log of decisions                                                                         |
| `improve` and `improvement edit`                                                                    | A `link:` line to the improvement on the Improvements tab                                                      |
| `improvement delete`                                                                                | A `link:` line to the Improvements tab                                                                         |
| `glossary` and `glossary delete`                                                                    | A `link:` line to the Glossary tab (or one per term for `glossary`)                                            |
| `glossary add` and `glossary edit`                                                                  | A `link:` line to the term on the Glossary tab, like `glossary#tax-number`                                     |

An address only works while the server is running. If the server isn't running, the command will print this line instead of the links:

```text
there aren't any links because the server isn't running (scratch-pad start --pad 2026-11-21-invoice-export)
```

### The output of each command

#### The output of `status`

If the server is running, `status` prints the scratch pad's address in the browser on its second line:

```text
$ scratch-pad status --pad 2026-11-21-invoice-export
2026-11-21-invoice-export · /Users/nick/scratchpads/2026-11-21-invoice-export
in the browser: http://127.0.0.1:4747/2026-11-21-invoice-export/
[t-1] task 1 of 2: Design the export job
link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker
waiting for the agent: 1 comment, 1 decision, 1 grammar note
waiting for Nick: nothing
```

#### The output of `show`

`show` prints every message in a thread with the time it was written:

```text
$ scratch-pad show --pad 2026-11-21-invoice-export c-1
[c-1] comment · pages/1-how-the-job-runs.md:3 · section "How the job runs" · waits for the agent
  link: http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#c-1
  selected: "every night"
  block:
    3 | The export job writes the paid invoices of each shop to a CSV file every night.
  Nick (2026-11-21 09:12): Can a shop pick another time?
Check that `wait` is still running before you end your turn.
```

#### An item that's detached

If the text that an item is attached to is deleted from the page, the item will be detached. For a detached item, the tool prints the line that the text was on rather than its block:

```text
[c-2] comment · pages/1-how-the-job-runs.md · detached from line 3
  link: http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#c-2
  selected: "every night"
  Nick: Can a shop pick another time?
  block: (the selected text isn't in pages/1-how-the-job-runs.md any more)
```

#### The output of `pages` and `outline`

`pages` and `outline` help you to read one section rather than a whole page. In the output of `pages`, the first column is the number of each page. Here is what both commands print:

```text
$ scratch-pad pages --pad 2026-11-21-invoice-export
       pages/index.md                       Invoice export        no open threads  http://127.0.0.1:4747/2026-11-21-invoice-export/
1      pages/1-how-the-job-runs.md          How the job runs      1 open thread    http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md
1.1    pages/1.1-retry-limit.md             Retry limit           no open threads  http://127.0.0.1:4747/2026-11-21-invoice-export/retry-limit.md
1.1.1  pages/1.1.1-wait-between-retries.md  Wait between retries  no open threads  http://127.0.0.1:4747/2026-11-21-invoice-export/wait-between-retries.md

$ scratch-pad outline --pad 2026-11-21-invoice-export how-the-job-runs.md
1  # How the job runs  http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#how-the-job-runs
5  ## Will the export job retry 8 times?  http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#will-the-export-job-retry-8-times
```

#### The output of `check`

`check` prints one line for each problem:

```text
$ scratch-pad check --pad 2026-11-21-invoice-export
pages/2.1-queue.md  the page is a sub page of page 2, which doesn't exist. Add a page 2-<name>.md or change the number of this page
pages/3-bad.md:3  the link points to pages/nowhere.md, which doesn't exist
pages/3-bad.md:5  decision d-1 doesn't have the alternative: line
pages/3-bad.md:5  decision d-1 is used twice (first on pages/1-how-the-job-runs.md:9)
pages/3-bad.md:7  the link includes the number 1.1 of the page. Write the link as retry-limit.md so that it still works after the page is renumbered
pages/3-bad.md:11  decision d-4 doesn't have a context (write one on the context: line)
6 problems in 4 pages
```

## The folder of a scratch pad

Every scratch pad is a folder in `~/scratchpads`. The folder takes the form `<yyyy-mm-dd>-<topic>`:

```text
~/scratchpads/2026-11-21-invoice-export/
  pages/index.md               # the first page
  pages/1-how-the-job-runs.md  # one Markdown file for each page
  pages/1.1-retry-limit.md     # a sub page of page 1
  custom/export-steps.html     # an optional file for a long :::html block
  images/failure-screen.png    # an optional image that a page shows
  pad.db                       # the threads, the tasks, the log of decisions, the improvements and the glossary
  export.html                  # written by the export command
```

You write the files in the `pages` folder. You also write the files in the `custom` and `images` folders. The tool writes `pad.db`, so never edit it yourself.

## The numbers of the pages

The tool reads the order of the pages and the parent of each sub page from the numbers at the start of each filename. [Number the pages](SKILL.md#number-the-pages) in SKILL.md describes how you number the pages.

Every list of pages follows the numbers. The tool compares 2 numbers part by part, which means that page 1.10 comes after page 1.2 and page 2 comes after page 1.9. The index page is always first. A page without a number comes after the numbered pages, in alphabetical order of the files.

### The id of a page

The id of a page is its filename without the number. The address of the page in the browser is built from that id. The threads and the decisions on the page are stored under that id too. That's why a new number doesn't change the address or the threads of a page.

A page without a number has its whole filename as its id. The tool reads the digits before the first dash as a number, so a file called `2026-plan.md` is page 2026 with the id `pages/plan.md`. A thread or a decision may sit in `pad.db` under the full filename of a page. The tool will move that thread or decision to the id of the page.

`check` prints a problem for each of these:

- a page other than `index.md` that doesn't have a number
- 2 files that share a filename after their numbers
- a number with a leading zero, like `01-how-the-job-runs.md`
- 2 files that have the same number
- a sub page whose parent number doesn't exist, like `2.1-queue.md` without any `2-….md`
- a link between pages that includes the number, like `[the retry limit](1.1-retry-limit.md)`

## The ids of the tasks

Each task and each subtask has an id like `t-4`. The number of a task changes when a task is moved. Its id never changes. The tool never gives that id to another task. The commands print the id in brackets, like `[t-4]`:

```text
$ scratch-pad tasks --pad 2026-11-21-invoice-export
1    [t-1]  done         Design the export job
2    [t-4]  in progress  Build the export job
2.1  [t-5]  done         Retry a failed export
2.2  [t-6]  in progress  Log each retry
3    [t-2]  to do        Ship the export job
link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker
```

The state of a task with subtasks is worked out from the states of its subtasks. The task is done when every subtask is done. It's to do when every subtask is to do. Otherwise the task is in progress.

Refer to a task by its id on a page or in the description of a task or a subtask:

| Reference    | What is shown                                                                                                                                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<task:t-4>` | The current number and title of the task or the subtask, like "2.1 Retry a failed export", as a link to the task on the progress tracker                                                                                                                             |
| `<task:t-9>` | If t-9 isn't on the progress tracker, the text `task:t-9` is shown without a link. If the reference is on a page or in a description, `check` reports it as a problem. The problem starts with where the reference is, like `the description of subtask 2.1 [t-5]:2` |

## The tasks that are assigned to Nick

Assign a task or a subtask to Nick only for work that blocks you and that only Nick can do (credentials you don't have, an approval, a command that has to run on Nick's machine, or a review of finished work). Never assign work you could do yourself. When Nick has to give input on a task or a subtask, write the details on a page and link to it from `--do` (or create a subtask assigned to Nick linking to that page, plus a follow-up subtask for yourself). This section describes what the commands print.

### The assign commands

Put the text of `--do` and `--why` in quotes, because an option only takes the next word as its text. If a word is left over, the command prints an error. Nothing gets assigned. This is an example:

```text
$ scratch-pad task assign --pad 2026-11-21-invoice-export 3 --do "Run the export job on staging for one shop and open the file that it writes." --why "The agent can't log in to staging."
[t-2] task 3 is assigned to Nick: Ship the export job
link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker#t-2
```

`tasks` adds "· assigned to Nick" to the row of each task and each subtask that's assigned to Nick. `task show` and `subtask show` print what Nick has to do and why:

```text
$ scratch-pad task show --pad 2026-11-21-invoice-export 3
[t-2] task 3 is to do: Ship the export job
link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker#t-2
assigned to Nick:
  do:  Run the export job on staging for one shop and open the file that it writes.
  why: The agent can't log in to staging.
there isn't any description yet (write one with task describe)
```

The "waiting for Nick" line of `status` counts each task and each subtask that's assigned to Nick and isn't done yet.

### An assigned task with subtasks

A task with subtasks can't be assigned, because its state is worked out from the states of its subtasks. `task assign` lists the subtasks of the task instead.

You can still add a subtask to a task that's assigned to Nick. The task stays assigned so that it doesn't disappear from Nick's Inbox. `subtask add` then expects you to say which subtasks Nick has to do. It also prints the `--do` and `--why` of the task so that you can reuse them when you assign those subtasks:

```text
$ scratch-pad subtask add --pad 2026-11-21-invoice-export 3 Open the file of one shop
[t-7] subtask 3.1 added: Open the file of one shop
link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker
Task 3 is assigned to Nick and now has subtasks.
Which subtasks does Nick have to do?
Run "subtask assign <number> --do ... --why ..." for each one.
The current assignment of task 3, which you can reuse:
  do:  Run the export job on staging for one shop and open the file that it writes.
  why: The agent can't log in to staging.
```

`status` and `check` report the task as a problem until you assign one of its subtasks. `status` prints the problem on a `problem:` line under the link to the progress tracker:

```text
$ scratch-pad status --pad 2026-11-21-invoice-export
2026-11-21-invoice-export · /Users/nick/scratchpads/2026-11-21-invoice-export
in the browser: http://127.0.0.1:4747/2026-11-21-invoice-export/
[t-6] subtask 2.2: Log each retry · task 2 of 4: Build the export job
link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker
problem: task 3 [t-2] is assigned to Nick but has subtasks. Run subtask assign for each subtask that Nick has to do
waiting for the agent: nothing
waiting for Nick: 1 task

$ scratch-pad check --pad 2026-11-21-invoice-export
the progress tracker  task 3 [t-2] is assigned to Nick but has subtasks. Run subtask assign for each subtask that Nick has to do
1 problem in 4 pages

$ scratch-pad subtask assign --pad 2026-11-21-invoice-export 3.1 --do "Open the file that the export job writes on staging." --why "The agent can't log in to staging."
[t-7] subtask 3.1 is assigned to Nick: Open the file of one shop
[t-2] task 3 isn't assigned to Nick any more, because subtask 3.1 is assigned to him now: Ship the export job
link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker#t-7
```

If the current task or the task of the current subtask is assigned to Nick, `status` will add a part like "· subtask 3.1 is assigned to Nick" to the end of the line of the current task. Once subtask 3.1 has started, the line will look like this:

```text
[t-7] subtask 3.1: Open the file of one shop · task 3 of 4: Ship the export job · subtask 3.1 is assigned to Nick
```

### A task that Nick has done

Nick marks a task or a subtask as done in the browser. The server finishes the task in the same way as `task done` or `subtask done`. Then `inbox` and `wait` print the task once, among the decisions. If the server has started the next task, the last line will describe that task in the same way as the last line of `subtask done`:

```text
[t-7] subtask 3.1 is done: Open the file of one shop
  link: http://127.0.0.1:4747/2026-11-21-invoice-export/progress-tracker#t-7
  Nick marked it as done in the browser.
  [t-8] subtask 3.2 has started: Check the totals in the file
```

Until `inbox` or `wait` has printed the task, `status` counts the task on its "waiting for the agent" line, like `waiting for the agent: 1 task`.

## The sections of a page

Every heading of level 2, 3 or 4 collapses the blocks below it, up to the next heading of the same level or a higher one. Nick presses the control at the right end of the heading. The blocks below it then stay off the page until he presses the control again. A section starts expanded, because Nick has to see the page as you wrote it.

Write `{collapsed}` at the end of a heading to make that section start collapsed. The marker never shows on the page, in the outline or in a link to the section:

<!-- prettier-ignore -->
```markdown
## The columns of the file {collapsed}

The file has one column for the invoice number and one for the total.
```

### The headings that never collapse

A heading of level 1 is the title of the page. A heading of level 5 or 6 isn't part of the outline. Neither of them collapses anything. `check` prints a problem when the marker is on one of them.

### The decisions in the mini map

The mini map at the right of the page puts a dot on each heading with a decision. Its button goes to the next decision that waits for Nick. A section with a decision can be collapsed, because Nick gets to the decision from the mini map too.

## The marked blocks

A marked block starts with a line like `:::decision d-1` and ends with a `:::` line.

### The decision block

A decision block needs an id like `d-1`. It also needs the entries `proposal:` and `alternative:`. The `pick:` entry is needed too. Each of those entries can run over several lines of the file. It can contain inline Markdown as well.

A `context:` entry before them is optional. The context can run over several lines too. It can contain a paragraph and a numbered list of links to the sections that Nick should read before he decides.

<!-- prettier-ignore -->
```markdown
:::decision d-2
context: A shop only downloads the invoices of its own customers. Read these in order:
  1. [The export file](export-file.md) lists the columns of the file.
proposal: Write one CSV file per shop.
alternative: Write one CSV file for every shop together.
pick: proposal, because a shop only downloads its own file.
:::
```

#### The heading above the block

The heading directly above the block is the title of the decision. It must be posed as the actual question the decision needs to answer (ending with `?`) so that a reader can read the decision block and understand it straight away. Avoid vague labels or subheadings such as `"The decision"`, `"Options"`, or `"After: solution B"`; write the question itself, such as `"Will the export job run once per shop?"`. `check` reports any heading above a decision block that doesn't end with `?`, and if there isn't a heading above the block, Nick won't be able to choose an option.

If the `context:` line of an open decision is missing or empty, `check` will print a problem. It won't print a problem for a decision once Nick has decided.

### The decision page

A decision page is a sub page for one decision. The agent writes the content of the page in the file. Use an inline decision block for a small decision. Use a decision page for a decision that needs more than 3 paragraphs for Nick to understand the problem and the solution. The page puts the problem and the options in one place so that Nick doesn't have to scroll through the parent page to find them.

#### The page command

`page <parent> <file-name>` creates a blank sub page. The command takes the parent page and the filename of the new page. It doesn't take any content. That's why the command doesn't have a flag for any part of the content. The file is empty and the agent writes the content in it.

`page <parent> <file-name> --type=decision` writes the template of a decision page instead. The command accepts `--type=decision` and `--type decision`. An unknown type fails with a message that lists the types. Only `decision` is a type for now.

##### The number of the new page

The new page is a sub page of the parent page. The number follows the rules of the numbers of the pages. The new page has the next free number below the number of the parent page. The index page is the parent of the pages at the top level. A parent page without a number can't have sub pages.

##### The filename of the new page

The filename can be written with or without `.md`. Another page can't have the same filename after its number. The command prints `pages/2.1-wait.md already has the name wait.md. Give the page another name.` for such a filename.

This is the output of the command with the type `decision`. Without a type, the first line is `created <path> (a sub page of <parent file>)` and the second line is `Write the content of the page.`:

```text
$ scratch-pad page --pad 2026-11-21-invoice-export retry-limit night-retries.md --type=decision
created /Users/nick/scratchpads/2026-11-21-invoice-export/pages/2.2-night-retries.md (decision d-6, a draft sub page of pages/2-retry-limit.md)
Write the content of the page. Run ready d-6 to make the page ready for Nick.
link: http://127.0.0.1:4747/2026-11-21-invoice-export/night-retries.md#d-6
Check that `wait` is still running before you end your turn.
```

The decision has the next free id. The inline blocks and the decision pages use the same list of ids. The log of decisions uses the same list too.

#### The template

The first 2 lines of the file are the marker, which is the block `:::decision-page d-6`. The server recognises a decision page by the marker. The template under the marker has these parts:

- A `#` title posed as the question the decision needs to answer (ending with `?`), with a description under it
- A `## Context` section for the problem or the goal, explained with examples
- A `## Options` section with a line of instructions and one `### Option 1: name` section
- A `## Agent recommendation` section for the option that the agent recommends and the reason

The agent replaces each placeholder with real content and deletes the line of instructions. The template has one option so that the number of options isn't fixed. The agent writes a `### Option N: name` section for each option and numbers the options from 1.

##### The options of the template

A decision needs at least 2 options. It doesn't have an upper limit. The text of an option can show the current text and the proposed text of code or of a skill file. ##### What "before" and "after" mean

In a decision page, "before" means the current text. "after" means the proposed text. They don't mean the current state and the proposed solution of the whole decision.

#### The checks

The server checks the page against the template each time the file changes. These are the problems:

| Problem                                                                     | Message of `check`                                                                                                               |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| A placeholder of the template is still on the page                          | the page still has the placeholder `<title>` from the template. Replace the placeholder with real content                        |
| The `#` title isn't phrased as a question                                   | `"After: solution B" isn't phrased as a question. Write the title as the question the decision needs to answer, ending with "?"` |
| The page has fewer than 2 options                                           | the page has fewer than 2 options. A decision needs at least 2 options                                                           |
| A section is missing                                                        | `the "Context" section is missing. The sections are Context, Options and Agent recommendation`                                   |
| A section is renamed                                                        | `the section "Recommendation" isn't one of the sections. The sections are Context, Options and Agent recommendation`             |
| A section is written twice                                                  | the "Context" section is written twice                                                                                           |
| The sections are out of order                                               | the sections are out of order                                                                                                    |
| The description or a section doesn't have any text                          | the "Context" section doesn't have any text                                                                                      |
| An option doesn't have any text                                             | `"Option 1: name" doesn't have any text. Describe the option`                                                                    |
| An option heading doesn't follow `### Option N: name`                       | the heading isn't an option heading, or the number of the option is incorrect                                                    |
| The parent page doesn't link to the decision page (only `check` reports it) | the decision page isn't linked from its parent page pages/index.md. Add a link to idea.md on the parent page                     |

These are the placeholders:

- `<title>`
- `<description>`
- `<name>`
- `<prose>`
- `<the problem or goal, explained with examples>`
- `<which option and why>`

The line of instructions under the Options heading is a placeholder too. The server checks these exact texts in plain text and in code. Other text in angle brackets, like `List<Invoice>` or `<https://example.com>`, isn't a problem.

A draft page that's broken isn't listed as waiting for Nick. `check` and `ready` print the problems of a draft. A page that was ready and breaks later stays in the Inbox. The section "A broken page that was ready" describes what the server and the commands do for such a page.

#### The draft and the command ready

##### A draft page

A new decision page is a draft. Nick can open a draft page. It shows the status Draft and the text that the agent has written. It doesn't show a table of contents. It doesn't show a Decision section or a button either.

##### The decision of a draft page

The decision isn't in the Inbox or on the Decisions page. `inbox` and `wait` don't list the decision. The browser doesn't notify Nick because the decision isn't new in the Inbox.

##### The command `ready`

`ready <id>` is the only way from Draft to Open. It runs the checks of the template that `check` runs, but not the check of the link from the parent page, which only `check` reports. A failed check makes the command fail. The command lists every problem with the place of the problem: a file and a line, followed by the heading that the line is under. The page stays a draft:

```text
$ scratch-pad ready --pad 2026-11-21-invoice-export d-6
Decision d-6 isn't ready. Fix these problems and run ready d-6 again:
  pages/2.2-night-retries.md:4 under "<title>": the page still has the placeholder <title> from the template. Replace the placeholder with real content
```

A page that passes every check becomes Open:

```text
$ scratch-pad ready --pad 2026-11-21-invoice-export d-6
d-6 is ready. Nick can decide the decision page.
link: http://127.0.0.1:4747/2026-11-21-invoice-export/night-retries.md#d-6
Check that `wait` is still running before you end your turn.
```

The server records a `decision-ready` event. The decision appears in the Inbox. The browser notifies Nick once. `ready` fails for a decision that's already ready. It fails for an id that isn't the id of a decision page too.

Each state of a decision has its own command or button:

| Change                                  | Who and how                                   |
| --------------------------------------- | --------------------------------------------- |
| Draft to Open                           | The agent runs `ready <id>`                   |
| Open to Changes requested               | Nick presses "Request changes" with a reason  |
| Changes requested to Open               | The agent runs `reopen <id> <outcome>`        |
| Open to Decided                         | Nick chooses an option or writes his own text |
| Closing the work after Nick has decided | The agent runs `done <id> <outcome>`          |

#### A broken page that was ready

The agent can edit a page after the page was ready. An edit can break the template. Nick still sees the page in these cases:

- An Open decision stays in the Inbox and on the Decisions page.
- A decision with changes requested stays where it was. It waits for the agent as for any page.
- A Decided page still shows the status and the choice of Nick.
- The page shows the problems under the marker and a button for each option that's still on the page.

The agent sees the problems in `check`, in `inbox` and in `wait`. The text of the first line matches the state of the decision:

| State of the decision | First line of the problems                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open                  | pages/2.2-night-retries.md is a broken decision page. Nick can still decide d-6, but the page doesn't match the template. Fix these problems:                              |
| Changes requested     | pages/2.2-night-retries.md is a broken decision page. Nick asked for changes to d-6 and the page doesn't match the template. Fix these problems together with the changes: |
| Decided               | pages/2.2-night-retries.md is a broken decision page. Nick has decided d-6 and his decision is kept, but the page doesn't match the template. Fix these problems:          |

`wait` ends and prints the problems when a ready page breaks or when the problems of a broken page change. It doesn't print anything when the agent fixes the page. `reopen d-6` works when the page is broken and prints the problems after its own result. The agent doesn't run `ready` again after fixing the template.

##### The notifications of the browser

The browser doesn't notify Nick a second time, because the decision stays in the Inbox. The browser notifies Nick again only when `reopen` makes the decision wait for Nick again.

#### What the server adds

The agent never writes the status, the table of contents or the Decision section. The server adds them to a finished page:

- The status under the title, which shows the state of the decision: Draft, Open, Changes requested or Decided
- A table of contents that links to the sections and to the options
- A Decision section at the end

The Decision section has a button for each option and a field for Nick's own text. It has the "Request changes" button with a required reason too. Nick chooses an option or writes his own text. The server stores the choice as `option-N`, where N is the number of the option. The log of decisions records the label of the option.

#### The decision on the page

The decision has the id of the marker. Any of the Inbox, the Decisions page, `show`, `done` or `reopen` works with the id in the same way as for an inline decision, including the rounds of changes requested. The row of the decision in the Inbox links to the decision page. The row on the Decisions page links to the decision page too. The agent links to the decision page from the parent page like to any other page.

The export shows a decision page like any other page. The export is read only. That's why the page doesn't have any button.

### A decision with changes requested

Nick can press "Request changes" instead of choosing an option. The button needs a reason from Nick. It means that Nick requires the content around the decision or its wording changed. The decision leaves his Inbox because he doesn't have anything to decide. The decision waits for the agent until the agent runs `reopen`.

This is an example of how the agent deals with a decision that has changes requested:

```text
$ scratch-pad inbox --pad 2026-11-21-invoice-export
1 new item in 2026-11-21-invoice-export

[d-2] decision · pages/1-how-the-job-runs.md:20 · "Will the job tell the team after the last retry?" · changes requested
  link: http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#d-2
  Nick requested changes: The options don't say who the team is.
  Change the page, then run: reopen d-2 "<what you changed>"

$ scratch-pad reopen --pad 2026-11-21-invoice-export d-2 "Added who the team is to both options."
d-2 is open again
link: http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#d-2
Check that `wait` is still running before you end your turn.
```

#### What `reopen` and `done` accept

`reopen` only works for a decision with changes requested. The command fails for any other decision. `done` fails for a decision with changes requested too because `done` closes a decision that Nick has answered. He answers by choosing an option or by writing his own reply, so the decision returns to Nick's Inbox. Nick can choose an option or request changes again.

#### The rounds of changes

Every request of Nick is a round. Every round stays as history. The card of the decision lists the rounds oldest first. Each round has the reason of Nick and the line of the agent.

#### What the commands print for a round

`show` lists the rounds in the same way. `inbox` and `wait` only print the newest request once. `reopen` only closes the open round. This is an example of what `show` prints for a decision with 2 rounds:

```text
$ scratch-pad show --pad 2026-11-21-invoice-export d-2
[d-2] decision · pages/1-how-the-job-runs.md:20 · "Will the job tell the team after the last retry?" · changes requested
  link: http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md#d-2
  1. Nick requested changes: The options don't say who the team is.
     outcome: Added who the team is to both options.
  2. Nick requested changes: Say which person on the team reads the log.
Check that `wait` is still running before you end your turn.
```

#### The Decisions page

The Decisions page lists one state at a time. It has a button for each of these states:

- Open
- Changes requested
- Decided

The page opens on Open and doesn't have an "All" button. Decided is the log of decisions.

### The questionnaire page

A questionnaire page is a sub page with a structured form of numbered questions for collecting multiple inputs from Nick in one place.

#### Creating a questionnaire page

`page <parent> <file-name> --type=questionnaire` creates a draft questionnaire page with the marker `:::questionnaire-page q-N` and prints its path and link:

```text
$ scratch-pad page --pad 2026-11-21-invoice-export how-the-job-runs.md export-requirements.md --type=questionnaire
created /Users/nick/scratchpads/2026-11-21-invoice-export/pages/1.1-export-requirements.md (questionnaire q-1, a draft sub page of pages/1-how-the-job-runs.md)
Write the content of the page. Run ready q-1 to make the page ready for Nick.
link: http://127.0.0.1:4747/2026-11-21-invoice-export/how-the-job-runs.md
```

(The printed `#q-1` link opens the questionnaire page directly at `export-requirements.md#q-1`.) Keep the marker id `q-N` unchanged when you edit the page. Link to the questionnaire page from its parent page just like any other sub page.

#### Template syntax

Under the `:::questionnaire-page q-N` / `:::` block, write a `#` title, an introductory description under it, delete the template instruction line, and add numbered `## N. <question>` sections in order from 1:

- Append `{required}` at the end of a question heading when Nick must answer it before submitting (for example, `## 1. Preferred format {required}`).
- Write `type: radio`, `type: checkbox`, `type: text` or `type: textarea` under the heading.
- Add optional `hint: <text>` or `placeholder: <text>` lines where helpful.
- For `radio` and `checkbox`, list options as `- <label>` lines (at least 2 choices total). A `radio` question can also include `- other` or `- other: <label>` for a custom text box.

```markdown
:::questionnaire-page q-1
:::

# Export requirements

Confirm these constraints before designing the nightly export job.

## 1. Preferred export format {required}

type: radio
hint: Choose the primary nightly file format.

- CSV (one row per line item)
- Parquet (columnar archive)
- other: Specify another format

## 2. Included invoice statuses {required}

type: checkbox

- Paid
- Voided
- Refunded

## 3. Nightly schedule window (UTC) {required}

type: text
placeholder: e.g. 02:00 UTC

## 4. Rollback notes

type: textarea
placeholder: Optional context or constraints
```

#### Draft, Ready, Outbox and Answered states

A new questionnaire page starts as a **Draft**. While in draft, Nick sees only the page title and a Draft notice (no intro, no questions, and no form controls). It does not appear in Nick's Inbox, page summaries, or search results.

Run `ready q-N` once you have finished writing the page and linked it from its parent page. `ready` runs the same template checks as `check` (excluding the parent-link check that `check` reports) and opens the questionnaire in Nick's Inbox:

- **Open**: Nick answers the form (`Submit answers` stays disabled and greyed out until every `{required}` question has an answer, or `Add to outbox` when Draft mode is enabled).
- **Answered**: Once submitted, the page becomes a read-only summary, and the questionnaire waits for the agent in `inbox` / `wait --until q-N` / `show q-N`. Close it after applying Nick's answers with `done q-N "<outcome>"` (`reply` and `reopen` do not apply to questionnaires).
- **Broken ready page**: Editing a ready questionnaire so that it breaks the template leaves it visible in Nick's Inbox or Answered view while reporting problems in `check`, `inbox` and `wait`.

### The html block

An `:::html` block can contain any HTML. It can have its own styles and scripts too. The page shows the block in a sandboxed frame so that the block can't read the page or send anything on Nick's behalf. If the block links to another site, the link will open in a new tab.

Use these tokens rather than raw values so that the block looks like the rest of the page:

| Group    | Tokens                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Text     | `--text`, `--text-2`, `--text-label`                                                                                                                                                                                                                                                                                                                                                                     |
| Surfaces | `--surface-reading`, `--surface-raised`, `--surface-soft`, `--surface-muted`, `--tint`                                                                                                                                                                                                                                                                                                                   |
| Accents  | `--accent`, `--accent-strong`, `--accent-pale`, `--warning-bg`, `--warning-ink`                                                                                                                                                                                                                                                                                                                          |
| States   | `--state-done`, `--state-doing`, `--state-todo`                                                                                                                                                                                                                                                                                                                                                          |
| Lines    | `--line`, `--line-soft`, `--line-strong`                                                                                                                                                                                                                                                                                                                                                                 |
| Fonts    | `--font-body`, `--font-ui`, `--font-mono`, `--fs-ui`, `--fs-sm`, `--fs-md`, `--lh-ui`                                                                                                                                                                                                                                                                                                                    |
| Spacing  | `--space-xs` to `--space-9xl`                                                                                                                                                                                                                                                                                                                                                                            |
| Corners  | `--r-xs`, `--r-sm`, `--r-md`, `--r-lg`, `--r-pill`                                                                                                                                                                                                                                                                                                                                                       |
| Diagrams | `--diagram-canvas-bg`, `--diagram-canvas-grid`, `--diagram-canvas-grid-major`, `--diagram-header-bg`, `--diagram-wire`, `--diagram-boundary-bg`, `--diagram-boundary-line`, `--diagram-system-*`, `--diagram-container-*`, `--diagram-store-*`, `--diagram-actor-*`, `--diagram-external-*`, `--diagram-command-*`, `--diagram-query-*`, `--diagram-event-*`, `--diagram-context-*`, `--diagram-error-*` |

The frame sets the text's font and colour from the same tokens.

### The agent-note block

An `:::agent-note` block contains a point that Nick needs to be aware of before he trusts the rest of the page. The block can contain any Markdown, including several paragraphs. The page shows the block under an "Agent note" label so that Nick can tell the agent's note apart from the page's own messages.

```markdown
:::agent-note
I haven't read the full code. I've only looked at the commit history.
:::
```

## Screenshots

### Add a screenshot

Copy the screenshot into the `images` folder of the scratch pad with `image add`, which prints the Markdown line to embed it:

```text
$ scratch-pad image add --pad 2026-11-21-invoice-export ./shots/failure-screen.png --alt "The screen that Nick sees when a shop fails"
added images/failure-screen.png
Show it on a page as: ![The screen that Nick sees when a shop fails](images/failure-screen.png)
```

A page shows PNG, JPEG, WebP, GIF or AVIF files at full width. Never write base64 image data into a Markdown page.

### Extract inline screenshots

If a page already contains base64 images, run `image extract` to move them to `images/` while keeping line numbers stable for existing comments:

```text
$ scratch-pad image extract --pad 2026-11-21-invoice-export
moved 2 images from 1 page to images/
images/retry-limit-1.png  182044 bytes from pages/1.1-retry-limit.md
```

### A screenshot that Nick adds to a comment

Nick can add an image to a comment or to a reply, by choosing a file, by dropping a file on the box or by pasting a screenshot. The server saves the image in the `images` folder of the scratch pad, like `images/comment-4f2a9c1b.png`, and the message of Nick ends with a line that shows it:

```text
Nick: The shop of this screen has invoices, so this is a failure.

    ![the failure screen](images/comment-4f2a9c1b.png)
```

When a message has such a line, read the file with your own tools before you reply, because the screenshot is often the point of the comment. The file is in the `images` folder of the scratch pad, like `~/scratchpads/<pad>/images/comment-4f2a9c1b.png`. You can show the same file on a page with the same reference, and an image in a reply of yours is shown to Nick below your text.

## Diagrams

Use one of the templates in `examples/` instead of writing diagram coordinates from scratch. Copy the template into the `custom/` folder of the scratch pad, edit its data object, and include it on a page with `:::html file=custom/<name>.html`.

| Template                                                          | When to use it                                                          | Key data fields                                                                                |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [c4-context-diagram.html](examples/c4-context-diagram.html)       | Actors, the system in the middle, and external systems around it        | `system`, `nodes` (`person`, `external`, `system`), `relations`                                |
| [c4-container-diagram.html](examples/c4-container-diagram.html)   | Web apps, APIs, workers, databases, and queues inside a system boundary | `boundary`, `nodes` (`at: [col, row]`, `outside`, `badge`), `relations`                        |
| [message-flow-diagram.html](examples/message-flow-diagram.html)   | Commands, queries, and events across bounded contexts with step notes   | `participants` (`context`, `actor`, `external`), `steps` (`command`, `query`, `event`, `note`) |
| [process-flow-diagram.html](examples/process-flow-diagram.html)   | Multi-actor processes, swimlanes, decision branches, and retry loops    | `lanes` (optional), `nodes` (`start`, `step`, `decision`, `event`, `end`), `edges`             |
| [state-machine-diagram.html](examples/state-machine-diagram.html) | Entity lifecycles, states, guards, and self-loops                       | `initial` (optional), `states` (`terminal`), `transitions` (`label`, `guard`, `bend`)          |
| [sequence-diagrams.html](examples/sequence-diagrams.html)         | Synchronous call-and-reply lifelines for one focused flow               | `participants` (`[name, mark]`), `messages` (`[from, to, label, colour, dashed]`)              |

### Customising canvas diagrams

- **Canvas & full-size mode:** The C4, message flow, process, and state machine templates render on a hairline-grid pan-and-zoom canvas inside `FullSizeView`, so Nick can expand any diagram to fill the window. In `message-flow-diagram.html`, the step walkthrough sits below the canvas inline and docks alongside it automatically in full-size mode.
- **Further edits:** You can customise the copied HTML, CSS, or script in `custom/<name>.html` directly (for example to add badges, extra layout rows, or custom overlays).
- **Rules for `scratch-pad check` and sandboxed frames:** Keep all colours as `var(--...)` design tokens (raw hex, `rgb()`, or named colours in `<style>`, `style=""`, or SVG attributes fail `check`). Do not use `localStorage` (sandboxed frames have an opaque origin) or `vh` height units (size height from container width instead).

## Grammar and improvement notes

When `wait` or `inbox` prints a line like `1 grammar note waits for a subagent`, start a subagent with:

```text
Fix the grammar notes and the improvement notes that Nick wrote on the scratch pad <pad>.
Run the tool as: scratch-pad <command>
1. Run: inbox --pad <pad> --type grammar,improvement
2. Change the page file of each note in the way that Nick asks for. Only change the text that the note is about.
3. Close each note with: done --pad <pad> <id> "<one line about what you changed>"
Don't reply to any comment, don't answer any decision and don't stop the server.
Only the main agent runs `wait` so ignore the line "Check that `wait` is still running before you end your turn."
```

## Decisions and improvements

- **Log a chat decision:** `scratch-pad decide --pad <pad> "<decision text>"` adds a decision Nick made in chat to the Decisions log.
- **Log or edit an improvement:** `scratch-pad improve --pad <pad> "<title>" <<'EOF'` reads Markdown details from stdin and shows the entry on the Improvements tab. Use `improvement edit <number> "<title>" <<'EOF'` (providing full updated details) and `improvement delete <number>` to maintain existing entries.

## The glossary

Whenever you introduce a domain concept, acronym, or technical term that isn't already explained on a page, define it in the glossary with `glossary add`:

```bash
scratch-pad glossary add --pad <pad> "Tax number" --page invoice-template.md --aliases "tax numbers, VAT ID" <<'EOF'
The VAT registration identifier printed at the top right of an invoice.
EOF
```

- **Pad-wide vs page-scoped:** Pass `--page <page>` when a term is specific to one topic or bounded context, or uses an overloaded word (like `order`, `timeout`, or `state`). Subpages automatically inherit their ancestors' scoped terms, and a narrower scope overrides an ancestor or pad-wide definition for the same phrase without leaking to sibling pages. Omit `--page` only for concepts with a single unambiguous meaning across the entire scratch pad.
- **Disambiguation:** Two scopes can define the same term (their slugs are `<page-slug>--<term-slug>`). Pass `--page <page>` or the full slug to `glossary edit` or `glossary delete` when a term name exists in multiple scopes.
- **Writing good entries:** Add entries for domain terminology, internal system or module names, acronyms, and architectural patterns that a reader might not recognise immediately. Skip everyday words or concepts explained inline in the same paragraph. Keep definitions to 1–2 plain-language sentences that scan cleanly in a hover popover, linking to a page heading when deeper explanation exists, and register plurals, abbreviations, and common synonyms via `--aliases`. Check existing terms with `glossary` first and update definitions with `glossary edit` as concepts evolve.
- **Keep highlights signal-rich:** Never define short, generic English words pad-wide; either use the specific multi-word domain phrase or scope them to `--page` so ordinary prose across unrelated pages is not noisily highlighted.

Every time an in-scope term or one of its aliases appears in prose on a page (excluding headings, links, and code), the browser subtly highlights it with a small book icon at the start of the word. Hovering or focusing shows its definition and scope badge (`Pad-wide`, `This page`, or parent page title) in a popover, and clicking opens the collapsible **Terms on this page** drawer at the bottom of the page scrolled to that term (with links to the grouped Glossary view).

## The export

The export is one HTML file that a reader can open from the disk without the server. `export` writes the browser page's bundle, the design system's CSS and the scratch pad's data into that file.

### What the file shows

The file shows:

- every page in the Medium theme
- the sidebar and the table of contents beside each page
- the progress tracker
- the log of decisions and the improvements
- the glossary (including scoped in-page highlights and the `Terms on this page` drawer)
- each thread beside its block

A reader can follow every link between the pages. But inside an `:::html` block, a link to another page of the scratch pad doesn't work, whereas a link to another site still works.

### What the file leaves out

The file doesn't have any reply boxes or decision buttons, because a reader can't change anything in the file. The Inbox isn't shown either.

The export contains the bytes of each image that a page shows. That way the images work in a file that a reader opens from the disk. An image with a full URL is still loaded from that URL when the reader opens the file.
