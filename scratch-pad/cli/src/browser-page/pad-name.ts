// A scratch pad folder starts with the date it was created, like 2026-11-29-invoice-export.
const nameWithDate = /^(\d{4})-(\d{2})-(\d{2})-(.+)$/

const padTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

export interface PadNameParts {
  // The words of the topic with a capital letter, like "Invoice export"
  readonly title: string
  // The date that the folder starts with, or undefined when the folder doesn't start with one
  readonly time: string | undefined
}

function titled(words: string): string {
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}`
}

export function padNameParts(name: string): PadNameParts {
  const parts = nameWithDate.exec(name)
  if (parts === null) {
    return { title: name, time: undefined }
  }
  const [, year = '', month = '', day = '', topic = ''] = parts
  // The parts are read as a local date, because a date without a time would otherwise be in UTC.
  const created = new Date(Number(year), Number(month) - 1, Number(day))
  return { title: titled(topic.replaceAll('-', ' ')), time: padTimeFormat.format(created) }
}
