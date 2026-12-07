import AsyncStorage from '@react-native-async-storage/async-storage';

const CMD_QUEUE_KEY_PREFIX = 'hey_chat_cmd_queue_v1::';

export interface QueuedControlCommand {
  id: string;
  scopeKey: string;
  chatid: number;
  text: string;
  createdAt: number;
}

export async function loadOfflineCommands(scopeKey: string): Promise<QueuedControlCommand[]> {
  try {
    const raw = await AsyncStorage.getItem(`${CMD_QUEUE_KEY_PREFIX}${scopeKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as QueuedControlCommand[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => a.createdAt - b.createdAt) : [];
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
    const existing = await loadOfflineCommands(scopeKey);
    const entry: QueuedControlCommand = {
      id: `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      scopeKey,
      chatid,
      text,
      createdAt: Date.now(),
    };
    await AsyncStorage.setItem(
      `${CMD_QUEUE_KEY_PREFIX}${scopeKey}`,
      JSON.stringify([...existing, entry]),
    );
  } catch {
    // ignore storage quota errors
  }
}

export async function removeOfflineCommand(scopeKey: string, id: string): Promise<void> {
  try {
    const existing = await loadOfflineCommands(scopeKey);
    const filtered = existing.filter((c) => c.id !== id);
    if (filtered.length !== existing.length) {
      await AsyncStorage.setItem(`${CMD_QUEUE_KEY_PREFIX}${scopeKey}`, JSON.stringify(filtered));
    }
  } catch {
    // ignore
  }
}

export async function clearAllOfflineCommandQueues(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const toDelete = keys.filter((k) => k.startsWith(CMD_QUEUE_KEY_PREFIX));
    if (toDelete.length > 0) {
      await AsyncStorage.multiRemove(toDelete);
    }
  } catch {
    // ignore
  }
}
