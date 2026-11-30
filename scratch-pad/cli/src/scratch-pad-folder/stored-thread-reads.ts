import { type DatabaseSync } from 'node:sqlite'
import { type Thread } from '../threads/thread'
import { type ThreadReads } from '../threads/thread-reads'
import { readSavedValues } from './saved-values'

export class StoredThreadReads {
  constructor(
    private readonly db: DatabaseSync,
    private readonly padName: string,
  ) {}

  read(): ThreadReads {
    return new Map(
      readSavedValues(
        this.db,
        this.padName,
        'thread_reads',
        'SELECT thread_id, read_messages FROM thread_reads ORDER BY thread_id',
      ).map((row): [string, number] => [row.text('thread_id'), row.wholeNumber('read_messages')]),
    )
  }

  write(thread: Thread): void {
    this.db
      .prepare(
        `INSERT INTO thread_reads (thread_id, read_messages) VALUES (?, ?)
         ON CONFLICT (thread_id) DO UPDATE SET read_messages = excluded.read_messages`,
      )
      .run(thread.id, thread.messages.length)
  }
}
