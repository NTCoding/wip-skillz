# What will the planned reminders context decide and depend on?

`reminders` is a planned bounded context that decides when a pet owner is reminded of a vaccination and on which channel. It will own the reminder rules of each clinic. It will also keep a record of each reminder, whether the reminder is sent or it fails. It won't own the vaccinations, the contact details of an owner or the channels that a clinic pays for. It will read those from `patients` and `clinics`.

This page first places the context among its neighbours. It then shows the decisions that the context makes. After that, it follows 2 reminders through the system. The first reminder is sent, while the second reminder fails. It ends with the questions that are still open.

## The neighbours of the reminders context

To send a reminder, `reminders` depends on 4 neighbours, while 3 neighbours depend on `reminders`.

```diagram board
file system-context.html
```

## The decisions that the context makes

`reminders` makes 4 business decisions. Each decision is about a single reminder.

```diagram board
file canvas.html
```

## A reminder that's sent

Before a reminder is sent, `reminders` makes 4 queries.

```diagram board
file flow-reminder-sent.html
```

## A reminder that fails

A reminder fails when the owner has no contact detail for the channel of the rule.

```diagram board
file flow-reminder-failed.html
```

## The questions that are still open

- Is a second reminder sent when no vaccination is booked a week after the first one?
- Which context owns the text of a reminder message?

### The assumptions and the metrics {collapsed}

The context relies on 2 assumptions:

- Owners read an SMS sooner than an email.
- Each clinic sets its own rules rather than using a rule for every clinic.

These metrics show whether the context does its job:

- The share of vaccinations that are given within 14 days of their due date.
- The share of reminders that fail because the owner doesn't have the contact detail that the channel needs.
