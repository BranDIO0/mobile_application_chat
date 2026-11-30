import { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  Eye,
  EyeOff,
  GraduationCap,
  HardDrive,
  LogOut,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { formatError } from '../api/client';
import { MainHeader, SubHeader, TabBar, clickable } from '../components/Layout';
import { useAuthContext, useServerState, useUI } from '../context/AppContext';
import type { UserRole } from '../hooks/useAuth';
import { formatFileSize } from '../utils/roomParser';
import {
  DEFAULT_SEMESTER_CONFIG,
  MONTH_NAMES_DE,
  computeSemesterCodeForDate,
  formatSemesterLabel,
} from '../utils/semesterConfig';

function LogoutButton({ className, showIcon = false }: { className: string; showIcon?: boolean }) {
  const { logout } = useAuthContext();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (open) element?.showModal();
    return () => element?.close();
  }, [open]);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {showIcon && <LogOut size={18} />} Abmelden
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="chat-action-alert"
          aria-labelledby="logout-title"
          aria-describedby="logout-description"
          aria-busy={busy}
          onCancel={(event) => {
            event.preventDefault();
            if (!submitting.current) setOpen(false);
          }}
        >
          <div className="chat-action-alert-body">
            <LogOut size={30} />
            <h2 id="logout-title">Abmelden?</h2>
            <p id="logout-description">Möchtest du dich wirklich abmelden?</p>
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
                await logout();
              } finally {
                submitting.current = false;
                setBusy(false);
                setOpen(false);
              }
            }}
          >
            Abmelden
          </button>
          <button type="button" className="chat-action-alert-btn" disabled={busy} onClick={() => setOpen(false)} autoFocus>
            Abbrechen
          </button>
        </dialog>
      )}
    </>
  );
}

export function Profile() {
  const { displayName, setDisplayName, userId, mockMode, userRole } = useAuthContext();
  const { modules, channels, openChannel, activeSemesterCode, activeSemesterLabel } =
    useServerState();
  const { navigate, toast } = useUI();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(displayName);

  const roleLabel =
    userRole === 'admin'
      ? 'Administrator · Vollzugriff'
      : userRole === 'dozent'
        ? 'Dozent:in · Lehrende'
        : 'Studierender';

  const roleChipLabel =
    userRole === 'admin' ? 'Admin-Ansicht' : userRole === 'dozent' ? '[Dozent]' : 'Studierender';

  const joined = modules.filter((m) => m.joined);
  const subs = channels.filter((c) => !c.archived && (c.moduleId ? c.name !== 'Hauptkanal' : true));
  const realSent = channels.reduce(
    (n, c) => n + c.messages.filter((m) => m.from === 'self').length,
    0,
  );
  const sent = mockMode ? 142 + realSent : realSent;

  const save = () => {
    if (draft.trim()) setDisplayName(draft.trim());
    setEditing(false);
    toast('Profil gespeichert');
  };

  return (
    <>
      <SubHeader title="Profil">
        {mockMode && (
          <button
            className="text-btn"
            onClick={() => (editing ? save() : (setDraft(displayName), setEditing(true)))}
          >
            {editing ? 'Fertig' : 'Bearbeiten'}
          </button>
        )}
      </SubHeader>
      <div className="scrollable">
        <div className="profile-hero">
          <div className="profile-av">{displayName.trim()[0]?.toUpperCase() ?? 'A'}</div>
          {editing ? (
            <input
              className="profile-name-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              autoFocus
              aria-label="Anzeigename"
            />
          ) : (
            <div className="profile-name">{displayName}</div>
          )}
          <div className="profile-uid">
            {userId} · {roleLabel}
          </div>
          <div className="profile-chips">
            <span className="profile-chip" style={{ background: userRole === 'dozent' ? 'var(--red)' : undefined }}>
              {roleChipLabel}
            </span>
            <span className="profile-chip">Informatik B.Sc.</span>
            <span className="profile-chip">{activeSemesterLabel}</span>
          </div>
        </div>
        <div className="stat-row">
          <div className="stat-item">
            <div className="stat-num">{joined.length}</div>
            <div className="stat-label">Kurse</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">{subs.length}</div>
            <div className="stat-label">Lerngruppen</div>
          </div>
          <div className="stat-item">
            <div className="stat-num">{sent}</div>
            <div className="stat-label">Nachrichten</div>
          </div>
        </div>
        <div className="sec">Aktive Kurse</div>
        {joined.length === 0 && (
          <div className="empty-state" style={{ padding: '12px 18px' }}>
            Noch keinem Kurs beigetreten.
          </div>
        )}
        {joined.map((m) => {
          const chs = channels.filter((c) => !c.archived && c.moduleId === m.id);
          const subCount = chs.filter((c) => c.name !== 'Hauptkanal').length;
          const main = chs.find((c) => c.name === 'Hauptkanal') ?? chs[0];
          return (
            <div
              key={m.id}
              className="list-item"
              {...clickable(() => main && openChannel(main.id))}
            >
              <div className="avatar sm navy" style={{ fontSize: 11, fontWeight: 700 }}>
                {m.abbr}
              </div>
              <div className="list-info">
                <span className="name">{m.full}</span>
                <span className="sub">
                  {activeSemesterCode} · Hauptkanal
                  {subCount ? ` + ${subCount} Untergruppe${subCount > 1 ? 'n' : ''}` : ''}
                </span>
              </div>
              <span className="chev">
                <ChevronRight size={18} />
              </span>
            </div>
          );
        })}
        <div className="sec">Konto</div>
        <div className="list-item" {...clickable(() => navigate('settings'))}>
          <SettingsIcon size={20} color="var(--g600)" />
          <div className="list-info">
            <span className="name">Einstellungen</span>
          </div>
          <span className="chev">
            <ChevronRight size={18} />
          </span>
        </div>
        <div style={{ padding: 18 }}>
          <LogoutButton className="btn-danger" showIcon />
        </div>
      </div>
    </>
  );
}

function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      className={`toggle-pill${on ? '' : ' off'}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
    />
  );
}

const Chev = () => <ChevronRight size={16} />;

export function Settings() {
  const { settings: s, setSettings, navigate, reset, toast } = useUI();
  const {
    serverMode,
    setServerMode,
    accessToken,
    setAccessToken,
    userRole,
    setUserRole,
    displayName,
    userId,
    deleteAccount,
  } = useAuthContext();
  const {
    simulatedOffline,
    setSimulatedOffline,
    mediaCacheStats,
    clearOldMediaCache,
    semesterConfig,
    updateSemesterConfig,
    activeSemesterCode,
    activeSemesterLabel,
  } = useServerState();
  const [deleting, setDeleting] = useState(false);
  const [tokenVisible, setTokenVisible] = useState(false);

  const autoDetectedSem = computeSemesterCodeForDate(undefined, semesterConfig);

  const set = (k: keyof typeof s) => (v: boolean) => setSettings({ ...s, [k]: v });
  const shortName = displayName
    .split(' ')
    .map((w, i) => (i === 0 ? w : `${w[0]}.`))
    .join(' ');

  const cycleServerMode = () => {
    const order: ('live' | 'backup' | 'mock')[] = ['live', 'backup', 'mock'];
    const next = order[(order.indexOf(serverMode) + 1) % order.length]!;
    setServerMode(next);
    const labels = {
      live: 'Server: HSE-Live (www2.hs-esslingen.de)',
      backup: 'Server: Backup (api.chat.throin.de)',
      mock: 'Server: Mockup-Daten (Lokal)',
    };
    toast(labels[next]);
  };

  const serverModeLabel =
    serverMode === 'live'
      ? 'HSE-Server (Live)'
      : serverMode === 'backup'
        ? 'Backup (throin.de)'
        : 'Lokaler Mock-Server';

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteAccount();
      reset('login', 'pop');
      toast(`Konto ${userId} gelöscht`);
    } catch (e) {
      toast(formatError(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <SubHeader title="Einstellungen" />
      <div className="scrollable">
        {/* 1. Konto & Profil (Oben) */}
        <div className="sec">Konto & Profil</div>
        <div className="setting-row">
          <span className="s-label">Hochschulkürzel</span>
          <span className="s-val">{userId}</span>
        </div>
        <div className="setting-row" {...clickable(() => navigate('profile'))}>
          <span className="s-label">Anzeigename</span>
          <span className="s-val">
            {shortName} <Chev />
          </span>
        </div>

        {/* 2. Usability & Barrierefreiheit */}
        <div className="sec">Usability & Barrierefreiheit</div>
        <div
          className="setting-row"
          style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 8, padding: '12px 18px' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
            <span className="s-label">Schriftgröße</span>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--g600)' }}>
              {s.fontSizeScale === '130' ? 'Sehr groß (130 %)' : s.fontSizeScale === '115' ? 'Groß (115 %)' : 'Standard (100 %)'}
            </span>
          </div>
          <div className="font-scale-selector" role="radiogroup" aria-label="Schriftgröße auswählen">
            {(
              [
                { id: '100' as const, label: 'Standard (100 %)' },
                { id: '115' as const, label: 'Groß (115 %)' },
                { id: '130' as const, label: 'Sehr groß (130 %)' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={s.fontSizeScale === opt.id}
                className={`scale-btn${s.fontSizeScale === opt.id ? ' active' : ''}`}
                onClick={() => setSettings({ ...s, fontSizeScale: opt.id })}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="setting-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="s-label">Hoher Kontrast</span>
            <span style={{ fontSize: 11, color: 'var(--g500)' }}>WCAG AAA (7:1) & stärkere Konturen</span>
          </div>
          <Toggle on={s.highContrast} onChange={set('highContrast')} label="Hoher Kontrast" />
        </div>
        <div className="setting-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="s-label">Text-Labels in Navigation</span>
            <span style={{ fontSize: 11, color: 'var(--g500)' }}>Beschriftungen in unterer TabBar</span>
          </div>
          <Toggle
            on={s.showTabLabels}
            onChange={set('showTabLabels')}
            label="Text-Labels in Navigation anzeigen"
          />
        </div>
        <div className="setting-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="s-label">Animationen reduzieren</span>
            <span style={{ fontSize: 11, color: 'var(--g500)' }}>Reduziert Übergänge & Bildschirmeffekte</span>
          </div>
          <Toggle
            on={s.reducedMotion}
            onChange={set('reducedMotion')}
            label="Animationen reduzieren"
          />
        </div>

        {/* 3. Medien-Speicher & Cache */}
        <div className="sec">Medien-Speicher & Cache (LRU / TTL)</div>
        <div
          className="setting-row"
          style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8, padding: '12px 18px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HardDrive size={19} color="var(--navy)" />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              <span className="s-label" style={{ fontWeight: 600 }}>
                Lokaler Medien-Cache ({mediaCacheStats.count} / {mediaCacheStats.maxItems} Dateien)
              </span>
              <span style={{ fontSize: 11.5, color: 'var(--g500)' }}>
                Belegt: {formatFileSize(mediaCacheStats.totalBytes)} von max. 15 MB · Auto-Löschung
                nach 14 Tagen
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="media-storage-clear-btn"
              style={{ flex: 1 }}
              disabled={mediaCacheStats.count === 0}
              onClick={() => void clearOldMediaCache(5)}
            >
              <Trash2 size={14} />
              <span>Ältere bereinigen (Top 5 behalten)</span>
            </button>
            <button
              type="button"
              className="media-storage-clear-btn"
              disabled={mediaCacheStats.count === 0}
              onClick={() => void clearOldMediaCache(0)}
            >
              <span>Alle leeren</span>
            </button>
          </div>
        </div>

        {/* 4. Verschiedene Ansichten & Semester-Einstellungen (Unten) */}
        <div className="sec">Ansicht & Rolle simulieren (Rechte-Test)</div>
        <div
          style={{
            padding: '12px 18px',
            background: '#fff',
            borderBottom: '1px solid var(--line)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div
            role="radiogroup"
            aria-label="Rolle und Berechtigungen simulieren"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 4,
              background: 'var(--input)',
              padding: 4,
              borderRadius: 'var(--r-md)',
              border: '1.5px solid var(--line)',
            }}
          >
            {(
              [
                {
                  id: 'admin' as UserRole,
                  label: 'Admin',
                  Icon: ShieldCheck,
                  toastMsg: 'Rolle: Admin (Vollzugriff · Kann alle Räume & Module löschen)',
                },
                {
                  id: 'dozent' as UserRole,
                  label: 'Dozent',
                  Icon: GraduationCap,
                  toastMsg: 'Rolle: Dozent (Module erstellen, [Dozent]-Badge, eigene löschen)',
                },
                {
                  id: 'student' as UserRole,
                  label: 'Schüler / Stud.',
                  Icon: User,
                  toastMsg: 'Rolle: Studierender (Räume erstellen & nur eigene Räume löschen)',
                },
              ] as const
            ).map(({ id, label, Icon, toastMsg }) => {
              const active = userRole === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setUserRole(id);
                    toast(toastMsg);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    padding: '7px 6px',
                    borderRadius: 9,
                    border: 'none',
                    fontSize: 11.5,
                    fontWeight: 700,
                    background: active ? 'var(--navy)' : 'transparent',
                    color: active ? '#fff' : 'var(--g600)',
                    transition: 'all 0.15s',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Icon size={14} strokeWidth={2.3} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--g600)', lineHeight: 1.4 }}>
            {userRole === 'admin' && (
              <>
                <strong>Admin (Standard):</strong> Darf Module & Räume erstellen sowie{' '}
                <strong>alle Räume und Module</strong> (inkl. Unterräumen) löschen.
              </>
            )}
            {userRole === 'dozent' && (
              <>
                <strong>Dozent:in:</strong> Darf <strong>Module & Räume erstellen</strong>, wird im
                Chat mit <strong>[Dozent]</strong> markiert und darf{' '}
                <strong>eigene Module & Räume</strong> löschen.
              </>
            )}
            {userRole === 'student' && (
              <>
                <strong>Schüler / Studierende:r:</strong> Darf{' '}
                <strong>Räume (Untergruppen & freie Gruppen) erstellen</strong> und{' '}
                <strong>nur eigene Räume löschen</strong> (keine Modul-Erstellung).
              </>
            )}
          </div>
        </div>

        <div className="sec">Semester-Zeitraum & Auto-Archivierung</div>
        <div
          style={{
            padding: '12px 18px',
            background: '#fff',
            borderBottom: '1px solid var(--line)',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 700, color: 'var(--navy)' }}>
              <Calendar size={16} />
              <span>Aktives Semester: {activeSemesterLabel} ({activeSemesterCode})</span>
            </span>
            <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--g500)' }}>
              {semesterConfig.mode === 'auto' ? 'Automatisch' : 'Manuell / Simulation'}
            </span>
          </div>

          <div
            role="radiogroup"
            aria-label="Aktives Semester auswählen oder Semesterwechsel simulieren"
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr 1fr',
              gap: 4,
              background: 'var(--input)',
              padding: 4,
              borderRadius: 'var(--r-md)',
              border: '1.5px solid var(--line)',
            }}
          >
            {(
              [
                {
                  id: 'auto',
                  label: `Auto (${autoDetectedSem})`,
                  active: semesterConfig.mode === 'auto',
                  onSelect: () => {
                    const next = { ...semesterConfig, mode: 'auto' as const };
                    updateSemesterConfig(next);
                    toast(`Automatische Semester-Erkennung aktiv (${formatSemesterLabel(autoDetectedSem)})`);
                  },
                },
                {
                  id: 'WS26',
                  label: 'WS 26/27',
                  active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'WS26',
                  onSelect: () => {
                    const next = { ...semesterConfig, mode: 'manual' as const, manualSemester: 'WS26' };
                    updateSemesterConfig(next);
                    toast('Aktives Semester: WS 26/27 (SS25-Kurse archiviert)');
                  },
                },
                {
                  id: 'SS27',
                  label: 'SS 27 (Neu)',
                  active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'SS27',
                  onSelect: () => {
                    const next = { ...semesterConfig, mode: 'manual' as const, manualSemester: 'SS27' };
                    updateSemesterConfig(next);
                    toast('Neues Semester SS 27 gestartet · Alle WS26-Module + Unterräume archiviert!');
                  },
                },
                {
                  id: 'SS25',
                  label: 'SS 25',
                  active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'SS25',
                  onSelect: () => {
                    const next = { ...semesterConfig, mode: 'manual' as const, manualSemester: 'SS25' };
                    updateSemesterConfig(next);
                    toast('Aktives Semester: SS 25');
                  },
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={opt.active}
                onClick={opt.onSelect}
                style={{
                  padding: '6px 4px',
                  borderRadius: 8,
                  border: 'none',
                  fontSize: 11,
                  fontWeight: 700,
                  background: opt.active ? 'var(--navy)' : 'transparent',
                  color: opt.active ? '#fff' : 'var(--g600)',
                  transition: 'all 0.15s',
                  whiteSpace: 'nowrap',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: 10,
              paddingTop: 4,
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor="ss-start-day" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--g700)' }}>
                Beginn Sommersemester (SSXX)
              </label>
              <div style={{ display: 'flex', gap: 4 }}>
                <select
                  id="ss-start-day"
                  aria-label="Starttag Sommersemester"
                  value={semesterConfig.ssStartDay}
                  onChange={(e) => {
                    const next = {
                      ...semesterConfig,
                      ssStartDay: Number(e.target.value),
                    };
                    updateSemesterConfig(next);
                    toast(`SSXX-Beginn auf ${e.target.value}. ${MONTH_NAMES_DE[semesterConfig.ssStartMonth - 1]} gesetzt`);
                  }}
                  style={{
                    width: 56,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1.5px solid var(--line)',
                    background: 'var(--input)',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}.
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Startmonat Sommersemester"
                  value={semesterConfig.ssStartMonth}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    const next = {
                      ...semesterConfig,
                      ssStartMonth: m,
                    };
                    updateSemesterConfig(next);
                    toast(`SSXX-Beginn auf ${semesterConfig.ssStartDay}. ${MONTH_NAMES_DE[m - 1]} gesetzt`);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1.5px solid var(--line)',
                    background: 'var(--input)',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {MONTH_NAMES_DE.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label htmlFor="ws-start-day" style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--g700)' }}>
                Beginn Wintersemester (WSXX)
              </label>
              <div style={{ display: 'flex', gap: 4 }}>
                <select
                  id="ws-start-day"
                  aria-label="Starttag Wintersemester"
                  value={semesterConfig.wsStartDay}
                  onChange={(e) => {
                    const next = {
                      ...semesterConfig,
                      wsStartDay: Number(e.target.value),
                    };
                    updateSemesterConfig(next);
                    toast(`WSXX-Beginn auf ${e.target.value}. ${MONTH_NAMES_DE[semesterConfig.wsStartMonth - 1]} gesetzt`);
                  }}
                  style={{
                    width: 56,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1.5px solid var(--line)',
                    background: 'var(--input)',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      {d}.
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Startmonat Wintersemester"
                  value={semesterConfig.wsStartMonth}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    const next = {
                      ...semesterConfig,
                      wsStartMonth: m,
                    };
                    updateSemesterConfig(next);
                    toast(`WSXX-Beginn auf ${semesterConfig.wsStartDay}. ${MONTH_NAMES_DE[m - 1]} gesetzt`);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 6px',
                    borderRadius: 8,
                    border: '1.5px solid var(--line)',
                    background: 'var(--input)',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {MONTH_NAMES_DE.map((name, idx) => (
                    <option key={name} value={idx + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, color: 'var(--g500)', lineHeight: 1.35 }}>
              Zu Semesterbeginn werden alle Module + Unterräume älterer Semester automatisch ins Archiv (Nur-Lese-Modus) verschoben.
            </span>
            <button
              type="button"
              onClick={() => {
                updateSemesterConfig(DEFAULT_SEMESTER_CONFIG);
                toast('Standard-Zeitraum wiederhergestellt (28. Feb. = SSXX · 31. Aug. = WSXX)');
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                padding: '5px 8px',
                borderRadius: 8,
                border: '1px solid var(--line)',
                background: 'var(--input)',
                color: 'var(--navy)',
                fontSize: 11,
                fontWeight: 700,
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
              title="Auf Standardwerte (28. Februar / 31. August) zurücksetzen"
            >
              <RotateCcw size={12} />
              <span>Standard</span>
            </button>
          </div>
        </div>

        {/* 5. Datenquelle, Server & Netzwerk-Simulation (Ganz unten) */}
        <div className="sec">Datenquelle & Server-Verbindung</div>
        <div style={{ padding: '10px 18px', background: '#fff', borderBottom: '1px solid var(--line)' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr 1fr',
              gap: 4,
              background: 'var(--input)',
              padding: 4,
              borderRadius: 'var(--r-md)',
              border: '1.5px solid var(--line)',
            }}
          >
            {(
              [
                { id: 'live', label: 'HSE-Live', msg: 'HSE-Server (www2.hs-esslingen.de) aktiv' },
                { id: 'backup', label: 'Backup-Server', msg: 'Backup-Server (api.chat.throin.de) aktiv' },
                { id: 'mock', label: 'Mockup', msg: 'Mockup-Daten (Lokaler Server) aktiv' },
              ] as const
            ).map((opt) => {
              const active = serverMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setServerMode(opt.id);
                    toast(opt.msg);
                  }}
                  style={{
                    padding: '6px 6px',
                    borderRadius: 9,
                    border: 'none',
                    fontSize: 11.5,
                    fontWeight: 700,
                    background: active ? 'var(--navy)' : 'transparent',
                    color: active ? '#fff' : 'var(--g600)',
                    transition: 'all 0.15s',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="setting-row" {...clickable(cycleServerMode)}>
          <span className="s-label">Aktiver Endpunkt</span>
          <span className="s-val">
            {serverModeLabel} <Chev />
          </span>
        </div>
        {serverMode === 'live' && (
          <div
            className="setting-row"
            style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6, padding: '10px 18px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="s-access-token" className="s-label">
                X-Access-Token (HSE-Live)
              </label>
              <span style={{ fontSize: 11, color: accessToken.trim() ? 'var(--navy)' : 'var(--g500)', fontWeight: 600 }}>
                {accessToken.trim() ? 'Gespeichert' : 'Fehlt'}
              </span>
            </div>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }}>
              <input
                id="s-access-token"
                type={tokenVisible ? 'text' : 'password'}
                placeholder="Token eingeben (z. B. a71d…)"
                value={accessToken}
                onChange={(e) => setAccessToken(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                style={{
                  flex: 1,
                  padding: '8px 38px 8px 10px',
                  borderRadius: 'var(--r-md)',
                  border: '1.5px solid var(--line)',
                  background: 'var(--input)',
                  fontSize: 13,
                  color: 'var(--g800)',
                }}
              />
              <button
                type="button"
                onClick={() => setTokenVisible((v) => !v)}
                aria-label={tokenVisible ? 'Token verbergen' : 'Token anzeigen'}
                style={{
                  position: 'absolute',
                  right: 4,
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--g500)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 32,
                  height: 32,
                }}
              >
                {tokenVisible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        )}
        <div className="setting-row">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <span className="s-label">Offline-Modus simulieren</span>
            <span style={{ fontSize: 11, color: 'var(--g500)' }}>
              Trennt Server-Verbindung zum Testen von Backoff & Warteschleife
            </span>
          </div>
          <Toggle
            on={simulatedOffline}
            onChange={setSimulatedOffline}
            label="Offline-Modus simulieren"
          />
        </div>

        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <LogoutButton className="btn-secondary" />
          <button className="btn-danger" onClick={handleDeleteAccount} disabled={deleting}>
            {deleting ? 'Lösche Konto…' : 'Konto löschen'}
          </button>
        </div>
        <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--g500)', padding: '0 0 16px' }}>
          HEy! v1.0.0
        </div>
      </div>
    </>
  );
}

export function Notifications() {
  const { notifs, markAllRead, openNotif } = useServerState();
  const fresh = notifs.filter((n) => n.unread);
  const old = notifs.filter((n) => !n.unread);
  const item = (n: (typeof notifs)[number]) => (
    <div key={n.id} className="notif-item" {...clickable(() => openNotif(n))}>
      <div className={`notif-dot${n.unread ? ' unread' : ''}`} />
      <div className="notif-body">
        <div className="notif-text">{n.html}</div>
        <div className="notif-time">{n.time}</div>
      </div>
    </div>
  );

  return (
    <>
      <MainHeader title="Benachrichtigungen" />
      <div className="scrollable">
        <div style={{ display: 'flex', alignItems: 'center', paddingRight: 12 }}>
          <div className="sec" style={{ flex: 1, paddingTop: 2 }}>
            Neu ({fresh.length})
          </div>
          <button
            className="text-btn"
            disabled={!fresh.length}
            onClick={markAllRead}
            style={{ fontSize: 13 }}
          >
            Alle lesen
          </button>
        </div>
        {fresh.map(item)}
        {!fresh.length && <div className="empty-state">Alles gelesen.</div>}
        {old.length > 0 && (
          <>
            <div className="sec">Früher</div>
            {old.map(item)}
          </>
        )}
      </div>
      <TabBar active="notifications" />
    </>
  );
}
