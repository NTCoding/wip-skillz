# Should the vaccination reminder rules move into the planned reminders context?

The rules that decide when a pet owner gets a vaccination reminder will move from the `clinics` context into the planned `reminders` context. After the move, `reminders` will own every decision about a reminder. That includes the date on which the reminder is sent and the channel that it uses.

```diagram structure
title After the move, `reminders` reads from the 2 contexts and nothing reads from it
box reminders = Reminders context
box patients = Patients context
box clinics = Clinics context
row patients reminders clinics
- reminders -> patients read
- reminders -> clinics read
```

## What moves to the reminders context

The reminder rules move. The channels that a clinic pays for stay in `clinics`.

## The dependencies after the move

The dependency between `patients` and the reminder rules is reversed. `patients` will no longer read the rules.

## The rule about the owner's contact details

An owner must have the contact detail that the clinic's reminders need. There are 2 options for the context that enforces it when an owner is registered.
