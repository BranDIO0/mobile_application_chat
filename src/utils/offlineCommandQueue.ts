import {
  enqueueCommandGuarded,
  getChatDb,
  migrateLegacyChatKvToDb,
} from '../storage/chatDb';
import type { QueuedCommandRecord } from '../storage/chatDbTypes';

export type QueuedControlCommand = QueuedCommandRecord;

export async function loadOfflineCommands(scopeKey: string): Promise<QueuedControlCommand[]> {
  try {
    await migrateLegacyChatKvToDb(scopeKey);
    return await getChatDb().loadCommands(scopeKey);
  } catch {
    return [];
  }
}

export async function enqueueOfflineCommand(
  scopeKey: string,
  chatid: number,
  text: string,
): Promise<void> {
  try {
    const entry: QueuedControlCommand = {
      id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scopeKey,
      chatid,
      text,
      createdAt: Date.now(),
    };
    await enqueueCommandGuarded(entry);
  } catch {
    // ignore storage quota errors
  }
}

export async function removeOfflineCommand(scopeKey: string, id: string): Promise<void> {
  try {
    await getChatDb().removeCommand(scopeKey, id);
  } catch {
    // ignore
  }
}

export async function clearAllOfflineCommandQueues(): Promise<void> {
  // Handled atomically via `getChatDb().clearAll()` in `logoutWipe.ts`.
}
