import { isDozentUserId, isValidUserId } from '../data/roles';
import { ERROR_CODES, type ApiResponse, type ChatMessage, type UserProfile } from '../types';
import { getItemSync } from '../utils/platformStorage';
import { ApiError } from './client';
import type { MockUser } from './mock/mockSeed';
import {
  getMockFileUrl,
  getMockPhotoUrl,
  getServerMode,
  hydrateMockMedia,
  isMockModeEnabled,
  loadMockDb,
  putMockMedia,
  resetMockDb,
  saveMockDb,
  setServerModeStore,
  type ServerMode,
} from './mock/mockStore';

export {
  getMockFileUrl,
  getMockPhotoUrl,
  getServerMode,
  hydrateMockMedia,
  isMockModeEnabled,
  resetMockDb,
  setServerModeStore,
  type ServerMode,
};

function throwError(code: number, customMsg?: string): never {
  const message = customMsg ?? ERROR_CODES[code] ?? `Error ${code}`;
  throw new ApiError(code, { status: 'error', code, message });
}

// 413 statt 5xx: Ein voller Speicher ist kein Netzwerkfehler, die Nachricht soll nicht endlos
// in der Warteschlange landen, sondern sichtbar fehlschlagen.
const STORAGE_FULL_MSG =
  'Mock-Server: Speicher voll – die Änderung konnte nicht gespeichert werden.';

function persistMockDb(db: ReturnType<typeof loadMockDb>): void {
  if (!saveMockDb(db)) throwError(413, STORAGE_FULL_MSG);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function handleMockRequest<T = ApiResponse>(
  name: string,
  params: Record<string, string | number | boolean | undefined>,
): Promise<T> {
  await delay(name === 'validatetoken' ? 500 : 150);

  const db = loadMockDb();

  const requireToken = (): MockUser => {
    const token = String(params.token ?? '');
    if (!token || token === 'invalid-token') {
      throwError(456);
    }
    let user = db.users.find((u) => u.token === token);
    if (!user) {
      const fallbackId = getItemSync('userId') ?? 'jaehit00';
      user = db.users.find((u) => u.userid.toLowerCase() === fallbackId.toLowerCase());
      if (user) {
        user.token = token;
        persistMockDb(db);
      } else {
        throwError(456);
      }
    }
    return user;
  };

  switch (name) {
    case 'ping':
      return { status: 'ok', code: 200, message: 'Pong (Mock Server)' } as T;

    case 'register': {
      const userid = String(params.userid ?? '').trim();
      const password = String(params.password ?? '');
      const nickname = String(params.nickname ?? '').trim();
      const fullname = String(params.fullname ?? '').trim();

      if (!isValidUserId(userid)) throwError(451);
      if (db.users.some((u) => u.userid.toLowerCase() === userid.toLowerCase())) throwError(452);
      if (password.length < 6) throwError(453);
      if (nickname.length < 2) throwError(466);
      if (nickname.length > 30) throwError(467);
      if (fullname.length < 2) throwError(468);
      if (fullname.length > 30) throwError(469);

      const token = `mock_tok_${userid}_${Date.now().toString(36)}`;
      const hash = `hash_${userid}_${Math.random().toString(36).slice(2, 6)}`;
      db.users.push({ userid, password, nickname, fullname, hash, token });
      persistMockDb(db);

      return { status: 'ok', code: 200, message: 'User registered', token, hash } as T;
    }

    case 'login': {
      const userid = String(params.userid ?? '').trim();
      const password = String(params.password ?? '');

      if (!isValidUserId(userid)) throwError(451);
      if (userid.toLowerCase() === 'zzzzit99') throwError(454);
      if (password === 'definitely-wrong') throwError(455);
      if (password.length < 6) throwError(453);

      let user = db.users.find((u) => u.userid.toLowerCase() === userid.toLowerCase());
      if (!user) {
        user = {
          userid,
          password,
          nickname: userid,
          fullname: isDozentUserId(userid)
            ? `Prof. ${userid} (Dozent:in)`
            : `${userid} (Studierender)`,
          hash: `hash_${userid}`,
          token: `mock_tok_${userid}_${Date.now().toString(36)}`,
        };
        db.users.push(user);
      } else {
        user.token = `mock_tok_${userid}_${Date.now().toString(36)}`;
      }
      persistMockDb(db);

      return {
        status: 'ok',
        code: 200,
        message: 'Login successful',
        token: user.token,
        hash: user.hash,
      } as T;
    }

    case 'validatetoken':
      requireToken();
      return { status: 'ok', code: 200, message: 'Token valid' } as T;

    case 'logout':
      requireToken();
      return { status: 'ok', code: 200, message: 'Logged out' } as T;

    case 'deregister': {
      const user = requireToken();
      db.users = db.users.filter((u) => u.userid !== user.userid);
      persistMockDb(db);
      return { status: 'ok', code: 200, message: 'User deregistered' } as T;
    }

    case 'getchats':
      requireToken();
      return { status: 'ok', code: 200, message: 'Chats loaded', chats: db.rooms } as unknown as T;

    case 'createchat': {
      requireToken();
      const chatname = String(params.chatname ?? '').trim();
      const ispublic = params.ispublic !== false && params.ispublic !== 'false';
      if (chatname.length < 2) throwError(462);
      if (chatname.length > 30) throwError(463);

      const chatid = db.nextChatId++;
      db.rooms.push({
        chatid,
        chatname,
        visibility: ispublic ? 'public' : 'private',
      });
      persistMockDb(db);
      return { status: 'ok', code: 200, message: 'Chat created', chatid } as unknown as T;
    }

    case 'joinchat': {
      requireToken();
      const chatid = Number(params.chatid);
      const inviteIdx = db.invites.findIndex((i) => i.chatid === chatid);
      if (inviteIdx !== -1) {
        const inv = db.invites[inviteIdx]!;
        db.invites.splice(inviteIdx, 1);
        if (!db.rooms.some((r) => r.chatid === chatid)) {
          db.rooms.push({
            chatid: inv.chatid,
            chatname: inv.chatname,
            visibility: inv.visibility ?? 'private',
          });
        }
        persistMockDb(db);
        return { status: 'ok', code: 200, message: 'Joined chat' } as T;
      }

      if (!db.rooms.some((r) => r.chatid === chatid)) {
        db.rooms.push({ chatid, chatname: `Raum #${chatid}`, visibility: 'public' });
        persistMockDb(db);
      }
      return { status: 'ok', code: 200, message: 'Joined chat' } as T;
    }

    case 'leavechat': {
      requireToken();
      const chatid = Number(params.chatid);
      if (chatid === 0) throwError(461);
      db.rooms = db.rooms.filter((r) => r.chatid !== chatid);
      persistMockDb(db);
      return { status: 'ok', code: 200, message: 'Left chat' } as T;
    }

    case 'deletechat': {
      requireToken();
      const chatid = Number(params.chatid);
      if (chatid === 0) throwError(461);
      db.rooms = db.rooms.filter((r) => r.chatid !== chatid);
      db.messages = db.messages.filter((m) => m.chatid !== chatid);
      persistMockDb(db);
      return { status: 'ok', code: 200, message: 'Deleted chat' } as T;
    }

    case 'getinvites':
      requireToken();
      return { status: 'ok', code: 200, message: 'Invites loaded', invites: db.invites } as unknown as T;

    case 'rejectinvite': {
      requireToken();
      const chatid = Number(params.chatid);
      db.invites = db.invites.filter((i) => i.chatid !== chatid);
      persistMockDb(db);
      return { status: 'ok', code: 200, message: 'Invite rejected' } as T;
    }

    case 'invite': {
      requireToken();
      const invitedhash = String(params.invitedhash ?? '');
      if (!db.users.some((u) => u.hash === invitedhash)) throwError(464);
      return { status: 'ok', code: 200, message: 'User invited' } as T;
    }

    case 'getprofiles': {
      requireToken();
      const profiles: UserProfile[] = db.users.map(({ userid, fullname, nickname, hash }) => ({
        userid,
        fullname,
        nickname,
        hash,
      }));
      return { status: 'ok', code: 200, message: 'Profiles loaded', profiles } as unknown as T;
    }

    case 'getmessages': {
      requireToken();
      const chatid = Number(params.chatid ?? 0);
      const fromid = Number(params.fromid ?? 0);
      if (chatid !== 0 && !db.rooms.some((r) => r.chatid === chatid)) {
        throwError(458);
      }
      const messages = db.messages.filter((m) => m.chatid === chatid && m.id > fromid);
      return { status: 'ok', code: 200, message: 'Messages loaded', messages } as unknown as T;
    }

    case 'postmessage': {
      const user = requireToken();
      const chatid = Number(params.chatid ?? 0);
      if (chatid !== 0 && !db.rooms.some((r) => r.chatid === chatid)) {
        throwError(458);
      }

      const id = db.nextMsgId++;
      let photoid: string | null = null;
      let fileid: string | null = null;

      try {
        if (typeof params.photo === 'string' && params.photo) {
          photoid = `photo_${id}`;
          await putMockMedia(db, 'photos', photoid, params.photo);
        }
        if (typeof params.file === 'string' && params.file) {
          fileid = `file_${id}`;
          await putMockMedia(db, 'files', fileid, params.file);
        }
      } catch (err) {
        console.warn('[HEy! Mock] Anhang konnte nicht gespeichert werden:', err);
        throwError(413, 'Mock-Server: Anhang konnte nicht gespeichert werden (Speicher voll).');
      }

      const now = new Date();
      const time = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 8)}`;

      const msg: ChatMessage = {
        id,
        chatid,
        userid: user.userid,
        usernick: user.nickname,
        userfullname: user.fullname,
        time,
        important: Boolean(params.important),
        text: String(params.text ?? ''),
        photoid,
        fileid,
        position: typeof params.position === 'string' ? params.position : null,
      };
      db.messages.push(msg);
      persistMockDb(db);

      return { status: 'ok', code: 200, message: 'Message posted' } as T;
    }

    default:
      throwError(400, `Unbekannter Befehl: ${name}`);
  }
}
