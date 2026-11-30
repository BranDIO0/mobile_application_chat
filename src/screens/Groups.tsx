import { useEffect, useState } from 'react';
import {
  Check,
  ChevronRight,
  CloudDownload,
  Download,
  FileText,
  FolderOpen,
  GraduationCap,
  HardDrive,
  Image,
  Loader2,
  MessageCircle,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { chatApi } from '../api/chatApi';
import { getAccessToken } from '../api/client';
import { CATEGORIES, type FileAtt } from '../data/catalog';
import { MainHeader, SubHeader, TabBar } from '../components/Layout';
import { initials, useAuthContext, useServerState, useUI } from '../context/AppContext';
import { buildCustomGroupRoomName, formatFileSize } from '../utils/roomParser';

export function Catalog() {
  const { modules, joinModule, openModuleMain, canCreateModule, activeSemesterLabel } =
    useServerState();
  const { setModuleModalOpen, setSubgroupModal } = useUI();
  const { mockMode } = useAuthContext();
  const [q, setQ] = useState('');
  const [joiningId, setJoiningId] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();
  const list = modules.filter(
    (m) => !needle || `${m.full} ${m.code} ${m.prof}`.toLowerCase().includes(needle),
  );

  return (
    <>
      <MainHeader title="Modulkatalog" />
      <div className="search-bar" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="search-wrap">
          <Search size={18} />
          <input
            type="search"
            placeholder={`Fach suchen… (${activeSemesterLabel})`}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Fach suchen"
          />
        </div>
        {canCreateModule ? (
          <button
            type="button"
            className="btn-primary md"
            style={{ height: 40, fontSize: 14 }}
            onClick={() => setModuleModalOpen(true)}
          >
            <Plus size={18} /> Neues Modul (Kurs) erstellen
          </button>
        ) : (
          <div className="role-student-hint">
            <GraduationCap size={15} strokeWidth={2.2} style={{ flexShrink: 0 }} />
            <span>
              Studierenden-Ansicht: Du kannst Kursen beitreten &amp; eigene Lerngruppen erstellen
              (Module werden von Dozierenden angelegt).
            </span>
          </div>
        )}
      </div>
      <div className="scrollable">
        {CATEGORIES.map((cat) => {
          const items = list.filter((m) => m.category === cat);
          if (!items.length) return null;
          return (
            <div key={cat}>
              <div className="module-category">{cat}</div>
              {items.map((m) => (
                <div
                  key={m.id}
                  className={`module-item${m.joined ? ' is-joined' : ''}`}
                  onClick={() => {
                    if (m.joined) {
                      openModuleMain(m.id);
                    }
                  }}
                  role={m.joined ? 'button' : undefined}
                  tabIndex={m.joined ? 0 : undefined}
                  title={m.joined ? 'Klicken, um den Hauptkanal im Chat zu öffnen' : undefined}
                >
                  <div className="mod-info">
                    <div className="mod-name">{m.full}</div>
                    <div className="mod-sub">
                      {m.code} · {m.prof}
                      {(mockMode || m.participants > 0) ? ` · ${m.participants} Teiln.` : ''}
                    </div>
                  </div>
                  {m.joined ? (
                    <div
                      style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="btn-to-chat"
                        onClick={() => openModuleMain(m.id)}
                        title="Hauptkanal öffnen"
                      >
                        <Check size={14} strokeWidth={2.6} />
                        <span>Zum Chat</span>
                        <ChevronRight size={14} strokeWidth={2.4} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        title="Untergruppe erstellen"
                        onClick={() => setSubgroupModal(m.id)}
                        style={{ background: 'var(--input)', width: 30, height: 30, borderRadius: 999 }}
                      >
                        <Plus size={16} />
                      </button>
                    </div>
                  ) : (
                      <button
                        type="button"
                        className="join-btn"
                        disabled={joiningId === m.id}
                        onClick={async (e) => {
                          e.stopPropagation();
                          setJoiningId(m.id);
                          await joinModule(m.id);
                          setJoiningId(null);
                        }}
                      >
                        {joiningId === m.id ? 'Beitritt…' : 'Beitreten'}
                      </button>
                  )}
                </div>
              ))}
            </div>
          );
        })}
        {!list.length && <div className="empty-state">Kein Fach gefunden für „{q}“.</div>}
      </div>
      <TabBar active="catalog" />
    </>
  );
}

export function FreeGroup() {
  const { createCustomGroup } = useServerState();
  const { mockMode } = useAuthContext();
  const [name, setName] = useState('');
  const [type, setType] = useState('Freies Projekt');
  const [invitee, setInvitee] = useState('');
  const [chips, setChips] = useState<string[]>(() => (mockMode ? ['abcdit44', 'abcdit09'] : []));
  const [busy, setBusy] = useState(false);

  const canCreate = !!name.trim() && !busy;
  const create = async () => {
    if (!canCreate) return;
    setBusy(true);
    await createCustomGroup(name.trim(), type, chips);
    setBusy(false);
  };
  const addChip = () => {
    const v = invitee.trim().toLowerCase();
    if (v && !chips.includes(v)) setChips([...chips, v]);
    setInvitee('');
  };
  const previewCustomName = buildCustomGroupRoomName(name.trim() || 'Name');

  return (
    <>
      <SubHeader title="Neue Gruppe" backIcon={<X size={24} />}>
        <button className="text-btn" disabled={!canCreate} onClick={create}>
          {busy ? '…' : 'Erstellen'}
        </button>
      </SubHeader>
      <form
        className="form-body"
        style={{ gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <div className="field">
          <label htmlFor="fg-name">Gruppenname *</label>
          <input
            id="fg-name"
            type="text"
            maxLength={22}
            placeholder="z. B. Webtech Team"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={busy}
          />
          <span className="hint">
            Wird als {previewCustomName} ({previewCustomName.length}/30 Zeichen) auf dem Server angelegt
          </span>
        </div>
        <div className="field">
          <label htmlFor="fg-type">Typ</label>
          <select id="fg-type" value={type} onChange={(e) => setType(e.target.value)} disabled={busy}>
            <option>Freies Projekt</option>
            <option>Studiengruppe</option>
            <option>AStA / Hochschulgruppe</option>
          </select>
        </div>
        <div className="panel">
          <div className="panel-title">Mitglieder einladen</div>
          <div className="field">
            <input
              type="text"
              placeholder="Kürzel eingeben + Enter"
              value={invitee}
              onChange={(e) => setInvitee(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addChip();
                }
              }}
              aria-label="Hochschulkürzel einladen"
              disabled={busy}
            />
          </div>
          {chips.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {chips.map((c) => (
                <span key={c} className="chip">
                  {c}
                  <button
                    type="button"
                    aria-label={`${c} entfernen`}
                    onClick={() => setChips(chips.filter((x) => x !== c))}
                  >
                    <X size={14} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
        <button type="submit" className="btn-primary md" disabled={!canCreate}>
          {busy ? 'Erstelle Gruppe…' : 'Gruppe erstellen'}
        </button>
      </form>
    </>
  );
}

export function Invite() {
  const { activeChannel: ch, inviteState, sendInvite, profiles, withdrawInvite, removeMember } =
    useServerState();
  const { userId, displayName, mockMode } = useAuthContext();
  const st = inviteState(ch.id);
  const [user, setUser] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (targetId?: string) => {
    const v = (targetId ?? user).trim().toLowerCase();
    if (!v) return setErr('Bitte ein Kürzel eingeben');
    if (!/^[a-z]{4,6}\w{0,4}$/i.test(v)) return setErr('Ungültiges Kürzel (z. B. jaehit00)');
    if (st.pending.includes(v) || st.members.some((m) => m.id.toLowerCase() === v))
      return setErr(`${v} ist bereits eingeladen oder Mitglied`);
    setBusy(true);
    setErr('');
    const errMsg = await sendInvite(ch.id, v);
    setBusy(false);
    if (errMsg) {
      setErr(errMsg);
    } else {
      setUser('');
    }
  };

  // Registered server users who aren't invited/members yet, filtered by current search/input
  const needle = user.trim().toLowerCase();
  const availableServerUsers = profiles.filter(
    (prof) =>
      prof.userid.toLowerCase() !== userId.toLowerCase() &&
      !st.pending.includes(prof.userid.toLowerCase()) &&
      !st.members.some((m) => m.id.toLowerCase() === prof.userid.toLowerCase()),
  );
  const filteredServerUsers = needle
    ? availableServerUsers.filter((prof) =>
        `${prof.userid} ${prof.nickname} ${prof.fullname}`.toLowerCase().includes(needle),
      )
    : availableServerUsers;

  return (
    <>
      <SubHeader title="Einladen" sub={`${ch.name} (#${ch.chatid})`} />
      <form
        className="form-body"
        style={{ gap: 12 }}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="field">
          <label htmlFor="inv-user">Hochschulkürzel oder Name suchen *</label>
          <input
            id="inv-user"
            className={err ? 'invalid' : ''}
            type="text"
            placeholder="z. B. jaehit00 oder Name filtern…"
            value={user}
            onChange={(e) => {
              setUser(e.target.value);
              setErr('');
            }}
            disabled={busy}
          />
          {err ? (
            <span className="error">{err}</span>
          ) : (
            <span className="hint">Tippe zum Filtern der Liste oder gib das Kürzel direkt ein</span>
          )}
        </div>
        <button type="submit" className="btn-primary md" disabled={busy} style={{ flexShrink: 0 }}>
          {busy ? 'Sende Einladung…' : 'Einladung senden'}
        </button>

        {availableServerUsers.length > 0 && (
          <>
            <div className="sec" style={{ padding: '8px 0 0' }}>
              Registrierte Nutzer auf dem Server ({filteredServerUsers.length}
              {needle ? ` von ${availableServerUsers.length}` : ''})
            </div>
            {filteredServerUsers.length === 0 ? (
              <div className="empty-state" style={{ padding: '8px 0', textAlign: 'left' }}>
                Kein registrierter Nutzer für „{user}“ gefunden.
              </div>
            ) : (
              <div
                className="card-list"
                style={{
                  maxHeight: 260,
                  overflowY: 'auto',
                  flexShrink: 0,
                }}
              >
                {filteredServerUsers.map((prof) => (
                  <div key={prof.hash || prof.userid} className="list-item">
                    <div className="avatar sm navy">{prof.userid[0]!.toUpperCase()}</div>
                    <div className="list-info">
                      <span className="name">
                        {prof.nickname}{' '}
                        <span style={{ fontWeight: 400, color: 'var(--g500)' }}>({prof.userid})</span>
                      </span>
                      <span className="sub">{prof.fullname}</span>
                    </div>
                    <button
                      type="button"
                      className="join-btn"
                      disabled={busy}
                      onClick={() => submit(prof.userid)}
                    >
                      Einladen
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        <div className="sec" style={{ padding: '10px 0 0' }}>
          Einladungen ausstehend
        </div>
        {st.pending.length === 0 ? (
          <div className="empty-state" style={{ padding: 0, textAlign: 'left' }}>
            Keine offenen Einladungen.
          </div>
        ) : (
          <div className="card-list">
            {st.pending.map((u) => (
              <div key={u} className="list-item">
                <div className="avatar sm navy">{u[0]!.toUpperCase()}</div>
                <div className="list-info">
                  <span className="name">{u}</span>
                  <span className="sub">Einladung gesendet</span>
                </div>
                {mockMode && (
                  <button
                    type="button"
                    className="list-action red"
                    onClick={() => withdrawInvite(ch.id, u)}
                  >
                    Zurückziehen
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="sec" style={{ padding: '10px 0 0' }}>
          Aktuelle Mitglieder
        </div>
        <div className="card-list">
          {st.members.map((m) => {
            const self = m.id === 'self';
            return (
              <div key={m.id} className="list-item">
                <div className={`avatar sm${self ? '' : ' navy'}`}>
                  {self ? initials(displayName)[0] : m.id[0]!.toUpperCase()}
                </div>
                <div className="list-info">
                  <span className="name">{self ? `${userId} (Du)` : m.id}</span>
                  <span className="sub">{m.role}</span>
                </div>
                {!self && mockMode && (
                  <button
                    type="button"
                    className="list-action"
                    onClick={() => removeMember(ch.id, m.id)}
                  >
                    Entfernen
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </form>
    </>
  );
}

export function Invitations() {
  const { invitations, respondInvitation, joinRoomById, openChannel } = useServerState();
  const [joinId, setJoinId] = useState('');
  const [joining, setJoining] = useState(false);

  const open = invitations.filter((i) => i.status === 'open');
  const archived = invitations.filter((i) => i.status !== 'open');

  return (
    <>
      <MainHeader title="Einladungen" />
      <div className="scrollable">
        <div style={{ padding: '4px 18px 8px' }}>
          <form
            className="panel"
            style={{ padding: '10px 12px', gap: 8 }}
            onSubmit={async (e) => {
              e.preventDefault();
              const num = Number(joinId.trim());
              if (!joinId.trim() || Number.isNaN(num) || joining) return;
              setJoining(true);
              const ok = await joinRoomById(num);
              setJoining(false);
              if (ok) {
                setJoinId('');
                openChannel(String(num));
              }
            }}
          >
            <div className="panel-title" style={{ fontSize: 13 }}>
              Direkt per Raum-ID beitreten
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="number"
                min={0}
                placeholder="Raum-ID (z. B. 0 oder 12)"
                value={joinId}
                onChange={(e) => setJoinId(e.target.value)}
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: 'var(--input)',
                  border: '1.5px solid var(--input-border)',
                  borderRadius: 10,
                  padding: '6px 12px',
                  fontSize: 14,
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                className="join-btn"
                disabled={!joinId.trim() || joining}
                style={{ borderRadius: 10, padding: '6px 14px' }}
              >
                {joining ? '…' : 'Beitreten'}
              </button>
            </div>
          </form>
        </div>

        <div className="sec" style={{ paddingTop: 2 }}>
          Offen ({open.length})
        </div>
        {open.length === 0 && <div className="empty-state">Keine offenen Einladungen.</div>}
        {open.map((i) => (
          <div key={i.id} className="invite-card">
            <div className="invite-card-body">
              <div className="room-icon">
                <MessageCircle size={20} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="invite-card-room">{i.room}</div>
                <div className="invite-card-from">
                  Von {i.from} · {i.when}
                </div>
              </div>
            </div>
            <div className="invite-card-actions">
              <button className="btn-accept" onClick={() => respondInvitation(i.id, true)}>
                Annehmen
              </button>
              <button className="btn-reject" onClick={() => respondInvitation(i.id, false)}>
                Ablehnen
              </button>
            </div>
          </div>
        ))}
        {archived.length > 0 && (
          <>
            <div className="sec">Archiviert</div>
            {archived.map((i) => (
              <div key={i.id} className="list-item">
                <div className={`avatar sm ${i.status === 'accepted' ? 'green' : 'grey'}`}>
                  {i.status === 'accepted' ? (
                    <Check size={15} strokeWidth={3} />
                  ) : (
                    <X size={15} strokeWidth={3} />
                  )}
                </div>
                <div className="list-info">
                  <span className="name">{i.room}</span>
                  <span className="sub">
                    {i.status === 'accepted' ? 'Angenommen' : 'Abgelehnt'} · {i.when}
                  </span>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
      <TabBar active="invitations" />
    </>
  );
}

export function FileView() {
  const { openFileState, toast } = useUI();
  const { token, serverMode } = useAuthContext();
  const {
    channel,
    moduleOf,
    loadMediaFromCache,
    cacheMediaOnDemand,
    isMediaCachedLocally,
    isOffline,
  } = useServerState();
  const { file, sharedBy, channelId } = openFileState;
  const ch = channel(channelId);
  const mod = moduleOf(ch);
  const isImg = file.kind === 'img';
  const ext = file.name.split('.').pop()?.toUpperCase();
  const cachedLocally = isMediaCachedLocally(file, channelId);

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() =>
    file.url && file.url.startsWith('data:') ? file.url : null,
  );
  const [loadingOnDemand, setLoadingOnDemand] = useState<boolean>(false);
  const [fromLocalCache, setFromLocalCache] = useState<boolean>(() =>
    Boolean(file.url && file.url.startsWith('data:')),
  );

  // Build the targeted getphoto / getfile endpoint URL (AC 4)
  const serverMediaUrl =
    file.photoid && token
      ? chatApi.photoUrl(file.photoid, token)
      : file.fileid && token
        ? chatApi.fileUrl(file.fileid, token)
        : file.url && file.url !== '#'
          ? file.url
          : undefined;

  // AC 4: On-demand loading when opening FileView (check LRU cache first, otherwise fetch via getphoto/getfile)
  useEffect(() => {
    let cancelled = false;

    const loadOnDemand = async () => {
      if (file.url && file.url.startsWith('data:')) {
        setResolvedUrl(file.url);
        setFromLocalCache(true);
        await cacheMediaOnDemand(file, channelId, file.url);
        return;
      }

      // 1. Check IndexedDB media_blobs LRU cache first
      const cachedDataUrl = await loadMediaFromCache(file, channelId);
      if (cancelled) return;
      if (cachedDataUrl) {
        setResolvedUrl(cachedDataUrl);
        setFromLocalCache(true);
        return;
      }

      if (!serverMediaUrl || isOffline) {
        setResolvedUrl(null);
        setFromLocalCache(false);
        return;
      }

      // 2. Fetch on-demand from server via getphoto / getfile and store in LRU cache
      setLoadingOnDemand(true);
      try {
        const headers: Record<string, string> = {};
        if (serverMode === 'live') {
          const accessTok = getAccessToken();
          if (accessTok) headers['X-Access-Token'] = accessTok;
        }
        const res = await fetch(serverMediaUrl, { headers, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Invalid blob'));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        if (cancelled) return;
        setResolvedUrl(dataUrl);
        setFromLocalCache(true);
        await cacheMediaOnDemand(file, channelId, dataUrl);
      } catch {
        if (!cancelled) {
          // Fallback to direct URL if fetch/blob conversion isn't possible
          setResolvedUrl(serverMediaUrl);
          setFromLocalCache(false);
        }
      } finally {
        if (!cancelled) {
          setLoadingOnDemand(false);
        }
      }
    };

    void loadOnDemand();
    return () => {
      cancelled = true;
    };
  }, [file, channelId, serverMediaUrl, isOffline, serverMode, loadMediaFromCache, cacheMediaOnDemand]);

  const download = async () => {
    const targetUrl = resolvedUrl ?? serverMediaUrl;
    if (targetUrl && targetUrl !== '#') {
      if (!fromLocalCache && targetUrl.startsWith('data:')) {
        await cacheMediaOnDemand(file, channelId, targetUrl);
      }
      const a = document.createElement('a');
      a.href = targetUrl;
      a.download = file.name;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
      toast(`${file.name} heruntergeladen (${isImg ? 'getphoto' : 'getfile'})`);
    } else if (isOffline) {
      toast('Offline: Datei nicht im lokalen Cache – bitte online erneut versuchen');
    } else {
      toast(`${file.name} heruntergeladen`);
    }
  };

  return (
    <>
      <SubHeader title={file.name}>
        <button
          className="icon-btn"
          aria-label="Herunterladen"
          onClick={() => void download()}
          disabled={loadingOnDemand}
        >
          <Download size={22} />
        </button>
      </SubHeader>
      <div className="file-preview">
        {loadingOnDemand ? (
          <div className="file-ondemand-loader">
            <Loader2 size={32} className="spin-icon" />
            <strong>Lade {isImg ? 'Foto (getphoto)' : 'Datei (getfile)'} vom Server…</strong>
            <span>On-Demand-Abruf · Wird im LRU-Medien-Cache abgelegt</span>
          </div>
        ) : isImg && resolvedUrl && resolvedUrl !== '#' ? (
          <img
            src={resolvedUrl}
            alt={file.name}
            style={{
              maxWidth: '85%',
              maxHeight: 220,
              borderRadius: 'var(--r-lg)',
              boxShadow: 'var(--shadow-md)',
              border: '2px solid var(--line)',
              objectFit: 'contain',
              background: 'var(--surface)',
            }}
          />
        ) : (
          <div className="file-thumb">
            <div
              className="file-thumb-top"
              style={{ background: isImg ? 'var(--navy)' : 'var(--red)' }}
            >
              {isImg ? <Image size={40} strokeWidth={1.6} /> : <FileText size={40} strokeWidth={1.6} />}
            </div>
            <div className="file-thumb-lines">
              <div />
              <div style={{ width: '75%' }} />
              <div style={{ width: '55%' }} />
            </div>
          </div>
        )}
        <div className="file-meta">{file.name}</div>
        <div className="file-size">
          {file.size} · {ext === 'JPG' ? 'JPEG' : ext} · {file.timestamp || '29.10.2026'}
        </div>
        <div className={`file-cache-status ${cachedLocally || fromLocalCache ? 'cached' : 'remote'}`}>
          {cachedLocally || fromLocalCache ? (
            <>
              <Check size={13} strokeWidth={2.6} />
              <span>Lokal im LRU-Medien-Cache verfügbar</span>
            </>
          ) : (
            <>
              <CloudDownload size={13} strokeWidth={2.4} />
              <span>On-Demand via {isImg ? 'getphoto' : 'getfile'}</span>
            </>
          )}
        </div>
      </div>
      <div className="file-sharer">
        Geteilt von {sharedBy}
        {ch ? ` · ${ch.name}` : ''}
        {mod ? ` · ${mod.short}` : ''}
      </div>
      <div className="file-actions">
        <button className="btn-primary md" onClick={() => void download()} disabled={loadingOnDemand}>
          <Download size={18} /> Herunterladen
        </button>
        <button
          className="btn-secondary"
          onClick={() => toast('Link in die Zwischenablage kopiert')}
        >
          <Share2 size={18} /> Teilen
        </button>
      </div>
    </>
  );
}

interface RoomAttachmentItem {
  msgId: string;
  file: FileAtt;
  senderLabel: string;
  timeLabel: string;
  caption?: string;
}

/**
 * AC 3 & AC 4: Per-room overview of all shared photos & documents ("Dateien & Medien"),
 * reachable via the chat header. Separated into Photos/Media and Documents/Files,
 * sorted newest first, showing sender, timestamp, and local cache vs. on-demand status.
 */
export function RoomMedia() {
  const { openFile } = useUI();
  const {
    activeChannel: ch,
    moduleOf,
    isMediaCachedLocally,
    mediaCacheStats,
    clearOldMediaCache,
  } = useServerState();
  const mod = moduleOf(ch);
  const [activeTab, setActiveTab] = useState<'photos' | 'docs'>('photos');

  // Extract all attachments from room messages, sorted newest first (reverse message order)
  const allAttachments: RoomAttachmentItem[] = ch.messages
    .filter((m): m is typeof m & { file: FileAtt } => Boolean(m.file))
    .map((m) => ({
      msgId: m.id,
      file: m.file,
      senderLabel: m.from === 'self' ? 'Du' : m.from,
      timeLabel: m.file.timestamp || m.time,
      caption: m.text,
    }))
    .reverse();

  const photos = allAttachments.filter((a) => a.file.kind === 'img');
  const docs = allAttachments.filter((a) => a.file.kind !== 'img');
  const displayed = activeTab === 'photos' ? photos : docs;

  return (
    <>
      <SubHeader
        tone="chat"
        title="Dateien & Medien"
        sub={`${ch.name}${mod ? ` · ${mod.short}` : ''} · ${allAttachments.length} Einträge`}
      />

      <div className="media-tab-bar">
        <button
          type="button"
          className={`media-tab-btn${activeTab === 'photos' ? ' active' : ''}`}
          onClick={() => setActiveTab('photos')}
        >
          <Image size={16} strokeWidth={2.2} />
          <span>Fotos & Medien</span>
          <span className="media-tab-count">{photos.length}</span>
        </button>
        <button
          type="button"
          className={`media-tab-btn${activeTab === 'docs' ? ' active' : ''}`}
          onClick={() => setActiveTab('docs')}
        >
          <FileText size={16} strokeWidth={2.2} />
          <span>Dokumente</span>
          <span className="media-tab-count">{docs.length}</span>
        </button>
      </div>

      <div className="scrollable" style={{ padding: '12px 16px 20px' }}>
        {displayed.length === 0 ? (
          <div className="media-empty-box">
            <FolderOpen size={34} strokeWidth={1.6} />
            <strong>
              {activeTab === 'photos'
                ? 'Noch keine Fotos in diesem Raum'
                : 'Noch keine Dokumente in diesem Raum'}
            </strong>
            <span>
              {activeTab === 'photos'
                ? 'Aufgenommene Kamera-Fotos und geteilte Bilder erscheinen automatisch hier.'
                : 'Geteilte PDFs, Übungsblätter und Vorlesungsunterlagen erscheinen hier.'}
            </span>
          </div>
        ) : activeTab === 'photos' ? (
          <div className="media-photo-grid">
            {photos.map((item) => {
              const cached = isMediaCachedLocally(item.file, ch.id);
              const hasInlinePreview = Boolean(
                cached || (item.file.url && item.file.url.startsWith('data:')),
              );
              return (
                <button
                  key={`${item.msgId}-${item.file.name}`}
                  type="button"
                  className="media-photo-card"
                  onClick={() =>
                    openFile(
                      item.file,
                      item.senderLabel === 'Du' ? 'dir' : item.senderLabel,
                      ch.id,
                    )
                  }
                >
                  <div className="media-photo-thumb">
                    {hasInlinePreview && item.file.url ? (
                      <img src={item.file.url} alt={item.file.name} loading="lazy" />
                    ) : (
                      <div className="media-photo-placeholder">
                        <Image size={26} strokeWidth={1.8} />
                        <span className="on-demand-tag">
                          <CloudDownload size={12} />
                          <span>On-Demand</span>
                        </span>
                      </div>
                    )}
                    <span className={`media-cache-pill ${cached ? 'cached' : 'remote'}`}>
                      {cached ? (
                        <>
                          <Check size={10} strokeWidth={2.8} />
                          <span>Lokal</span>
                        </>
                      ) : (
                        <>
                          <CloudDownload size={10} strokeWidth={2.4} />
                          <span>getphoto</span>
                        </>
                      )}
                    </span>
                  </div>
                  <div className="media-photo-info">
                    <div className="media-item-title">{item.file.name}</div>
                    <div className="media-item-meta">
                      <span>{item.senderLabel}</span>
                      <span>·</span>
                      <span>{item.timeLabel}</span>
                    </div>
                    <div className="media-item-size">{item.file.size}</div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="card-list">
            {docs.map((item) => {
              const cached = isMediaCachedLocally(item.file, ch.id);
              return (
                <button
                  key={`${item.msgId}-${item.file.name}`}
                  type="button"
                  className="list-item media-doc-row"
                  onClick={() =>
                    openFile(
                      item.file,
                      item.senderLabel === 'Du' ? 'dir' : item.senderLabel,
                      ch.id,
                    )
                  }
                >
                  <div className="media-doc-icon">
                    <FileText size={20} strokeWidth={2} />
                  </div>
                  <div className="list-info">
                    <span className="name">{item.file.name}</span>
                    <span className="sub">
                      Von {item.senderLabel} · {item.timeLabel} · {item.file.size}
                    </span>
                  </div>
                  <span
                    className={`media-doc-badge ${cached ? 'cached' : 'remote'}`}
                    title={
                      cached
                        ? 'Bereits lokal im Medien-Cache gespeichert'
                        : 'Wird erst beim Öffnen via getfile geladen (On-Demand)'
                    }
                  >
                    {cached ? (
                      <>
                        <Check size={12} strokeWidth={2.6} />
                        <span>Lokal</span>
                      </>
                    ) : (
                      <>
                        <CloudDownload size={13} strokeWidth={2.3} />
                        <span>Laden</span>
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Storage hygiene card for older images (WhatsApp / Telegram LRU & TTL concept) */}
        <div className="media-storage-card">
          <div className="media-storage-head">
            <HardDrive size={17} strokeWidth={2.2} />
            <div className="media-storage-titles">
              <strong>Lokaler Medien-Speicher (Auto-Bereinigung)</strong>
              <span>
                {mediaCacheStats.count} von max. {mediaCacheStats.maxItems} Dateien lokal gecacht (
                {formatFileSize(mediaCacheStats.totalBytes)} / 15 MB · TTL: 14 Tage)
              </span>
            </div>
          </div>
          <p className="media-storage-desc">
            Ältere Bilder werden wie bei WhatsApp/Telegram automatisch aus dem Gerätespeicher
            entfernt und erst bei Bedarf erneut über <code>getphoto</code> / <code>getfile</code>{' '}
            geladen.
          </p>
          {mediaCacheStats.count > 0 && (
            <button
              type="button"
              className="media-storage-clear-btn"
              onClick={() => void clearOldMediaCache(0)}
            >
              <Trash2 size={14} />
              <span>Lokalen Medien-Cache jetzt freigeben ({mediaCacheStats.count})</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
