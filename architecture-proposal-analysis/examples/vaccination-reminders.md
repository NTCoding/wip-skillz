# Should the vaccination reminder rules move into the planned reminders context?

The rules that decide when a pet owner gets a vaccination reminder will move from the `clinics` context into the planned `reminders` context. After the move, `reminders` will own every decision about a reminder. That includes the date on which the reminder is sent and the channel that it uses.

Today, a clinic sets its reminder rules on its settings page. The `clinics` context stores them next to the opening hours. The `patients` context reads them each time a vaccination is recorded, because it schedules the reminder itself.

This page first shows what moves and what depends on what after the move. It then explains the one rule that the move makes harder to enforce. The owner's contact details have to match the channel of the clinic's reminders.

```diagram structure
title After the move, `reminders` reads from the 2 contexts and nothing reads from it
box reminders = Reminders context
box patients = Patients context
box clinics = Clinics context
row patients reminders clinics
- reminders -> patients read `GetDueVaccinations(date)` and `GetOwnerContact(owner)`
- reminders -> clinics read `GetClinicChannels(clinic)`
```

## What moves to the reminders context

The reminder rules move, because the context that sends the reminders is the one whose rules decide them. The rest of the data stays where it is today.

| Fact | Owner today | Owner after the move |
| --- | --- | --- |
| How many days before the due date a reminder is sent, per vaccine | `clinics` | `reminders` |
| The channel of a reminder: SMS, email or post | `clinics` | `reminders` |
| The channels that a clinic pays for | `clinics` | `clinics` |
| The owner's contact details | `patients` | `patients` |

The channels that a clinic pays for stay in `clinics`. A contract with an SMS provider is a clinic decision. A reminder rule can only pick from those channels.

## The dependencies after the move

`reminders` depends on `patients` and `clinics`, while neither of them depends on `reminders`. Today the dependency goes the other way: `patients` reads the rules from `clinics` to schedule a reminder.

```diagram structure
title Today, `patients` reads the rules from `clinics`
box patients = Patients context
box clinics = Clinics context
row patients clinics
- patients -> clinics read `GetReminderRules(clinic, vaccine)`
```

After the move, `patients` no longer knows that reminders exist. It records vaccinations, while `reminders` reads the vaccinations that are due.

### How a reminder is sent {collapsed}

The daily job of `reminders` reads 3 things from 2 contexts. It needs the owner's contact details because the channel decides which detail it uses.

```diagram sequence
title The daily reminder job
participant reminders = Reminders context
participant patients = Patients context
participant clinics = Clinics context
reminders -> patients: GetDueVaccinations(1 June)
patients --> reminders: Rex, rabies, owner 41
reminders -> reminders: finds the rule for rabies
reminders -> clinics: GetClinicChannels(clinic 7)
clinics --> reminders: SMS, email
reminders -> patients: GetOwnerContact(owner 41)
patients --> reminders: mobile number, email address
note reminders: sends the SMS 14 days before the due date
```

## The rule about the owner's contact details

An owner must have the contact detail that the clinic's reminders need. Without that detail, the pet misses its vaccination because no reminder can be sent.

**The clinic sends rabies reminders by SMS**

- **Given** the rabies reminders of the clinic are sent by SMS
- **When** a receptionist registers an owner without a mobile number
- **Then** the registration is refused with "A mobile number is needed for vaccination reminders"

**The clinic sends reminders by email**

- **Given** the reminders of the clinic are sent by email
- **When** a receptionist registers an owner with a mobile number and no email address
- **Then** the registration is refused with "An email address is needed for vaccination reminders"

**The clinic doesn't send reminders**

- **Given** the clinic has no reminder rules
- **When** a receptionist registers an owner with a postal address only
- **Then** the owner is registered

The rule is stored in 2 places. `reminders` stores the channel, while `patients` stores the contact details. The question is which context enforces the rule when an owner is registered.

### Option A: `patients` reads the required fields from `reminders` when an owner is registered

`patients` refuses the registration itself, because it reads the required contact fields from `reminders`. That adds a dependency from `patients` to `reminders`, which the move was meant to remove.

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

### Option B: the reception app reads the required fields before the owner is registered

The reception app reads the required fields first and shows them as mandatory on the form. `patients` doesn't depend on `reminders`. However, an owner registered through another channel, like the online booking page, isn't checked.

```diagram structure
title Option B
box app = Reception app
box patients = Patients context
box reminders = Reminders context
row app
row patients reminders
1 app -> reminders read `GetRequiredContactFields(clinic)`
2 app -> patients write `RegisterOwner(owner, contact details)`
```

### How the 2 options compare

| | Option A | Option B |
| --- | --- | --- |
| Every way of registering an owner is checked | Yes | No, each app has to read the fields |
| `patients` depends on `reminders` | Yes, for a read | No |
| The owner sees the missing field before submitting | No | Yes |
