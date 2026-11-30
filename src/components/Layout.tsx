import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  BatteryFull,
  Bell,
  Camera,
  Check,
  CheckCheck,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Clock,
  FileText,
  Image,
  LibraryBig,
  Loader2,
  Mail,
  MessagesCircle,
  Paperclip,
  Pin,
  PinOff,
  RotateCcw,
  SendHorizontal,
  Signal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { Channel, Msg, ScreenId } from '../data/catalog';
import { useAuthContext, useServerState, useUI } from '../context/AppContext';
import { formatFileSize } from '../utils/roomParser';
import { CameraModal, type CapturedPhoto } from './CameraModal';

export const LOGO_SRC = '/assets/hey-logo.png';

export function StatusBar({ chat = false }: { chat?: boolean } = {}) {
  const { isOffline, toggleSimulatedOffline } = useServerState();

  return (
    <div className={`sbar${chat ? ' chat-status-bar' : ''}`}>
      <span>9:41</span>
      <span className="sbar-icons">
        <Signal size={16} strokeWidth={2.6} aria-hidden />
        <button
          type="button"
          className={`sbar-wifi-btn${isOffline ? ' offline' : ''}`}
          onClick={toggleSimulatedOffline}
          title={
            isOffline
              ? 'Offline-Simulation aktiv (Klicken zum Wiederverbinden)'
              : 'Online (Klicken, um Offline-Modus zu simulieren)'
          }
          aria-label={isOffline ? 'Offline-Modus ausschalten' : 'Offline-Modus simulieren'}
        >
          {isOffline ? (
            <>
              <WifiOff size={15} strokeWidth={2.6} />
              <span>OFFLINE</span>
            </>
          ) : (
            <Wifi size={16} strokeWidth={2.6} />
          )}
        </button>
        <BatteryFull size={22} strokeWidth={2} aria-hidden />
      </span>
    </div>
  );
}

/** AC 4 & AP 6: Visible outage, backoff & outbox queue banner. */
export function ConnectionBanner() {
  const { token } = useAuthContext();
  const {
    hasConnectionOutage,
    isOffline,
    simulatedOffline,
    consecutivePollErrors,
    nextRetryDelayMs,
    retryConnectionNow,
    isSyncing,
    outboxQueue,
    flushingOutbox,
  } = useServerState();

  if (!token) return null;

  const queuedCount = outboxQueue.length;
  if (!hasConnectionOutage && !flushingOutbox && queuedCount === 0) return null;

  const retrySec = Math.round(nextRetryDelayMs / 1000);

  if (!hasConnectionOutage && (flushingOutbox || queuedCount > 0)) {
    return (
      <div className="connection-banner syncing" role="status" aria-live="polite">
        <Loader2 size={16} strokeWidth={2.4} className="spin-icon" style={{ flexShrink: 0 }} />
        <div className="connection-banner-text">
          <strong>Verbindung wiederhergestellt · Synchronisiere…</strong>
          <span>
            {queuedCount === 1
              ? '1 Nachricht aus der Warteschleife wird gesendet'
              : `${queuedCount} Nachrichten aus der Warteschleife werden gesendet`}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="connection-banner" role="alert" aria-live="assertive">
      <WifiOff size={16} strokeWidth={2.4} style={{ flexShrink: 0 }} />
      <div className="connection-banner-text">
        <strong>
          {isOffline ? 'Keine Internetverbindung (Offline-Modus)' : 'Server-Verbindung gestört'}
        </strong>
        <span>
          {isOffline
            ? queuedCount > 0
              ? `${queuedCount} Nachricht(en) in Schleife · Versand folgt automatisch bei Verbindung`
              : 'Du kannst weiter Nachrichten schreiben (werden in Schleife gespeichert).'
            : `${consecutivePollErrors}× fehlgeschlagen · Nächster Versuch in ${retrySec}s (Backoff)`}
        </span>
      </div>
      <button
        type="button"
        className="connection-banner-btn"
        onClick={() => void retryConnectionNow()}
        disabled={isSyncing}
      >
        <RotateCcw size={13} strokeWidth={2.4} className={isSyncing ? 'spin-icon' : undefined} />
        <span>{simulatedOffline ? 'Online gehen' : 'Jetzt prüfen'}</span>
      </button>
    </div>
  );
}

export function BackBtn({ onClick, icon }: { onClick?: () => void; icon?: ReactNode }) {
  const { back } = useUI();
  return (
    <button
      className="icon-btn"
      aria-label="Zurück zum vorherigen Bildschirm"
      onClick={onClick ?? back}
    >
      {icon ?? <ChevronLeft size={26} strokeWidth={2.2} />}
    </button>
  );
}

/** Large title header used on tab-root screens (matches the "Chats" wireframe). */
export function MainHeader({ title }: { title: string }) {
  const { navigate, stack } = useUI();
  const { displayName } = useAuthContext();
  return (
    <>
      <StatusBar />
      <div className="main-header">
        {stack.length > 1 && <BackBtn />}
        <h1>{title}</h1>
        <button
          className="avatar"
          aria-label={`Profil von ${displayName.trim()}`}
          onClick={() => navigate('profile')}
        >
          {displayName.trim()[0]?.toUpperCase() ?? 'A'}
        </button>
      </div>
      <ConnectionBanner />
    </>
  );
}

export function SubHeader({
  title,
  sub,
  back = true,
  backIcon,
  tone = 'default',
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  back?: boolean;
  backIcon?: ReactNode;
  tone?: 'default' | 'chat';
  children?: ReactNode;
}) {
  return (
    <>
      <StatusBar chat={tone === 'chat'} />
      <div className={`sub-header${tone === 'chat' ? ' chat-header' : ''}`} style={back ? undefined : { paddingLeft: 18 }}>
        {back && <BackBtn icon={backIcon} />}
        <div className="titles">
          <div className="title">{title}</div>
          {sub && <div className="sub">{sub}</div>}
        </div>
        {children}
      </div>
      <ConnectionBanner />
    </>
  );
}

/** Makes a non-button element keyboard- and click-accessible. */
export function clickable(onClick: () => void) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    onClick,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClick();
      }
    },
  };
}

const TABS = [
  { id: 'chats', Icon: MessagesCircle, label: 'Chats', shortLabel: 'Chats' },
  { id: 'catalog', Icon: LibraryBig, label: 'Modulkatalog', shortLabel: 'Katalog' },
  { id: 'invitations', Icon: Mail, label: 'Einladungen', shortLabel: 'Einladungen' },
  { id: 'notifications', Icon: Bell, label: 'Benachrichtigungen', shortLabel: 'Infos' },
] as const satisfies readonly { id: ScreenId; Icon: unknown; label: string; shortLabel: string }[];

/** Footer with optional visible text labels based on accessibility setting */
export function TabBar({ active }: { active: ScreenId }) {
  const { tab, settings } = useUI();
  const { invitations, notifs } = useServerState();
  const open = invitations.filter((i) => i.status === 'open').length;
  const unread = notifs.some((n) => n.unread);
  const showLabels = settings.showTabLabels;

  return (
    <nav className={`tab-bar${showLabels ? ' with-labels' : ''}`} aria-label="Hauptnavigation">
      {TABS.map(({ id, Icon, label, shortLabel }) => {
        const on = id === active;
        return (
          <button
            key={id}
            type="button"
            className={`tab${on ? ' active' : ''}`}
            onClick={() => tab(id)}
            aria-label={label}
            aria-current={on ? 'page' : undefined}
          >
            <Icon size={showLabels ? 22 : 28} strokeWidth={on ? 2.3 : 1.8} />
            {showLabels && <span className="tab-label">{shortLabel}</span>}
            {id === 'invitations' && open > 0 && <span className="tab-badge">{open}</span>}
            {id === 'notifications' && unread && <span className="tab-dot" />}
          </button>
        );
      })}
    </nav>
  );
}

function MessageStatusBadge({
  msg,
  channelId,
  onRetry,
}: {
  msg: Msg;
  channelId: string;
  onRetry: (chId: string, msgId: string) => void;
}) {
  if (msg.from !== 'self') return null;
  const status = msg.deliveryStatus ?? 'synced';

  switch (status) {
    case 'sending':
      return (
        <span className="msg-status sending" title="Wird gesendet…" aria-label="Wird gesendet">
          <Loader2 size={13} strokeWidth={2.4} className="spin-icon" />
          <span>Senden…</span>
        </span>
      );
    case 'queued':
      return (
        <span
          className="msg-status queued"
          title="In der Warteschleife (wird gesendet, sobald Verbindung besteht)"
          aria-label="In der Warteschleife"
        >
          <Clock size={13} strokeWidth={2.3} />
          <span>In Schleife</span>
        </span>
      );
    case 'sent':
      return (
        <span className="msg-status sent" title="Versendet (warte auf Synchronisation)" aria-label="Versendet">
          <Check size={14} strokeWidth={2.5} />
        </span>
      );
    case 'failed':
      return (
        <button
          type="button"
          className="msg-status failed"
          title="Senden fehlgeschlagen – Tippen zum Wiederholen"
          aria-label="Senden fehlgeschlagen, erneut senden"
          onClick={() => onRetry(channelId, msg.id)}
        >
          <AlertCircle size={13} strokeWidth={2.4} />
          <span>Fehler · Erneut</span>
          <RotateCcw size={12} strokeWidth={2.4} />
        </button>
      );
    case 'synced':
    default:
      return (
        <span
          className="msg-status synced"
          title="Empfangen & vom Server bestätigt"
          aria-label="Empfangen und bestätigt"
        >
          <CheckCheck size={14} strokeWidth={2.4} />
        </span>
      );
  }
}

const LONG_PRESS_MS = 450;

function jumpToChatMessage(msgId: string) {
  const el = document.getElementById(`msg-${msgId}`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('jump-highlight');
  // Force reflow so repeated clicks re-trigger the highlight animation
  void el.offsetWidth;
  el.classList.add('jump-highlight');
  window.setTimeout(() => {
    el.classList.remove('jump-highlight');
  }, 1500);
}

/**
 * AC 3 & AC 4: Compact pinned important messages bar below the chat header.
 * Clicking jumps to the message or expands the full list of important messages in the room,
 * allowing any user in the room to unpin/remove important messages.
 */
export function PinnedMessagesBar({ channel }: { channel: Channel }) {
  const { toggleMessageImportant } = useServerState();
  const [expanded, setExpanded] = useState(false);

  const importantMsgs = channel.messages.filter((m) => Boolean(m.important));
  if (importantMsgs.length === 0) return null;

  const latest = importantMsgs[importantMsgs.length - 1]!;
  const latestSender = latest.from === 'self' ? 'Du' : latest.from;
  const latestSummary = latest.text || (latest.file ? `📎 ${latest.file.name}` : 'Wichtige Nachricht');

  return (
    <div className="pinned-bar-wrap">
      <div className="pinned-bar-row">
        <button
          type="button"
          className="pinned-bar-main"
          onClick={() => {
            if (importantMsgs.length === 1) {
              jumpToChatMessage(latest.id);
            } else {
              setExpanded((v) => !v);
            }
          }}
          title={
            importantMsgs.length === 1
              ? 'Zur wichtigen Nachricht springen'
              : 'Alle wichtigen Nachrichten anzeigen'
          }
        >
          <span className="pinned-bar-icon">
            <Pin size={14} strokeWidth={2.5} />
          </span>
          <span className="pinned-bar-content">
            <span className="pinned-bar-title">
              Wichtige Nachricht{importantMsgs.length > 1 ? `en (${importantMsgs.length})` : ''} ·{' '}
              {latestSender}
            </span>
            <span className="pinned-bar-preview">{latestSummary}</span>
          </span>
        </button>

        {importantMsgs.length > 1 ? (
          <button
            type="button"
            className="pinned-bar-toggle-btn"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Liste einklappen' : 'Alle wichtigen Nachrichten anzeigen'}
          >
            <span>{expanded ? 'Schließen' : `Alle (${importantMsgs.length})`}</span>
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        ) : (
          !channel.archived && (
            <button
              type="button"
              className="pinned-bar-unpin-btn"
              title="Wichtig-Markierung entfernen"
              aria-label="Wichtig-Markierung entfernen"
              onClick={() => void toggleMessageImportant(channel.id, latest.id, false)}
            >
              <PinOff size={14} strokeWidth={2.3} />
            </button>
          )
        )}
      </div>

      {expanded && (
        <div className="pinned-list-dropdown" role="region" aria-label="Alle wichtigen Nachrichten">
          {[...importantMsgs].reverse().map((m) => {
            const sender = m.from === 'self' ? 'Du' : m.from;
            const summary = m.text || (m.file ? `📎 ${m.file.name}` : 'Wichtige Nachricht');
            return (
              <div key={m.id} className="pinned-list-item">
                <button
                  type="button"
                  className="pinned-list-jump"
                  onClick={() => {
                    setExpanded(false);
                    jumpToChatMessage(m.id);
                  }}
                >
                  <div className="pinned-list-meta">
                    <strong>{sender}</strong>
                    <span>· {m.time}</span>
                  </div>
                  <div className="pinned-list-text">{summary}</div>
                </button>
                {!channel.archived && (
                  <button
                    type="button"
                    className="pinned-list-remove"
                    title="Aus wichtigen Nachrichten entfernen"
                    aria-label={`Wichtige Nachricht von ${sender} entfernen`}
                    onClick={() => void toggleMessageImportant(channel.id, m.id, false)}
                  >
                    <PinOff size={14} strokeWidth={2.3} />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ChatArea({ channel, dateLabel = 'Heute' }: { channel: Channel; dateLabel?: string }) {
  const { openFile, typing } = useUI();
  const { retryMessage, toggleMessageImportant } = useServerState();
  const ref = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);
  const lastLongPressAtRef = useRef<number>(0);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const [actionMsgId, setActionMsgId] = useState<string | null>(null);
  const isTyping = typing === channel.id;

  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [channel.messages.length, channel.id, isTyping]);

  const clearLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  };

  const startLongPress = (msgId: string) => {
    if (channel.archived) return;
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
    }
    longPressTriggeredRef.current = false;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      lastLongPressAtRef.current = Date.now();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(15);
        } catch {
          // ignore vibration permission errors
        }
      }
      setActionMsgId((prev) => (prev === msgId ? null : msgId));
    }, LONG_PRESS_MS);
  };

  useEffect(() => () => clearLongPress(), []);

  return (
    <div
      className="chat-area"
      ref={ref}
      role="log"
      aria-live="polite"
      aria-label={`Nachrichten in ${channel.name}`}
      style={channel.archived ? { background: '#f9fafb' } : undefined}
      onClick={() => {
        if (Date.now() - lastLongPressAtRef.current < 450) return;
        if (actionMsgId) setActionMsgId(null);
      }}
    >
      {channel.messages.length === 0 ? (
        <div className="empty-chat">
          <MessagesCircle size={34} strokeWidth={1.6} />
          <div>
            Noch keine Nachrichten in <strong>{channel.name}</strong>.<br />
            Schreib die erste!
          </div>
        </div>
      ) : (
        <div className="date-divider">{dateLabel}</div>
      )}
      {channel.messages.map((m) => {
        const self = m.from === 'self';
        const statusCls = self && m.deliveryStatus ? ` status-${m.deliveryStatus}` : '';
        const impCls = m.important ? ' is-important' : '';
        const isActionOpen = actionMsgId === m.id;

        return (
          <div
            key={m.id}
            id={`msg-${m.id}`}
            className={`msg ${self ? 'self' : 'other'}${statusCls}${impCls}`}
            onTouchStart={(e) => {
              if (channel.archived) return;
              const t = e.touches[0];
              if (t) {
                touchStartPosRef.current = { x: t.clientX, y: t.clientY };
              }
              startLongPress(m.id);
            }}
            onTouchMove={(e) => {
              if (!touchStartPosRef.current) return;
              const t = e.touches[0];
              if (!t) return;
              const dx = Math.abs(t.clientX - touchStartPosRef.current.x);
              const dy = Math.abs(t.clientY - touchStartPosRef.current.y);
              if (dx > 12 || dy > 12) {
                clearLongPress();
              }
            }}
            onTouchEnd={(e) => {
              clearLongPress();
              if (longPressTriggeredRef.current) {
                e.preventDefault();
              }
            }}
            onTouchCancel={clearLongPress}
            onPointerDown={(e) => {
              if (e.pointerType === 'touch') return;
              startLongPress(m.id);
            }}
            onPointerUp={(e) => {
              if (e.pointerType === 'touch') return;
              clearLongPress();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === 'touch') return;
              clearLongPress();
            }}
            onPointerCancel={(e) => {
              if (e.pointerType === 'touch') return;
              clearLongPress();
            }}
            onContextMenu={(e) => {
              if (channel.archived) return;
              e.preventDefault();
              clearLongPress();
              if (Date.now() - lastLongPressAtRef.current < 500) return;
              setActionMsgId((prev) => (prev === m.id ? null : m.id));
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="msg-meta">
              {m.dozent && <span className="badge-dozent">Dozent</span>}
              {m.important && (
                <span className="badge-important" title="Als wichtig markierte Nachricht">
                  <Pin size={10} strokeWidth={2.6} />
                  <span>Wichtig</span>
                </span>
              )}
              <span>
                {self ? 'Du' : m.from} · {m.time}
              </span>
              {self && (
                <MessageStatusBadge msg={m} channelId={channel.id} onRetry={retryMessage} />
              )}
            </div>
            {m.text && (
              <div
                className="msg-bubble"
                title={
                  channel.archived
                    ? undefined
                    : 'Gedrückt halten (oder Rechtsklick), um als „Wichtig“ zu markieren'
                }
              >
                {m.text}
              </div>
            )}
            {m.file && (
              <button
                className="msg-file"
                onClick={() => {
                  if (longPressTriggeredRef.current) {
                    longPressTriggeredRef.current = false;
                    return;
                  }
                  openFile(m.file!, self ? 'dir' : m.from, channel.id);
                }}
              >
                <span className="msg-file-icon">
                  {m.file.kind === 'img' ? <Image size={18} /> : <FileText size={18} />}
                </span>
                <span style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                  <span className="fname">{m.file.name}</span>
                  <span className="fsize">
                    {m.file.size}
                    {m.file.kind === 'img' && !self ? ' · Tippen zum Öffnen' : ''}
                  </span>
                </span>
              </button>
            )}
            {isActionOpen && !channel.archived && (
              <div className="msg-longpress-popover" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className={`msg-pin-action-btn${m.important ? ' unpin' : ''}`}
                  onClick={() => {
                    void toggleMessageImportant(channel.id, m.id);
                    setActionMsgId(null);
                  }}
                >
                  {m.important ? (
                    <>
                      <PinOff size={14} strokeWidth={2.4} />
                      <span>Wichtig-Markierung entfernen</span>
                    </>
                  ) : (
                    <>
                      <Pin size={14} strokeWidth={2.4} />
                      <span>Als „Wichtig“ markieren</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        );
      })}
      {isTyping && (
        <div className="msg other">
          <div className="msg-bubble typing" aria-label="schreibt…">
            <span />
            <span />
            <span />
          </div>
        </div>
      )}
    </div>
  );
}

export function InputBar({ channel }: { channel: Channel }) {
  const { sendMessage, attachFile, getDraft, setDraft } = useServerState();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [galleryPhotoPreview, setGalleryPhotoPreview] = useState<CapturedPhoto | null>(null);
  const [sendAsImportant, setSendAsImportant] = useState(false);
  const text = getDraft(channel.id);

  if (channel.archived) {
    return (
      <div className="input-bar disabled">
        <button className="round-btn ghost" disabled aria-label="Kamera">
          <Camera size={20} />
        </button>
        <button className="round-btn ghost" disabled aria-label="Datei anhängen">
          <Paperclip size={20} />
        </button>
        <input type="text" placeholder="Schreiben nicht möglich (archiviert)" disabled />
        <button className="round-btn solid" disabled aria-label="Senden">
          <SendHorizontal size={18} />
        </button>
      </div>
    );
  }

  const send = () => {
    if (!text.trim()) return;
    const toSend = text.trim();
    const isImp = sendAsImportant;
    setDraft(channel.id, '');
    setSendAsImportant(false);
    void sendMessage(channel.id, toSend, isImp);
  };

  return (
    <>
      <form
        className="input-bar"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,.pdf,.doc,.docx,.txt,.zip"
          style={{ display: 'none' }}
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            // AC 1: For image files, open the preview modal first so the user can inspect, add a caption, or discard
            if (f.type.startsWith('image/')) {
              const reader = new FileReader();
              reader.onload = () => {
                setGalleryPhotoPreview({
                  file: f,
                  previewUrl: typeof reader.result === 'string' ? reader.result : '',
                  sizeLabel: formatFileSize(f.size),
                });
              };
              reader.readAsDataURL(f);
            } else {
              void attachFile(channel.id, f);
            }
          }}
        />
        <button
          type="button"
          className="round-btn ghost"
          aria-label="Kamera öffnen"
          title="Foto direkt mit Kamera aufnehmen"
          onClick={() => setCameraOpen(true)}
        >
          <Camera size={20} />
        </button>
        <button
          type="button"
          className="round-btn ghost"
          aria-label="Datei anhängen"
          title="Datei oder Bild aus Galerie anhängen"
          onClick={() => fileInputRef.current?.click()}
        >
          <Paperclip size={20} />
        </button>
        <button
          type="button"
          className={`round-btn ghost pin-toggle-btn${sendAsImportant ? ' active' : ''}`}
          aria-label={sendAsImportant ? 'Als wichtig senden aktiv' : 'Als wichtig markieren'}
          aria-pressed={sendAsImportant}
          title={
            sendAsImportant
              ? 'Wird als wichtige Nachricht gesendet (Klicken zum Deaktivieren)'
              : 'Nachricht direkt als „Wichtig“ senden'
          }
          onClick={() => setSendAsImportant((v) => !v)}
        >
          <Pin size={18} />
        </button>
        <input
          type="text"
          placeholder={sendAsImportant ? 'Wichtige Nachricht schreiben…' : 'Nachricht schreiben…'}
          value={text}
          onChange={(e) => setDraft(channel.id, e.target.value)}
          aria-label="Nachricht"
        />
        <button type="submit" className="round-btn solid" aria-label="Senden">
          <SendHorizontal size={18} />
        </button>
      </form>
      {(cameraOpen || galleryPhotoPreview) && (
        <CameraModal
          channelName={channel.name}
          initialCaptured={galleryPhotoPreview}
          onClose={() => {
            setCameraOpen(false);
            setGalleryPhotoPreview(null);
          }}
          onSendPhoto={async (file, captionText) => {
            await attachFile(channel.id, file, captionText);
          }}
        />
      )}
    </>
  );
}
