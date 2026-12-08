import type { ChatInvite, ChatMessage, ChatRoom } from '../../types';

export interface MockUser {
  userid: string;
  password: string;
  nickname: string;
  fullname: string;
  hash: string;
  token: string;
}

export interface MockDb {
  users: MockUser[];
  rooms: ChatRoom[];
  invites: ChatInvite[];
  messages: ChatMessage[];
  photos: Record<string, string>;
  files: Record<string, string>;
  nextChatId: number;
  nextMsgId: number;
}

export function createInitialMockDb(): MockDb {
  return {
    users: [
      {
        userid: 'jaehit00',
        password: 'password123',
        nickname: 'Jan',
        fullname: 'Jan Ehrler',
        hash: 'hash_jaehit00_a1b2',
        token: 'mock_token_jaehit00',
      },
      {
        userid: 'asesit00',
        password: 'password123',
        nickname: 'Asinas',
        fullname: 'Asinas Esber',
        hash: 'hash_asesit00_c3d4',
        token: 'mock_token_asesit00',
      },
      {
        userid: 'abcdit01',
        password: 'password123',
        nickname: 'Max',
        fullname: 'Max Mustermann',
        hash: 'hash_abcdit01_m1m2',
        token: 'mock_token_abcdit01',
      },
      {
        userid: 'abcdit09',
        password: 'password123',
        nickname: 'abcdit09',
        fullname: 'Anna Beispiel',
        hash: 'hash_abcdit09_a9b9',
        token: 'mock_token_abcdit09',
      },
      {
        userid: 'abcdit23',
        password: 'password123',
        nickname: 'abcdit23',
        fullname: 'Lukas Weber',
        hash: 'hash_abcdit23_l2w3',
        token: 'mock_token_abcdit23',
      },
      {
        userid: 'abcdit44',
        password: 'password123',
        nickname: 'abcdit44',
        fullname: 'Sarah Klein',
        hash: 'hash_abcdit44_s4k4',
        token: 'mock_token_abcdit44',
      },
      {
        userid: 'cehiit02',
        password: 'password123',
        nickname: 'Celine',
        fullname: 'Celine Hidiroglu',
        hash: 'hash_cehiit02_e5f6',
        token: 'mock_token_cehiit02',
      },
      {
        userid: 'niplit03',
        password: 'password123',
        nickname: 'Niklas',
        fullname: 'Niklas Plecevic',
        hash: 'hash_niplit03_g7h8',
        token: 'mock_token_niplit03',
      },
      {
        userid: 'chkohl',
        password: 'password123',
        nickname: 'Prof. Kohl',
        fullname: 'Prof. Dr. Christian Kohl',
        hash: 'hash_chkohl_d0z1',
        token: 'mock_token_chkohl',
      },
    ],
    rooms: [
      { chatid: 1, chatname: 'WS26:MOD:Mathe_1:MAIN', visibility: 'public' },
      { chatid: 2, chatname: 'WS26:MOD:Mathe_1:SUB:Lerngruppe_A', visibility: 'private' },
      { chatid: 3, chatname: 'WS26:MOD:Mathe_1:SUB:Übungsblatt_3', visibility: 'private' },
      { chatid: 4, chatname: 'WS26:MOD:Prog_1:MAIN', visibility: 'public' },
      { chatid: 5, chatname: 'WS26:MOD:DB_Systeme:MAIN', visibility: 'public' },
      { chatid: 6, chatname: 'CUSTOM:Webtech-Proj.', visibility: 'private' },
      { chatid: 7, chatname: 'SS25:MOD:Mathe_1:MAIN', visibility: 'public' },
    ],
    invites: [
      {
        chatid: 8,
        chatname: 'WS26:MOD:Mathe_1:SUB:Lerngruppe_B',
        userid: 'abcdit44',
        usernick: 'abcdit44',
        visibility: 'private',
      },
      {
        chatid: 9,
        chatname: 'CUSTOM:Webtech-Hackathon-Team',
        userid: 'abcdit23',
        usernick: 'abcdit23',
        visibility: 'private',
      },
    ],
    messages: [
      {
        id: 1,
        chatid: 1,
        userid: 'prof.mueller',
        usernick: 'prof.mueller',
        time: '2026-11-09 08:00:00',
        important: true,
        text: 'Willkommen zu Mathe 1 im WS 26/27! Folien und Übungsblätter findet ihr wie immer auf Moodle.',
      },
      {
        id: 2,
        chatid: 1,
        userid: 'abcdit44',
        usernick: 'abcdit44',
        time: '2026-11-09 08:12:00',
        important: false,
        text: 'Gibt es diese Woche schon ein Tutorium?',
      },
      {
        id: 3,
        chatid: 1,
        userid: 'prof.mueller',
        usernick: 'prof.mueller',
        time: '2026-11-09 09:10:00',
        important: true,
        text: 'Klausurvorbereitung: Aufgabe 3b ist jetzt auf Moodle.',
      },
      {
        id: 4,
        chatid: 2,
        userid: 'abcdit44',
        usernick: 'abcdit44',
        time: '2026-11-09 08:30:00',
        important: false,
        text: 'Haben wir Aufgabe 3 schon besprochen?',
      },
      {
        id: 5,
        chatid: 2,
        userid: 'abcdit09',
        usernick: 'abcdit09',
        time: '2026-11-09 08:35:00',
        important: false,
        text: '[ATTACHMENT::Tafelanschrieb_VL3.jpg::1.2 MB::img]',
        photoid: 'photo_tafel',
      },
      {
        id: 6,
        chatid: 2,
        userid: 'abcdit09',
        usernick: 'abcdit09',
        time: '2026-11-09 08:36:00',
        important: false,
        text: 'Hab das Foto vom Hörsaal gemacht.',
      },
      {
        id: 7,
        chatid: 2,
        userid: 'abcdit23',
        usernick: 'abcdit23',
        time: '2026-11-09 09:05:00',
        important: false,
        text: 'Danke! Bei Teilaufgabe b) noch unsicher 🤔',
      },
      {
        id: 8,
        chatid: 2,
        userid: 'prof.mueller',
        usernick: 'prof.mueller',
        time: '2026-11-09 09:10:00',
        important: true,
        text: 'Klausurvorbereitung: Aufgabe 3b ist jetzt auf Moodle.',
      },
      {
        id: 9,
        chatid: 3,
        userid: 'abcdit09',
        usernick: 'abcdit09',
        time: '2026-11-08 14:15:00',
        important: false,
        text: 'Wer übernimmt Aufgabe 2?',
      },
      {
        id: 10,
        chatid: 4,
        userid: 'prof.schmidt',
        usernick: 'prof.schmidt',
        time: '2026-11-09 07:45:00',
        important: true,
        text: 'Abgabe Praktikum 2 bis Freitag 23:59 über GitLab.',
      },
      {
        id: 11,
        chatid: 4,
        userid: 'abcdit23',
        usernick: 'abcdit23',
        time: '2026-11-09 08:02:00',
        important: false,
        text: 'Muss die Doku auch in Markdown sein?',
      },
      {
        id: 12,
        chatid: 4,
        userid: 'prof.schmidt',
        usernick: 'prof.schmidt',
        time: '2026-11-09 08:20:00',
        important: true,
        text: 'Ja, README.md im Repo-Root reicht.',
      },
      {
        id: 13,
        chatid: 5,
        userid: 'prof.weber',
        usernick: 'prof.weber',
        time: '2026-11-07 10:00:00',
        important: true,
        text: 'Ab nächster Woche findet die Übung in Raum S 1.07 statt.',
      },
      {
        id: 14,
        chatid: 6,
        userid: 'abcdit23',
        usernick: 'abcdit23',
        time: '2026-11-08 18:30:00',
        important: false,
        text: 'Repo ist angelegt, Einladungen sind raus.',
      },
      {
        id: 15,
        chatid: 7,
        userid: 'prof.mueller',
        usernick: 'prof.mueller',
        time: '2025-07-14 10:00:00',
        important: true,
        text: 'Klausurergebnisse sind im Sekretariat abholbar.',
      },
      {
        id: 16,
        chatid: 7,
        userid: 'abcdit44',
        usernick: 'abcdit44',
        time: '2025-07-14 10:15:00',
        important: false,
        text: '[ATTACHMENT::Klausurvorbereitung_SS25.pdf::580 KB::pdf]',
        fileid: 'file_ss25',
      },
      {
        id: 17,
        chatid: 7,
        userid: 'abcdit23',
        usernick: 'abcdit23',
        time: '2025-07-14 10:20:00',
        important: false,
        text: 'War eine gute Runde. Viel Erfolg allen! 🎉',
      },
    ],
    photos: {},
    files: {},
    nextChatId: 10,
    nextMsgId: 18,
  };
}
