import { type DatabaseSync } from 'node:sqlite'
import { type AgentWait } from '../agent-inbox/agent-inbox'
import { readSavedValues } from './saved-values'

export class StoredAgentWait {
  constructor(
    private readonly db: DatabaseSync,
    private readonly padName: string,
  ) {}

  read(): AgentWait | undefined {
    const [wait] = readSavedValues(
      this.db,
      this.padName,
      'agent_wait',
      'SELECT item, time FROM agent_wait',
    )
    return wait === undefined ? undefined : { item: wait.text('item'), time: wait.text('time') }
  }

  write(wait: AgentWait): void {
    this.db
      .prepare(
        `INSERT INTO agent_wait (id, item, time) VALUES (1, ?, ?)
         ON CONFLICT (id) DO UPDATE SET item = excluded.item, time = excluded.time`,
      )
      .run(wait.item, wait.time)
  }

  clear(): void {
    this.db.prepare('DELETE FROM agent_wait').run()
  }
}
