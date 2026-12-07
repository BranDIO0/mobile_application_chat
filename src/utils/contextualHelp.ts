import type { ScreenId } from '../data/catalog';

export type HelpActionId = 'invitations' | 'archive' | 'chats' | 'catalog' | 'subgroup' | 'media' | 'settings';
export type HelpAction = { id: HelpActionId; label: string };

/** Offer routes relevant to the visible screen and omit unavailable room actions. */
export function getContextualHelp(
  screen: ScreenId,
  tabId: string | undefined,
  options: { hasArchive: boolean; canAddSubgroup: boolean; hasRoom: boolean },
): HelpAction[] {
  const actions: Record<HelpActionId, HelpAction> = {
    invitations: { id: 'invitations', label: 'Direkt zu deinen offenen Einladungen' },
    archive: { id: 'archive', label: 'Archivierte Kurse öffnen' },
    chats: { id: 'chats', label: 'Zu deinen aktuellen Chats' },
    catalog: { id: 'catalog', label: 'Kurse im Modulkatalog finden' },
    subgroup: { id: 'subgroup', label: 'Untergruppe anlegen' },
    media: { id: 'media', label: 'Dateien & Medien im Raum öffnen' },
    settings: { id: 'settings', label: 'Einstellungen öffnen' },
  };
  let ids: HelpActionId[];
  if (screen === 'archive' || (screen === 'chats' && tabId === 'archive')) {
    ids = ['chats', 'catalog', ...(screen === 'archive' ? ['media' as const] : [])];
  } else if (screen === 'chat' || screen === 'media' || screen === 'file') {
    ids = ['media', 'subgroup', 'invitations', 'chats'];
  } else if (screen === 'catalog' || screen === 'invitations') {
    ids = ['chats', 'archive', 'catalog'];
  } else if (screen === 'profile' || screen === 'settings') {
    ids = ['settings', 'chats', 'invitations'];
  } else {
    ids = ['invitations', 'archive', 'subgroup', 'catalog'];
  }
  return ids
    // Archive/custom are categories inside Chats; returning to current chats is useful.
    .filter((id) => id !== screen || (id === 'chats' && tabId !== 'ws26'))
    .filter((id) => id !== 'archive' || options.hasArchive)
    .filter((id) => id !== 'subgroup' || options.canAddSubgroup)
    .filter((id) => id !== 'media' || options.hasRoom)
    .slice(0, 3)
    .map((id) => actions[id]);
}
