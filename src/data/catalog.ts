import type { ReactNode } from 'react';
import type { FacultyId } from './faculties';
import { isDozentUserId } from './roles';

export type ScreenId =
  | 'splash'
  | 'login'
  | 'register'
  | 'onboarding'
  | 'chats'
  | 'chat'
  | 'archive'
  | 'catalog'
  | 'freegroup'
  | 'invite'
  | 'invitations'
  | 'file'
  | 'media'
  | 'profile'
  | 'settings'
  | 'notifications';

export type FileAtt = {
  name: string;
  size: string;
  kind: 'pdf' | 'img' | 'audio';
  durationSec?: number;
  waveform?: number[];
  url?: string;
  photoid?: string;
  fileid?: string;
  timestamp?: string;
};

export type MsgDeliveryStatus = 'sending' | 'queued' | 'sent' | 'synced' | 'failed';

export type ReplyReference = {
  msgId: string;
  sender: string;
  snippet: string;
};

export type Msg = {
  id: string;
  from: string; // 'self' or a user id / nickname
  senderId?: string;
  dozent?: boolean;
  time: string;
  dateKey?: string;
  dateLabel?: string;
  text?: string;
  file?: FileAtt;
  important?: boolean;
  replyTo?: ReplyReference;
  reactions?: Record<string, string[]>;
  forwarded?: boolean;
  deleted?: boolean;
  deliveryStatus?: MsgDeliveryStatus;
  clientTempId?: string;
  rawPayload?: {
    text?: string;
    photo?: string;
    file?: string;
    important?: boolean;
  };
};

export type ChannelSubtype = 'main' | 'study' | 'exercise' | 'project' | 'custom';

export type Channel = {
  id: string;
  chatid: number;
  rawName: string;
  name: string;
  icon: string;
  moduleId?: string;
  subtype?: ChannelSubtype;
  members: number;
  archived?: boolean;
  semesterCode?: string;
  archivedModuleId?: string;
  archivedModuleTitle?: string;
  visibility?: 'public' | 'private';
  isOwner?: boolean;
  messages: Msg[];
};

export type Module = {
  id: string;
  short: string;
  abbr: string;
  full: string;
  code: string;
  prof: string;
  participants: number;
  facultyId: FacultyId;
  programs?: string[];
  joined: boolean;
  slug: string;
  isOwner?: boolean;
};

export type Invitation = {
  id: string;
  chatid: number;
  room: string;
  icon: string;
  from: string;
  when: string;
  status: 'open' | 'accepted' | 'rejected';
  moduleId?: string;
  channelName: string;
};

export type NotifTarget =
  | { type: 'invitations' }
  | { type: 'channel'; channelId: string }
  | { type: 'archive' }
  | { type: 'catalog' };

export type Notif = {
  id: string;
  html: ReactNode;
  time: string;
  unread: boolean;
  target: NotifTarget;
};

export const INITIAL_MODULES: Module[] = [
  { id: 'mathe1', slug: 'Mathe_1', abbr: 'M1', short: 'Mathe 1', full: 'Mathematik 1', code: 'INFB101', prof: 'Prof. Müller', participants: 120, facultyId: 'it', programs: ['it', 'ms', 'mt'], joined: true },
  { id: 'prog1', slug: 'Prog_1', abbr: 'P1', short: 'Prog. 1', full: 'Programmierung 1', code: 'INFB102', prof: 'Prof. Schmidt', participants: 118, facultyId: 'it', programs: ['it'], joined: true },
  { id: 'techgr', slug: 'Techn_Grundl', abbr: 'TG', short: 'Techn. Grundl.', full: 'Technische Grundlagen', code: 'INFB103', prof: 'Prof. Lang', participants: 95, facultyId: 'it', programs: ['it'], joined: false },
  { id: 'db', slug: 'DB_Systeme', abbr: 'DB', short: 'DB Systeme', full: 'Datenbanksysteme', code: 'INFB201', prof: 'Prof. Weber', participants: 88, facultyId: 'it', programs: ['it', 'wt'], joined: true },
  { id: 'algo', slug: 'Algo_DS', abbr: 'AD', short: 'Algo & DS', full: 'Algo. & Datenstrukturen', code: 'INFB202', prof: 'Prof. Klein', participants: 102, facultyId: 'it', programs: ['it'], joined: false },
  { id: 'web', slug: 'Webentw', abbr: 'WE', short: 'Webentw.', full: 'Webentwicklung', code: 'INFB401', prof: 'Prof. Braun', participants: 45, facultyId: 'it', programs: ['it'], joined: false },
  { id: 'chem1', slug: 'Chemie_Werkst', abbr: 'CW', short: 'Chemie & Werkst.', full: 'Angewandte Chemie & Werkstoffe', code: 'ANB101', prof: 'Prof. Bauer', participants: 64, facultyId: 'an', programs: ['an'], joined: false },
  { id: 'energ1', slug: 'Energiesyst', abbr: 'ES', short: 'Energiesysteme', full: 'Energiesysteme & Gebäudeklima', code: 'EGB101', prof: 'Prof. Hartmann', participants: 58, facultyId: 'eg', programs: ['eg'], joined: false },
  { id: 'mech1', slug: 'Techn_Mech', abbr: 'TM', short: 'Techn. Mechanik', full: 'Technische Mechanik 1', code: 'MSB101', prof: 'Prof. Richter', participants: 110, facultyId: 'ms', programs: ['ms', 'mt'], joined: false },
  { id: 'fahrz1', slug: 'Fahrzeugtech', abbr: 'FT', short: 'Fahrzeugtechnik', full: 'Grundlagen Fahrzeugtechnik', code: 'MTB101', prof: 'Prof. Becker', participants: 92, facultyId: 'mt', programs: ['mt'], joined: false },
  { id: 'bwl1', slug: 'BWL_Mgmt', abbr: 'BW', short: 'BWL & Mgmt.', full: 'BWL & Technologiemanagement', code: 'WTB101', prof: 'Prof. Hoffmann', participants: 84, facultyId: 'wt', programs: ['wt'], joined: false },
  { id: 'soz1', slug: 'Sozial_Paed', abbr: 'SP', short: 'Sozialpäd.', full: 'Grundlagen Sozialer Arbeit & Bildung', code: 'SPB101', prof: 'Prof. Vogel', participants: 76, facultyId: 'sp', programs: ['sp'], joined: false },
];

export const TAFEL: FileAtt = { name: 'Tafelanschrieb_VL3.jpg', size: '1.2 MB', kind: 'img' };

export const DOZENT_USERS = ['prof.mueller', 'prof.schmidt', 'prof.weber', 'prof.lang', 'prof.klein', 'prof.braun'];

export function isDozentUser(userid?: string, nick?: string): boolean {
  const u = (userid ?? '').trim().toLowerCase();
  const n = (nick ?? '').trim().toLowerCase();
  return (
    isDozentUserId(u) ||
    DOZENT_USERS.includes(u) ||
    u.startsWith('prof') ||
    n.startsWith('prof') ||
    n.includes('dozent')
  );
}

export function slugifyName(s: string): string {
  return s.trim().replace(/[.\s]+/g, '_').replace(/_+$/, '');
}

export function unslugifyName(s: string): string {
  return s.replace(/_/g, ' ').trim();
}
