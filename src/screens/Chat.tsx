import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Archive as ArchiveIcon,
  BellOff,
  ChevronDown,
  ChevronRight,
  Clock,
  EllipsisVertical,
  FileText,
  FolderKanban,
  FolderOpen,
  Hash,
  LogOut,
  PenLine,
  Plus,
  Trash2,
  UserPlus,
  Users,
  WifiOff,
} from 'lucide-react';
import {
  ChatArea,
  InputBar,
  MainHeader,
  PinnedMessagesBar,
  SubHeader,
  TabBar,
} from '../components/Layout';
import type { Channel } from '../data/catalog';
import { CATEGORIES, slugifyName } from '../data/catalog';
import { useAuthContext, useServerState, useUI } from '../context/AppContext';
import { buildModuleMainRoomName, buildSubgroupRoomName } from '../utils/roomParser';
import {
  formatSemesterHeading,
  formatSemesterLabel,
  getSemesterSortKey,
} from '../utils/semesterConfig';

function renderChannelIcon(c: Channel) {
  if (c.archived) {
    return (
      <span className="channel-icon-wrap channel-icon-archived">
        <ArchiveIcon size={14} strokeWidth={2} />
      </span>
    );
  }

  const subtype =
    c.subtype ??
    (c.name.toLowerCase() === 'hauptkanal' || /[:_]MAIN$/i.test(c.rawName)
      ? 'main'
      : 'study');

  switch (subtype) {
    case 'main':
      return (
        <span className="channel-icon-wrap channel-icon-main" title="Hauptkanal">
          <Hash size={16} strokeWidth={2.8} />
        </span>
      );
    case 'study':
      return (
        <span className="channel-icon-wrap channel-icon-study" title="Lerngruppe">
          <Users size={15} strokeWidth={2.2} />
        </span>
      );
    case 'exercise':
      return (
        <span className="channel-icon-wrap channel-icon-exercise" title="Übungsblatt">
          <FileText size={15} strokeWidth={2.2} />
        </span>
      );
    case 'project':
      return (
        <span className="channel-icon-wrap channel-icon-project" title="Projekt">
          <FolderKanban size={15} strokeWidth={2.2} />
        </span>
      );
    case 'custom':
    default:
      return (
        <span className="channel-icon-wrap channel-icon-custom" title="Gruppe">
          <Users size={15} strokeWidth={2.2} />
        </span>
      );
  }
}

const SUBTYPE_PRIORITY: Record<string, number> = {
  study: 1,    // Lerngruppe
  exercise: 2, // Übungsblatt
  project: 3,  // Projekt
  custom: 4,
};

function sortChannelsByType(channels: Channel[]): Channel[] {
  return [...channels].sort((a, b) => {
    const prioA = SUBTYPE_PRIORITY[a.subtype ?? 'study'] ?? 99;
    const prioB = SUBTYPE_PRIORITY[b.subtype ?? 'study'] ?? 99;
    if (prioA !== prioB) return prioA - prioB;
    return a.name.localeCompare(b.name, 'de', { numeric: true });
  });
}

const SUBROOM_LONG_PRESS_MS = 450;

function isSubroomChannel(c: Channel): boolean {
  if (c.archived || c.chatid === 0) return false;
  const isMain =
    c.subtype === 'main' ||
    c.name.toLowerCase() === 'hauptkanal' ||
    /[:_]MAIN$/i.test(c.rawName);
  return !isMain;
}

function TreeGroup({
  id,
  title,
  items,
  addLabel,
  onAdd,
  muted,
  onLongPressSubroom,
}: {
  id: string;
  title: string;
  items: Channel[];
  addLabel?: string;
  onAdd?: () => void;
  muted?: boolean;
  onLongPressSubroom?: (c: Channel) => void;
}) {
  const { collapsed, toggleCollapsed } = useUI();
  const { activeChannelId, openChannel, drafts, outboxQueue } = useServerState();
  const closed = collapsed.includes(id);
  const lpTimerRef = useRef<number | null>(null);
  const lpTriggeredRef = useRef<boolean>(false);
  const lpLastAtRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const clearLp = () => {
    if (lpTimerRef.current !== null) {
      window.clearTimeout(lpTimerRef.current);
      lpTimerRef.current = null;
    }
    touchStartRef.current = null;
  };

  const startLp = (c: Channel) => {
    if (!onLongPressSubroom || !isSubroomChannel(c)) return;
    clearLp();
    lpTriggeredRef.current = false;
    lpTimerRef.current = window.setTimeout(() => {
      lpTriggeredRef.current = true;
      lpLastAtRef.current = Date.now();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(15);
        } catch {
          // ignore vibration permission errors
        }
      }
      onLongPressSubroom(c);
    }, SUBROOM_LONG_PRESS_MS);
  };

  useEffect(() => () => clearLp(), []);

  const buildSubroomTouchProps = (c: Channel) => {
    if (!onLongPressSubroom || !isSubroomChannel(c)) {
      return {
        onClick: () => openChannel(c.id),
      };
    }
    return {
      onTouchStart: (e: React.TouchEvent<HTMLButtonElement>) => {
        const t = e.touches[0];
        if (t) {
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }
        startLp(c);
      },
      onTouchMove: (e: React.TouchEvent<HTMLButtonElement>) => {
        if (!touchStartRef.current) return;
        const t = e.touches[0];
        if (!t) return;
        const dx = Math.abs(t.clientX - touchStartRef.current.x);
        const dy = Math.abs(t.clientY - touchStartRef.current.y);
        if (dx > 12 || dy > 12) {
          clearLp();
        }
      },
      onTouchEnd: (e: React.TouchEvent<HTMLButtonElement>) => {
        clearLp();
        if (lpTriggeredRef.current) {
          e.preventDefault();
        }
      },
      onTouchCancel: clearLp,
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.pointerType === 'touch') return;
        startLp(c);
      },
      onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.pointerType === 'touch') return;
        clearLp();
      },
      onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.pointerType === 'touch') return;
        clearLp();
      },
      onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.pointerType === 'touch') return;
        clearLp();
      },
      onContextMenu: (e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault();
        clearLp();
        if (Date.now() - lpLastAtRef.current < 450) return;
        onLongPressSubroom(c);
      },
      onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
        if (lpTriggeredRef.current || Date.now() - lpLastAtRef.current < 450) {
          e.preventDefault();
          lpTriggeredRef.current = false;
          return;
        }
        openChannel(c.id);
      },
    };
  };

  const renderChannelBadges = (c: Channel) => {
    const draftText = drafts[c.id]?.trim();
    const queuedCount = outboxQueue.filter((q) => q.channelId === c.id).length;
    if (c.archived || (!draftText && queuedCount === 0)) return null;
    return (
      <span className="tree-badges-wrap">
        {queuedCount > 0 && (
          <span
            className="tree-queue-pill"
            title={`${queuedCount} Nachricht(en) in der Offline-Warteschleife`}
          >
            <Clock size={10} strokeWidth={2.5} />
            <span>{queuedCount}</span>
          </span>
        )}
        {draftText && (
          <span className="tree-draft-pill" title={`Entwurf: ${draftText}`}>
            <PenLine size={10} strokeWidth={2.5} />
            <span>Entwurf</span>
          </span>
        )}
      </span>
    );
  };

  // Separate main channel and sorted subchannels for modules (both active and archived)
  const mainChannel = items.find(
    (c) =>
      c.subtype === 'main' ||
      c.name.toLowerCase() === 'hauptkanal' ||
      /[:_]MAIN$/i.test(c.rawName),
  );
  const subChannels = mainChannel
    ? sortChannelsByType(items.filter((c) => c.id !== mainChannel.id))
    : sortChannelsByType(items);

  return (
    <div className="tree-group">
      <div className="tree-head-row">
        <button
          type="button"
          className="tree-head-toggle"
          onClick={() => toggleCollapsed(id)}
          aria-expanded={!closed}
        >
          {closed ? (
            <ChevronRight size={20} strokeWidth={2.4} />
          ) : (
            <ChevronDown size={20} strokeWidth={2.4} />
          )}
          <span className="tree-title">{title}</span>
          {closed && items.length > 0 && <span className="count">{items.length}</span>}
        </button>
        {onAdd && (
          <button
            type="button"
            className="tree-head-action"
            title={`${addLabel ?? 'Untergruppe'} hinzufügen`}
            aria-label={`${addLabel ?? 'Untergruppe'} in ${title} hinzufügen`}
            onClick={(e) => {
              e.stopPropagation();
              onAdd();
            }}
          >
            <Plus size={16} strokeWidth={2.4} />
          </button>
        )}
      </div>
      <div className={`tree-body${closed ? ' collapsed' : ''}`}>
        {mainChannel ? (
          <>
            <button
              key={mainChannel.id}
              className={`tree-item tree-item-main${mainChannel.id === activeChannelId && !mainChannel.archived ? ' active' : ''}${muted ? ' muted' : ''}`}
              onClick={() => openChannel(mainChannel.id)}
            >
              {renderChannelIcon(mainChannel)}
              <span className="channel-name">{mainChannel.name}</span>
              {renderChannelBadges(mainChannel)}
            </button>
            {subChannels.length > 0 && (
              <div className="tree-sub-list">
                {subChannels.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`tree-item tree-item-sub${c.id === activeChannelId && !c.archived ? ' active' : ''}${muted ? ' muted' : ''}`}
                    {...buildSubroomTouchProps(c)}
                  >
                    {renderChannelIcon(c)}
                    <span className="channel-name">{c.name}</span>
                    {renderChannelBadges(c)}
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          subChannels.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`tree-item${c.id === activeChannelId && !c.archived ? ' active' : ''}${muted ? ' muted' : ''}`}
              {...buildSubroomTouchProps(c)}
            >
              {renderChannelIcon(c)}
              <span className="channel-name">{c.name}</span>
              {renderChannelBadges(c)}
            </button>
          ))
        )}
        {!items.length && <div className="tree-item muted">Keine Kanäle</div>}
      </div>
    </div>
  );
}

export function Chats() {
  const {
    collapseAll,
    expandAll,
    collapsed,
    activeChatTab: tab,
    setActiveChatTab: setTab,
    setModuleModalOpen,
    setSubgroupModal,
    navigate,
  } = useUI();
  const { mockMode, userRole } = useAuthContext();
  const {
    modules,
    channels,
    activeChannel,
    openChannel,
    deleteChannel,
    canCreateModule,
    canDeleteChannel,
    activeSemesterLabel,
  } = useServerState();
  const [longPressedSubroom, setLongPressedSubroom] = useState<Channel | null>(null);
  const [confirmDeleteSubroom, setConfirmDeleteSubroom] = useState<Channel | null>(null);

  const joined = modules.filter((m) => m.joined);
  const custom = channels.filter((c) => !c.moduleId && !c.archived);
  const archived = channels.filter((c) => c.archived);

  // Bundle all archived channels first by Semester/Year (e.g. "WS 26/27 — Wintersemester 2026/27", "SS 2025 — Sommersemester 2025")
  // and beneath each semester heading group by module (Main Channel + nested subrooms)
  const semesterBucketsMap = new Map<
    string,
    {
      semCode: string;
      heading: string;
      sortKey: number;
      totalRooms: number;
      modulesMap: Map<string, { id: string; title: string; items: Channel[] }>;
    }
  >();

  for (const ch of archived) {
    const semCode = (ch.semesterCode ?? 'SS25').toUpperCase();
    let bucket = semesterBucketsMap.get(semCode);
    if (!bucket) {
      bucket = {
        semCode,
        heading: formatSemesterHeading(semCode),
        sortKey: getSemesterSortKey(semCode),
        totalRooms: 0,
        modulesMap: new Map(),
      };
      semesterBucketsMap.set(semCode, bucket);
    }
    bucket.totalRooms += 1;

    const grpId = ch.archivedModuleId ?? `arch_${semCode}_${ch.id}`;
    const rawModTitle = (ch.archivedModuleTitle ?? ch.name).replace(/\s*\((?:WS|SS)[^)]+\)\s*$/i, '');
    const existingMod = bucket.modulesMap.get(grpId);
    if (existingMod) {
      existingMod.items.push(ch);
    } else {
      bucket.modulesMap.set(grpId, { id: grpId, title: rawModTitle, items: [ch] });
    }
  }

  const archivedSemesterSections = Array.from(semesterBucketsMap.values())
    .sort((a, b) => b.sortKey - a.sortKey)
    .map((b) => ({
      semCode: b.semCode,
      heading: b.heading,
      totalRooms: b.totalRooms,
      groups: Array.from(b.modulesMap.values()),
    }));

  const ws26Count = joined.length;
  const customCount = custom.length;
  const archiveCount = archived.length;

  const allJoinedCollapsed = joined.length > 0 && joined.every((m) => collapsed.includes(m.id));

  return (
    <>
      <MainHeader title="Chats" />
      <div className="chat-filter-bar">
        <div className="segmented-control" role="tablist" aria-label="Chat-Kategorien">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ws26'}
            className={`segmented-btn${tab === 'ws26' ? ' active' : ''}`}
            onClick={() => setTab('ws26')}
          >
            <span>{activeSemesterLabel}</span>
            <span className="seg-badge">{ws26Count}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'custom'}
            className={`segmented-btn${tab === 'custom' ? ' active' : ''}`}
            onClick={() => setTab('custom')}
          >
            <span>Eigene Gruppen</span>
            {customCount > 0 && <span className="seg-badge">{customCount}</span>}
          </button>
          {(mockMode || archiveCount > 0) && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'archive'}
              className={`segmented-btn${tab === 'archive' ? ' active' : ''}`}
              onClick={() => setTab('archive')}
            >
              <span>Archiv</span>
              {archiveCount > 0 && <span className="seg-badge">{archiveCount}</span>}
            </button>
          )}
        </div>
      </div>

      <div className="chat-sub-toolbar">
        {tab === 'ws26' && (
          <>
            <button
              type="button"
              className="toolbar-text-btn"
              onClick={() => {
                if (allJoinedCollapsed) {
                  expandAll();
                } else {
                  collapseAll();
                }
              }}
              title="Alle Module auf- oder einklappen"
            >
              {allJoinedCollapsed ? (
                <>
                  <ChevronDown size={15} /> Alle aufklappen
                </>
              ) : (
                <>
                  <ChevronRight size={15} /> Alle einklappen
                </>
              )}
            </button>
            <button
              type="button"
              className="toolbar-action-btn"
              onClick={() => {
                if (joined.length === 0) {
                  if (canCreateModule) {
                    setModuleModalOpen(true);
                  } else {
                    navigate('catalog');
                  }
                  return;
                }
                const targetModId = activeChannel?.moduleId ?? joined[0]?.id ?? '';
                setSubgroupModal(targetModId);
              }}
              title={
                joined.length === 0
                  ? canCreateModule
                    ? 'Neues Modul anlegen'
                    : 'Kurs im Modulkatalog beitreten'
                  : 'Neue Gruppe oder Untergruppe anlegen'
              }
            >
              <Plus size={16} strokeWidth={2.4} />
              <span>
                {joined.length === 0
                  ? canCreateModule
                    ? 'Modul anlegen'
                    : `Kurs beitreten (${userRole === 'student' ? 'Stud.' : ''})`
                  : 'Gruppe / Untergruppe'}
              </span>
            </button>
          </>
        )}
        {tab === 'custom' && (
          <div style={{ display: 'flex', width: '100%', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="toolbar-action-btn"
              onClick={() => navigate('freegroup')}
            >
              <Plus size={16} strokeWidth={2.4} />
              <span>Freie Gruppe</span>
            </button>
          </div>
        )}
        {tab === 'archive' && (
          <div className="archive-info-pill">
            <ArchiveIcon size={14} />
            <span>Archivierte Semester · Nur-Lese-Modus</span>
          </div>
        )}
      </div>

      <div className="tree">
        {tab === 'ws26' && (
          <>
            {joined.map((m) => (
              <TreeGroup
                key={m.id}
                id={m.id}
                title={m.short}
                items={channels.filter((c) => !c.archived && c.moduleId === m.id)}
                addLabel="Untergruppe"
                onAdd={() => setSubgroupModal(m.id)}
                onLongPressSubroom={(c) => setLongPressedSubroom(c)}
              />
            ))}
            {joined.length === 0 && (
              <div className="tree-empty-state">
                <p>Du bist noch keinem Kurs im {activeSemesterLabel} beigetreten.</p>
                <button
                  type="button"
                  className="btn-primary sm"
                  onClick={() => navigate('catalog')}
                >
                  Zum Modulkatalog
                </button>
              </div>
            )}
          </>
        )}

        {tab === 'custom' && (
          <>
            {custom.length > 0 ? (
              <TreeGroup
                id="custom"
                title="Eigene Gruppen & Projekte"
                items={custom}
                addLabel="Neue Gruppe"
                onAdd={() => navigate('freegroup')}
                onLongPressSubroom={(c) => setLongPressedSubroom(c)}
              />
            ) : (
              <div className="tree-empty-state">
                <p>Noch keine eigenen Gruppen vorhanden.</p>
                <button
                  type="button"
                  className="btn-primary sm"
                  onClick={() => navigate('freegroup')}
                >
                  <Plus size={16} /> Gruppe erstellen
                </button>
              </div>
            )}
          </>
        )}

        {tab === 'archive' && (
          <>
            {archivedSemesterSections.length > 0 ? (
              archivedSemesterSections.map((sec) => (
                <div key={sec.semCode} className="archive-semester-section">
                  <div className="archive-semester-heading">
                    <span className="archive-semester-title">{sec.heading}</span>
                    <span className="archive-semester-badge">
                      {sec.groups.length} {sec.groups.length === 1 ? 'Modul' : 'Module'} · {sec.totalRooms}{' '}
                      {sec.totalRooms === 1 ? 'Chat' : 'Chats'}
                    </span>
                  </div>
                  {sec.groups.map((grp) => (
                    <TreeGroup key={grp.id} id={grp.id} title={grp.title} items={grp.items} muted />
                  ))}
                </div>
              ))
            ) : (
              <div className="tree-empty-state">
                <p>Keine archivierten Kurse vorhanden.</p>
              </div>
            )}
          </>
        )}
      </div>
      <TabBar active="chats" />

      {longPressedSubroom && (
        <div
          className="modal-overlay"
          onClick={() => setLongPressedSubroom(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Aktionen für Unterraum ${longPressedSubroom.name}`}
        >
          <div className="modal-sheet subroom-action-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-handle" aria-hidden />
            <h2 className="modal-title" style={{ marginBottom: 2 }}>
              {longPressedSubroom.name}
            </h2>
            <div className="modal-sub" style={{ marginBottom: 14 }}>
              Unterraum #{longPressedSubroom.chatid} · {longPressedSubroom.members} Teiln.
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  const targetId = longPressedSubroom.id;
                  setLongPressedSubroom(null);
                  openChannel(targetId);
                }}
              >
                Unterraum öffnen
              </button>

              {canDeleteChannel(longPressedSubroom) ? (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={() => {
                    const target = longPressedSubroom;
                    setLongPressedSubroom(null);
                    setConfirmDeleteSubroom(target);
                  }}
                >
                  <Trash2 size={17} />
                  <span>Unterraum löschen</span>
                </button>
              ) : (
                <div
                  style={{
                    fontSize: 12,
                    color: 'var(--g500)',
                    textAlign: 'center',
                    padding: '6px 8px',
                    background: 'var(--input)',
                    borderRadius: 'var(--r-md)',
                  }}
                >
                  Nur eigene Unterräume (oder als Admin) können gelöscht werden.
                </div>
              )}

              <button
                type="button"
                className="btn-secondary"
                onClick={() => setLongPressedSubroom(null)}
              >
                Abbrechen
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteSubroom && (
        <ChatActionConfirm
          action="delete"
          channelName={confirmDeleteSubroom.name}
          isModuleMain={false}
          onConfirm={() => deleteChannel(confirmDeleteSubroom.id, false)}
          onClose={() => setConfirmDeleteSubroom(null)}
        />
      )}
    </>
  );
}

function ChatActionConfirm({
  action,
  channelName,
  isModuleMain,
  subrooms,
  onConfirm,
  onClose,
}: {
  action: 'leave' | 'delete';
  channelName: string;
  isModuleMain?: boolean;
  subrooms?: Array<{ id: string; chatid: number; name: string }>;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const subCount = subrooms?.length ?? 0;
  const label =
    action === 'leave'
      ? 'Gruppe verlassen'
      : isModuleMain
        ? subCount > 0
          ? `Modul + ${subCount} Unterräume löschen`
          : 'Modul löschen'
        : 'Raum löschen';

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="chat-action-alert"
      aria-labelledby="chat-action-title"
      aria-describedby="chat-action-description"
      aria-busy={busy}
      onCancel={(event) => {
        event.preventDefault();
        if (!submitting.current) onClose();
      }}
    >
      <div className="chat-action-alert-body">
        {action === 'leave' ? <LogOut size={30} /> : <Trash2 size={30} />}
        <h2 id="chat-action-title">{label}?</h2>
        <p id="chat-action-description">
          {action === 'leave'
            ? `Möchtest du die Gruppe „${channelName}“ wirklich verlassen?`
            : isModuleMain
              ? `Möchtest du das Modul „${channelName}“ wirklich vollständig löschen?`
              : `Möchtest du den Raum „${channelName}“ wirklich löschen?`}
        </p>
        {action === 'delete' && isModuleMain && subCount > 0 && (
          <div className="cascade-delete-warning">
            <strong>Schutz vor toten Daten ({subCount} Unterräume):</strong>
            <span>
              Das Modul kann nur zusammen mit allen zugehörigen Unterräumen gelöscht werden.
              Folgende Unterräume werden automatisch zuerst entfernt:
            </span>
            <ul>
              {subrooms!.map((sr) => (
                <li key={sr.id}>
                  • {sr.name} (#{sr.chatid})
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <button
        type="button"
        className="chat-action-alert-btn danger"
        disabled={busy}
        onClick={async () => {
          if (submitting.current) return;
          submitting.current = true;
          setBusy(true);
          try {
            await onConfirm();
          } finally {
            onClose();
          }
        }}
      >
        {busy ? 'Lösche…' : label}
      </button>
      <button type="button" className="chat-action-alert-btn" disabled={busy} onClick={onClose} autoFocus>
        Abbrechen
      </button>
    </dialog>
  );
}

export function ChatView() {
  const { navigate, setSubgroupModal, toast } = useUI();
  const { mockMode, userRole } = useAuthContext();
  const {
    activeChannel: ch,
    moduleOf,
    leaveChannel,
    deleteChannel,
    canDeleteChannel,
    isChannelOwnedByUser,
    getModuleSubchannels,
    pollingMode,
    nextRetryDelayMs,
    activeSemesterCode,
  } = useServerState();
  const mod = moduleOf(ch);
  const [menu, setMenu] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    action: 'leave' | 'delete';
    id: string;
    name: string;
    isModuleMain?: boolean;
    subrooms?: Array<{ id: string; chatid: number; name: string }>;
  } | null>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const closeConfirmation = () => {
    setConfirmation(null);
    moreButton.current?.focus();
  };

  const isMainModuleRoom =
    Boolean(ch.moduleId) &&
    (ch.subtype === 'main' ||
      ch.name.toLowerCase() === 'hauptkanal' ||
      /[:_]MAIN$/i.test(ch.rawName));
  const allowedToDelete = canDeleteChannel(ch);
  const isOwnRoom = isChannelOwnedByUser(ch);
  const moduleSubrooms = isMainModuleRoom ? getModuleSubchannels(ch.moduleId) : [];
  const deleteMenuLabel = isMainModuleRoom
    ? moduleSubrooms.length > 0
      ? `Modul + ${moduleSubrooms.length} Unterräume löschen`
      : 'Gesamtes Modul löschen'
    : !isOwnRoom && userRole === 'admin'
      ? 'Raum löschen (Admin)'
      : 'Raum löschen';

  const item = (icon: ReactNode, label: string, fn: () => void, danger = false) => (
    <button
      role="menuitem"
      className={danger ? 'danger' : undefined}
      onClick={() => {
        setMenu(false);
        fn();
      }}
    >
      {icon}
      {label}
    </button>
  );

  const showOutagePill = pollingMode === 'offline' || pollingMode === 'backoff';
  const syncTitle =
    pollingMode === 'offline'
      ? 'Offline-Modus aktiv'
      : `Verbindung gestört · Nächster Versuch in ${Math.round(nextRetryDelayMs / 1000)}s`;

  return (
    <>
      <SubHeader
        tone="chat"
        title={ch.name}
        sub={
          <span className="chat-sub-row">
            <span>{`${mod ? `${mod.short} · ${ch.semesterCode ?? activeSemesterCode}` : 'Eigene Gruppe'} · #${ch.chatid} · ${ch.members} Teiln.`}</span>
            {showOutagePill && (
              <span className="sync-pill warn" title={syncTitle} aria-label={syncTitle}>
                <WifiOff size={11} strokeWidth={2.5} />
                <span>
                  {pollingMode === 'offline'
                    ? 'Offline'
                    : `Verbinde (${Math.round(nextRetryDelayMs / 1000)}s)`}
                </span>
              </span>
            )}
          </span>
        }
      >
        <button
          className="icon-btn"
          aria-label="Dateien & Medien im Raum"
          title="Geteilte Fotos & Dateien anzeigen"
          onClick={() => navigate('media')}
        >
          <FolderOpen size={21} />
        </button>
        <button className="icon-btn" aria-label="Mitglieder" onClick={() => navigate('invite')}>
          <UserPlus size={22} />
        </button>
        <button ref={moreButton} className="icon-btn" aria-label="Mehr" onClick={() => setMenu(true)}>
          <EllipsisVertical size={22} />
        </button>
      </SubHeader>
      <PinnedMessagesBar channel={ch} />
      <ChatArea channel={ch} />
      <InputBar channel={ch} />
      {menu && (
        <>
          <div className="menu-backdrop" onClick={() => setMenu(false)} />
          <div className="menu" role="menu">
            {item(<FolderOpen size={18} />, 'Dateien & Medien im Raum', () => navigate('media'))}
            {item(<UserPlus size={18} />, 'Mitglieder einladen', () => navigate('invite'))}
            {mod &&
              item(<Plus size={18} />, 'Untergruppe erstellen', () => setSubgroupModal(mod.id))}
            {mockMode &&
              item(<BellOff size={18} />, 'Stummschalten', () =>
                toast(`${ch.name} stummgeschaltet`),
              )}
            {ch.chatid !== 0 && <div className="menu-divider" role="separator" />}
            {ch.chatid !== 0 &&
              item(
                <LogOut size={18} />,
                'Gruppe verlassen',
                () =>
                  setConfirmation({
                    action: 'leave',
                    id: ch.id,
                    name: isMainModuleRoom && mod ? mod.short : ch.name,
                  }),
                true,
              )}
            {ch.chatid !== 0 &&
              allowedToDelete &&
              item(
                <Trash2 size={18} />,
                deleteMenuLabel,
                () =>
                  setConfirmation({
                    action: 'delete',
                    id: ch.id,
                    name: isMainModuleRoom && mod ? mod.short : ch.name,
                    isModuleMain: isMainModuleRoom,
                    subrooms: moduleSubrooms,
                  }),
                true,
              )}
          </div>
        </>
      )}
      {confirmation && (
        <ChatActionConfirm
          action={confirmation.action}
          channelName={confirmation.name}
          isModuleMain={confirmation.isModuleMain}
          subrooms={confirmation.subrooms}
          onConfirm={() =>
            confirmation.action === 'leave'
              ? leaveChannel(confirmation.id)
              : deleteChannel(confirmation.id)
          }
          onClose={closeConfirmation}
        />
      )}
    </>
  );
}

export function Archive() {
  const { navigate } = useUI();
  const { activeChannel, channels } = useServerState();
  const ch =
    activeChannel.archived
      ? activeChannel
      : (channels.find((c) => c.archived) ?? activeChannel);
  const semCode = ch.semesterCode ?? 'SS25';
  const semLabel = formatSemesterLabel(semCode);
  const headerTitle = ch.archivedModuleTitle ? `${ch.name} (${ch.archivedModuleTitle})` : ch.name;

  return (
    <>
      <SubHeader tone="chat" title={headerTitle} sub={`${semCode} · Archiviert`}>
        <button
          className="icon-btn"
          aria-label="Dateien & Medien im Raum"
          title="Geteilte Fotos & Dateien anzeigen"
          onClick={() => navigate('media')}
        >
          <FolderOpen size={21} />
        </button>
      </SubHeader>
      <div className="archive-banner">
        <ArchiveIcon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong>Archivierter Kurs — {semLabel}</strong>
          Nur-Lese-Modus. Nachrichten und Dateien sind weiterhin abrufbar.
        </div>
      </div>
      <PinnedMessagesBar channel={ch} />
      <ChatArea channel={ch} dateLabel={`Archiv (${semLabel})`} />
      <InputBar channel={ch} />
    </>
  );
}

export function SubgroupModal() {
  const { subgroupModal, setSubgroupModal, navigate } = useUI();
  const { modules, activeChannel, createSubgroup, activeSemesterCode } = useServerState();
  const joinedMods = modules.filter((m) => m.joined);
  const initialModId =
    joinedMods.find((m) => m.id === subgroupModal)?.id ??
    joinedMods.find((m) => m.id === activeChannel?.moduleId)?.id ??
    joinedMods[0]?.id ??
    '';

  const [selectedModId, setSelectedModId] = useState<string>(initialModId);
  const [name, setName] = useState('');
  const [type, setType] = useState('Lerngruppe');
  const [busy, setBusy] = useState(false);

  if (!subgroupModal) return null;
  const close = () => setSubgroupModal(null);
  const currentMod = modules.find((m) => m.id === selectedModId) ?? joinedMods[0];
  if (!currentMod) return null;
  const previewName = buildSubgroupRoomName(
    currentMod,
    name.trim() || 'Name',
    type,
    activeSemesterCode,
  );

  return (
    <div
      className="modal-overlay"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-labelledby="sg-modal-title"
    >
      <form
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!name.trim() || busy) return;
          setBusy(true);
          await createSubgroup(currentMod.id, name.trim(), type);
          setBusy(false);
        }}
      >
        <div className="modal-handle" aria-hidden />
        <h2 id="sg-modal-title" className="modal-title">Untergruppe erstellen</h2>
        <div className="modal-sub">in {currentMod.short} · {activeSemesterCode}</div>

        <div className="field">
          <label htmlFor="sg-mod">Zugehöriges Modul (Kurs) *</label>
          <select
            id="sg-mod"
            value={selectedModId}
            onChange={(e) => setSelectedModId(e.target.value)}
            disabled={busy}
          >
            {joinedMods.map((m) => (
              <option key={m.id} value={m.id}>
                {m.short} — {m.full}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="sg-name">Name der Untergruppe *</label>
          <input
            id="sg-name"
            type="text"
            placeholder="z. B. Lerngruppe B"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            disabled={busy}
          />
          <span className="hint">
            Gespeichert als {previewName} ({previewName.length}/30 Zeichen)
          </span>
        </div>

        <div className="field">
          <label htmlFor="sg-type">Typ</label>
          <select id="sg-type" value={type} onChange={(e) => setType(e.target.value)} disabled={busy}>
            <option>Lerngruppe</option>
            <option>Übungsblatt</option>
            <option>Projekt</option>
          </select>
        </div>

        <button type="submit" className="btn-primary md" disabled={!name.trim() || busy}>
          {busy ? 'Erstelle…' : 'Untergruppe erstellen'}
        </button>
        <button type="button" className="btn-secondary" onClick={close} disabled={busy}>
          Abbrechen
        </button>

        <div style={{ textAlign: 'center', marginTop: 12 }}>
          <button
            type="button"
            onClick={() => {
              close();
              navigate('freegroup');
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--navy-80)',
              fontSize: 13,
              fontWeight: 600,
              textDecoration: 'underline',
              cursor: 'pointer',
            }}
          >
            Lieber eine freie Gruppe anlegen? Hier klicken
          </button>
        </div>
      </form>
    </div>
  );
}

export function ModuleModal() {
  const { moduleModalOpen, setModuleModalOpen } = useUI();
  const { createModule, activeSemesterCode } = useServerState();
  const [shortName, setShortName] = useState('');
  const [fullName, setFullName] = useState('');
  const [code, setCode] = useState('');
  const [prof, setProf] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0] ?? 'Pflicht — 1. Semester');
  const [busy, setBusy] = useState(false);

  if (!moduleModalOpen) return null;
  const close = () => setModuleModalOpen(false);

  const previewMod = {
    id: 'preview',
    slug: slugifyName(shortName.trim() || 'Modul'),
    abbr: 'M',
    short: shortName.trim() || 'Modul',
    full: fullName.trim() || 'Modul',
    code: code || 'INFB',
    prof: prof || 'Prof.',
    participants: 1,
    category,
    joined: true,
  };
  const previewServerName = buildModuleMainRoomName(previewMod, activeSemesterCode);

  return (
    <div
      className="modal-overlay"
      onClick={close}
      role="dialog"
      aria-modal="true"
      aria-labelledby="mod-modal-title"
    >
      <form
        className="modal-sheet"
        onClick={(e) => e.stopPropagation()}
        onSubmit={async (e) => {
          e.preventDefault();
          if (!shortName.trim() || busy) return;
          setBusy(true);
          await createModule(
            shortName.trim(),
            fullName.trim() || shortName.trim(),
            code.trim(),
            prof.trim(),
            category,
          );
          setBusy(false);
        }}
      >
        <div className="modal-handle" aria-hidden />
        <h2 id="mod-modal-title" className="modal-title">Neues Modul (Kurs) anlegen</h2>
        <div className="modal-sub">Erstellt das Modul + öffentlichen Hauptkanal auf dem Server</div>
        <div className="field">
          <label htmlFor="mod-short">Kurzname (für Seitenleiste, max. 14 Zeichen) *</label>
          <input
            id="mod-short"
            type="text"
            maxLength={14}
            placeholder="z. B. Mobile UI"
            value={shortName}
            onChange={(e) => setShortName(e.target.value)}
            autoFocus
            disabled={busy}
          />
          <span className="hint">
            Server-Raumname: {previewServerName} ({previewServerName.length}/30 Zeichen)
          </span>
        </div>
        <div className="field">
          <label htmlFor="mod-full">Vollständiger Modulname</label>
          <input
            id="mod-full"
            type="text"
            placeholder="z. B. Mobile User Interfaces"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={busy}
          />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div className="field">
            <label htmlFor="mod-code">Modul-Code</label>
            <input
              id="mod-code"
              type="text"
              placeholder="z. B. INFB501"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              disabled={busy}
            />
          </div>
          <div className="field">
            <label htmlFor="mod-prof">Dozent/in</label>
            <input
              id="mod-prof"
              type="text"
              placeholder="z. B. Prof. Kohl"
              value={prof}
              onChange={(e) => setProf(e.target.value)}
              disabled={busy}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="mod-cat">Kategorie</label>
          <select
            id="mod-cat"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            disabled={busy}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn-primary md" disabled={!shortName.trim() || busy}>
          {busy ? 'Erstelle Modul…' : 'Modul & Hauptkanal erstellen'}
        </button>
        <button type="button" className="btn-secondary" onClick={close} disabled={busy}>
          Abbrechen
        </button>
      </form>
    </div>
  );
}
