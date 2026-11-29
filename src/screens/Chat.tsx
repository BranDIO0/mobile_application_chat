import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Archive as ArchiveIcon,
  BellOff,
  ChevronDown,
  ChevronRight,
  EllipsisVertical,
  FileText,
  FolderKanban,
  Hash,
  LogOut,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ChatArea, InputBar, MainHeader, SubHeader, TabBar } from '../components/Layout';
import { ChatSearchBar, ChatSearchToggle, Highlight, SearchField } from '../components/Search';
import type { Channel } from '../data/catalog';
import { CATEGORIES, slugifyName } from '../data/catalog';
import { useApp } from '../context/AppContext';
import { useChatSearch } from '../hooks/useChatSearch';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { buildModuleMainRoomName, buildSubgroupRoomName } from '../utils/roomParser';
import { formatMsgDate, searchAll } from '../utils/search';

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

function TreeGroup({
  id,
  title,
  items,
  addLabel,
  onAdd,
  muted,
}: {
  id: string;
  title: string;
  items: Channel[];
  addLabel?: string;
  onAdd?: () => void;
  muted?: boolean;
}) {
  const p = useApp();
  const closed = p.collapsed.includes(id);

  // Separate main channel and sorted subchannels for modules
  const mainChannel = items.find(
    (c) =>
      !c.archived &&
      (c.subtype === 'main' ||
        c.name.toLowerCase() === 'hauptkanal' ||
        /[:_]MAIN$/i.test(c.rawName)),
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
          onClick={() => p.toggleCollapsed(id)}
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
              className={`tree-item tree-item-main${mainChannel.id === p.activeChannelId && !mainChannel.archived ? ' active' : ''}${muted ? ' muted' : ''}`}
              onClick={() => p.openChannel(mainChannel.id)}
            >
              {renderChannelIcon(mainChannel)}
              <span className="channel-name">{mainChannel.name}</span>
            </button>
            {subChannels.length > 0 && (
              <div className="tree-sub-list">
                {subChannels.map((c) => (
                  <button
                    key={c.id}
                    className={`tree-item tree-item-sub${c.id === p.activeChannelId && !c.archived ? ' active' : ''}${muted ? ' muted' : ''}`}
                    onClick={() => p.openChannel(c.id)}
                  >
                    {renderChannelIcon(c)}
                    <span className="channel-name">{c.name}</span>
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          subChannels.map((c) => (
            <button
              key={c.id}
              className={`tree-item${c.id === p.activeChannelId && !c.archived ? ' active' : ''}${muted ? ' muted' : ''}`}
              onClick={() => p.openChannel(c.id)}
            >
              {renderChannelIcon(c)}
              <span className="channel-name">{c.name}</span>
            </button>
          ))
        )}
        {!items.length && <div className="tree-item muted">Keine Kanäle</div>}
      </div>
    </div>
  );
}

const MAX_MESSAGE_HITS = 50;

/** Ergebnisse der globalen Suche in der Chatübersicht (Issue #33, AC 1 & 4). */
function GlobalSearchResults({ query }: { query: string }) {
  const p = useApp();
  const { channels, modules } = p;
  const results = useMemo(
    () => searchAll(channels, (c) => modules.find((m) => m.id === c.moduleId), query),
    [channels, modules, query],
  );
  const total = results.channels.length + results.messages.length;
  const shownMessages = results.messages.slice(0, MAX_MESSAGE_HITS);

  return (
    <div className="tree search-results" aria-label="Suchergebnisse">
      <div className="visually-hidden" role="status" aria-live="polite">
        {total === 0 ? 'Keine Treffer gefunden' : `${total} Treffer`}
      </div>

      {p.searchLoading && <p className="search-more">Nachrichten aller Chats werden geladen …</p>}

      {total === 0 && !p.searchLoading && (
        <div className="tree-empty-state search-empty">
          <Search size={28} strokeWidth={1.6} aria-hidden />
          <p>Keine Treffer gefunden</p>
          <span>für „{query.trim()}“</span>
        </div>
      )}

      {results.channels.length > 0 && (
        <section>
          <h2 className="search-section-title">
            Chats &amp; Gruppen <span className="count">{results.channels.length}</span>
          </h2>
          {results.channels.map(({ channel: c, label }) => (
            <button key={c.id} className="tree-item search-channel-hit" onClick={() => p.openChannel(c.id)}>
              {renderChannelIcon(c)}
              <span className="channel-name">
                <Highlight text={label} query={query} />
              </span>
            </button>
          ))}
        </section>
      )}

      {shownMessages.length > 0 && (
        <section>
          <h2 className="search-section-title">
            Nachrichten <span className="count">{results.messages.length}</span>
          </h2>
          {shownMessages.map(({ channel: c, label, msg, snippet }) => (
            <button
              key={`${c.id}-${msg.id}`}
              className="search-msg-hit"
              onClick={() => p.openSearchHit(c.id, msg.id, query)}
            >
              <span className="search-msg-head">
                <span className="search-msg-chat">{label}</span>
                <span className="search-msg-date">
                  {formatMsgDate(msg.timestamp)}
                  {msg.timestamp !== undefined && ', '}
                  {msg.time}
                </span>
              </span>
              <span className="search-msg-snippet">
                <span className="search-msg-from">{msg.from === 'self' ? 'Du' : msg.from}: </span>
                <Highlight text={snippet} query={query} />
              </span>
            </button>
          ))}
          {results.messages.length > MAX_MESSAGE_HITS && (
            <p className="search-more">
              … und {results.messages.length - MAX_MESSAGE_HITS} weitere. Suchbegriff genauer
              eingrenzen.
            </p>
          )}
        </section>
      )}
    </div>
  );
}

export function Chats() {
  const p = useApp();
  const { modules, channels, collapseAll, expandAll, collapsed } = p;
  const [tab, setTab] = useState<'ws26' | 'custom' | 'archive'>('ws26');
  const debouncedQuery = useDebouncedValue(p.globalSearchQuery, 250);
  const searching = debouncedQuery.trim().length > 0;
  const { preloadAllMessages } = p;

  // Sobald gesucht wird: Verläufe aller Chats nachladen, damit wirklich alles durchsucht wird.
  useEffect(() => {
    if (searching) void preloadAllMessages();
  }, [searching, preloadAllMessages]);

  const joined = modules.filter((m) => m.joined);
  const custom = channels.filter((c) => !c.moduleId && !c.archived);
  const archived = channels.filter((c) => c.archived);

  const ws26Count = joined.length;
  const customCount = custom.length;
  const archiveCount = archived.length;

  const allJoinedCollapsed = joined.length > 0 && joined.every((m) => collapsed.includes(m.id));

  return (
    <>
      <MainHeader title="Chats" />
      <div className="chat-filter-bar">
        <div role="search" className="chat-global-search">
          <SearchField
            variant="dark"
            value={p.globalSearchQuery}
            onChange={p.setGlobalSearchQuery}
            label="Chats und Nachrichten durchsuchen"
            placeholder="Chats & Nachrichten durchsuchen"
          />
        </div>
        {!searching && (
          <div className="segmented-control" role="tablist" aria-label="Chat-Kategorien">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ws26'}
              className={`segmented-btn${tab === 'ws26' ? ' active' : ''}`}
              onClick={() => setTab('ws26')}
            >
              <span>WS 26/27</span>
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
            {(p.mockMode || archiveCount > 0) && (
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'archive'}
                className={`segmented-btn${tab === 'archive' ? ' active' : ''}`}
                onClick={() => setTab('archive')}
              >
                <span>Archiv (SS25)</span>
                {archiveCount > 0 && <span className="seg-badge">{archiveCount}</span>}
              </button>
            )}
          </div>
        )}
      </div>

      {searching ? (
        <GlobalSearchResults query={debouncedQuery} />
      ) : (
        <>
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
                      p.setModuleModalOpen(true);
                      return;
                    }
                    const targetModId = p.activeChannel?.moduleId ?? joined[0]?.id ?? '';
                    p.setSubgroupModal(targetModId);
                  }}
                  title="Neue Gruppe oder Untergruppe anlegen"
                >
                  <Plus size={16} strokeWidth={2.4} />
                  <span>{joined.length === 0 ? 'Modul anlegen' : 'Gruppe / Untergruppe'}</span>
                </button>
              </>
            )}
            {tab === 'custom' && (
              <div style={{ display: 'flex', width: '100%', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="toolbar-action-btn"
                  onClick={() => p.navigate('freegroup')}
                >
                  <Plus size={16} strokeWidth={2.4} />
                  <span>Freie Gruppe</span>
                </button>
              </div>
            )}
            {tab === 'archive' && (
              <div className="archive-info-pill">
                <ArchiveIcon size={14} />
                <span>Sommersemester 2025 · Nur-Lese-Modus</span>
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
                    onAdd={() => p.setSubgroupModal(m.id)}
                  />
                ))}
                {joined.length === 0 && (
                  <div className="tree-empty-state">
                    <p>Du bist noch keinem Kurs im WS 26/27 beigetreten.</p>
                    <button
                      type="button"
                      className="btn-primary sm"
                      onClick={() => p.navigate('catalog')}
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
                    onAdd={() => p.navigate('freegroup')}
                  />
                ) : (
                  <div className="tree-empty-state">
                    <p>Noch keine eigenen Gruppen vorhanden.</p>
                    <button
                      type="button"
                      className="btn-primary sm"
                      onClick={() => p.navigate('freegroup')}
                    >
                      <Plus size={16} /> Gruppe erstellen
                    </button>
                  </div>
                )}
              </>
            )}

            {tab === 'archive' && (
              <>
                {archived.length > 0 ? (
                  <TreeGroup id="archive" title="Archiv SS25" items={archived} muted />
                ) : (
                  <div className="tree-empty-state">
                    <p>Keine archivierten Kurse vorhanden.</p>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}
      <TabBar active="chats" />
    </>
  );
}

export function ChatView() {
  const p = useApp();
  const ch = p.activeChannel;
  const mod = p.moduleOf(ch);
  const [menu, setMenu] = useState(false);
  const search = useChatSearch(ch);

  const item = (icon: ReactNode, label: string, fn: () => void) => (
    <button
      role="menuitem"
      onClick={() => {
        setMenu(false);
        fn();
      }}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <>
      <SubHeader
        title={ch.name}
        sub={`${mod ? `${mod.short} · WS26` : 'Eigene Gruppe'} · #${ch.chatid} · ${ch.members} Teiln.`}
      >
        <ChatSearchToggle search={search} />
        <button className="icon-btn" aria-label="Mitglieder" onClick={() => p.navigate('invite')}>
          <Users size={22} />
        </button>
        <button className="icon-btn" aria-label="Mehr" onClick={() => setMenu(true)}>
          <EllipsisVertical size={22} />
        </button>
      </SubHeader>
      {search.open && <ChatSearchBar search={search} />}
      <ChatArea
        channel={ch}
        search={{ query: search.activeQuery, active: search.active, nonce: search.nonce }}
      />
      <InputBar channel={ch} />
      {menu && (
        <>
          <div className="menu-backdrop" onClick={() => setMenu(false)} />
          <div className="menu" role="menu">
            {item(<UserPlus size={18} />, 'Mitglieder einladen', () => p.navigate('invite'))}
            {mod &&
              item(<Plus size={18} />, 'Untergruppe erstellen', () => p.setSubgroupModal(mod.id))}
            {p.mockMode &&
              item(<BellOff size={18} />, 'Stummschalten', () =>
                p.toast(`${ch.name} stummgeschaltet`),
              )}
            {ch.chatid !== 0 &&
              item(<LogOut size={18} />, 'Gruppe verlassen', () => p.leaveChannel(ch.id))}
            {ch.chatid !== 0 &&
              item(<Trash2 size={18} />, 'Raum löschen', () => p.deleteChannel(ch.id))}
          </div>
        </>
      )}
    </>
  );
}

export function Archive() {
  const p = useApp();
  const ch =
    p.activeChannel.archived
      ? p.activeChannel
      : (p.channels.find((c) => c.archived) ?? p.activeChannel);
  const search = useChatSearch(ch);

  return (
    <>
      <SubHeader title={ch.name} sub="SS25 · Archiviert">
        <ChatSearchToggle search={search} />
      </SubHeader>
      {search.open && <ChatSearchBar search={search} />}
      <div className="archive-banner">
        <ArchiveIcon size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong>Archivierter Kurs — SS25</strong>
          Nur-Lese-Modus. Nachrichten und Dateien sind weiterhin abrufbar.
        </div>
      </div>
      <ChatArea
        channel={ch}
        dateLabel="14. Juli 2025"
        search={{ query: search.activeQuery, active: search.active, nonce: search.nonce }}
      />
      <InputBar channel={ch} />
    </>
  );
}

export function SubgroupModal() {
  const p = useApp();
  const joinedMods = p.modules.filter((m) => m.joined);
  const initialModId =
    joinedMods.find((m) => m.id === p.subgroupModal)?.id ??
    joinedMods.find((m) => m.id === p.activeChannel?.moduleId)?.id ??
    joinedMods[0]?.id ??
    '';

  const [selectedModId, setSelectedModId] = useState<string>(initialModId);
  const [name, setName] = useState('');
  const [type, setType] = useState('Lerngruppe');
  const [busy, setBusy] = useState(false);

  if (!p.subgroupModal) return null;
  const close = () => p.setSubgroupModal(null);
  const currentMod = p.modules.find((m) => m.id === selectedModId) ?? joinedMods[0];
  if (!currentMod) return null;
  const previewName = buildSubgroupRoomName(currentMod, name.trim() || 'Name');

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
          const createdId = await p.createSubgroup(currentMod.id, name.trim(), type);
          setBusy(false);
          if (createdId && p.screen !== 'chat') {
            p.navigate('chat');
          }
        }}
      >
        <div className="modal-handle" aria-hidden />
        <h2 id="sg-modal-title" className="modal-title">Untergruppe erstellen</h2>
        <div className="modal-sub">in {currentMod.short} · WS26</div>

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
              p.navigate('freegroup');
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
  const p = useApp();
  const [shortName, setShortName] = useState('');
  const [fullName, setFullName] = useState('');
  const [code, setCode] = useState('');
  const [prof, setProf] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0] ?? 'Pflicht — 1. Semester');
  const [busy, setBusy] = useState(false);

  if (!p.moduleModalOpen) return null;
  const close = () => p.setModuleModalOpen(false);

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
  const previewServerName = buildModuleMainRoomName(previewMod);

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
          const createdId = await p.createModule(
            shortName.trim(),
            fullName.trim() || shortName.trim(),
            code.trim(),
            prof.trim(),
            category,
          );
          setBusy(false);
          if (createdId && p.screen !== 'chat') {
            p.navigate('chat');
          }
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
