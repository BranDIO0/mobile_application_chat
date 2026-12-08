import {
  ERROR_CODES,
  type ApiResponse,
  type ChatMessage,
  type ChatParticipant,
  type ChatRoom,
  type UserProfile,
} from '../types';
import { getItemSync } from '../utils/platformStorage';
import { ApiError } from './client';
import type { MockDb, MockUser } from './mock/mockSeed';
import {
  getMockFileUrl,
  getMockPhotoUrl,
  getServerMode,
  isMockModeEnabled,
  loadMockDb,
  resetMockDb,
  saveMockDb,
  setServerModeStore,
  type ServerMode,
} from './mock/mockStore';

export {
  getMockFileUrl,
  getMockPhotoUrl,
  getServerMode,
  isMockModeEnabled,
  resetMockDb,
  setServerModeStore,
  type ServerMode,
};

const USER_ID_REGEX = /^[a-zA-Z]{4}it\d{2}$/;

/**
 * Eigentümer der Demo-Räume im Mockup (Issue #59).
 * Der echte HSE-Server liefert zu jedem Raum den Owner mit und erlaubt `deletechat` nur ihm
 * (sonst Fehler 460). Damit sich das auch im Mockup testen lässt, bekommen einige Demo-Räume
 * einen festen Owner: 'self' = die angemeldete Person, sonst die User-ID einer anderen Person.
 * Räume ohne Eintrag haben – wie bisher – keinen bekannten Owner.
 */
const SEED_ROOM_OWNERS: Record<number, { chatname: string; owner: 'self' | string }> = {
  2: { chatname: 'WS26:MOD:Mathe_1:SUB:Lerngruppe_A', owner: 'self' },
  3: { chatname: 'WS26:MOD:Mathe_1:SUB:Übungsblatt_3', owner: 'abcdit09' },
  6: { chatname: 'CUSTOM:Webtech-Proj.', owner: 'self' },
};

function toParticipant(u: MockUser): ChatParticipant {
  return { hash: u.hash, nickname: u.nickname, fullname: u.fullname, userid: u.userid };
}

function participantFor(db: MockDb, userid: string): ChatParticipant {
  const u = db.users.find((x) => x.userid.toLowerCase() === userid.toLowerCase());
  return u ? toParticipant(u) : { hash: '', nickname: userid, fullname: userid, userid };
}

/** Owner eines Raums im Mockup – gespeichert, aus der Demo-Liste oder unbekannt. */
function resolveRoomOwner(db: MockDb, room: ChatRoom, me: MockUser): ChatParticipant | undefined {
  if (room.owner && !Array.isArray(room.owner)) return room.owner;
  const seed = SEED_ROOM_OWNERS[room.chatid];
  if (!seed || seed.chatname !== room.chatname) return undefined;
  return seed.owner === 'self' ? toParticipant(me) : participantFor(db, seed.owner);
}

function throwError(code: number, customMsg?: string): never {
  const message = customMsg ?? ERROR_CODES[code] ?? `Error ${code}`;
  throw new ApiError(code, { status: 'error', code, message });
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
        saveMockDb(db);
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

      if (!USER_ID_REGEX.test(userid)) throwError(451);
      if (db.users.some((u) => u.userid.toLowerCase() === userid.toLowerCase())) throwError(452);
      if (password.length < 6) throwError(453);
      if (nickname.length < 2) throwError(466);
      if (nickname.length > 30) throwError(467);
      if (fullname.length < 2) throwError(468);
      if (fullname.length > 30) throwError(469);

      const token = `mock_tok_${userid}_${Date.now().toString(36)}`;
      const hash = `hash_${userid}_${Math.random().toString(36).slice(2, 6)}`;
      db.users.push({ userid, password, nickname, fullname, hash, token });
      saveMockDb(db);

      return { status: 'ok', code: 200, message: 'User registered', token, hash } as T;
    }

    case 'login': {
      const userid = String(params.userid ?? '').trim();
      const password = String(params.password ?? '');

      if (!USER_ID_REGEX.test(userid)) throwError(451);
      if (userid.toLowerCase() === 'zzzzit99') throwError(454);
      if (password === 'definitely-wrong') throwError(455);
      if (password.length < 6) throwError(453);

      let user = db.users.find((u) => u.userid.toLowerCase() === userid.toLowerCase());
      if (!user) {
        user = {
          userid,
          password,
          nickname: userid,
          fullname: `${userid} (Studierender)`,
          hash: `hash_${userid}`,
          token: `mock_tok_${userid}_${Date.now().toString(36)}`,
        };
        db.users.push(user);
      } else {
        user.token = `mock_tok_${userid}_${Date.now().toString(36)}`;
      }
      saveMockDb(db);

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
      saveMockDb(db);
      return { status: 'ok', code: 200, message: 'User deregistered' } as T;
    }

    case 'getchats': {
      const me = requireToken();
      const chats = db.rooms.map((r) => {
        const owner = resolveRoomOwner(db, r, me);
        return owner ? { ...r, owner } : r;
      });
      return { status: 'ok', code: 200, message: 'Chats loaded', chats } as unknown as T;
    }

    case 'createchat': {
      const me = requireToken();
      const chatname = String(params.chatname ?? '').trim();
      const ispublic = params.ispublic !== false && params.ispublic !== 'false';
      if (chatname.length < 2) throwError(462);
      if (chatname.length > 30) throwError(463);

      const chatid = db.nextChatId++;
      db.rooms.push({
        chatid,
        chatname,
        visibility: ispublic ? 'public' : 'private',
        owner: toParticipant(me),
      });
      saveMockDb(db);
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
            // Wer einlädt, ist Owner des Raums (Issue #59)
            ...(inv.owner
              ? { owner: inv.owner }
              : inv.userid
                ? { owner: participantFor(db, inv.userid) }
                : {}),
          });
        }
        saveMockDb(db);
        return { status: 'ok', code: 200, message: 'Joined chat' } as T;
      }

      if (!db.rooms.some((r) => r.chatid === chatid)) {
        db.rooms.push({ chatid, chatname: `Raum #${chatid}`, visibility: 'public' });
        saveMockDb(db);
      }
      return { status: 'ok', code: 200, message: 'Joined chat' } as T;
    }

    case 'leavechat': {
      requireToken();
      const chatid = Number(params.chatid);
      if (chatid === 0) throwError(461);
      db.rooms = db.rooms.filter((r) => r.chatid !== chatid);
      saveMockDb(db);
      return { status: 'ok', code: 200, message: 'Left chat' } as T;
    }

    case 'deletechat': {
      const me = requireToken();
      const chatid = Number(params.chatid);
      if (chatid === 0) throwError(461);
      // Wie der echte HSE-Server: nur der Owner darf einen Raum löschen (Issue #59)
      const room = db.rooms.find((r) => r.chatid === chatid);
      const owner = room ? resolveRoomOwner(db, room, me) : undefined;
      if (owner && owner.userid.toLowerCase() !== me.userid.toLowerCase()) throwError(460);
      db.rooms = db.rooms.filter((r) => r.chatid !== chatid);
      db.messages = db.messages.filter((m) => m.chatid !== chatid);
      saveMockDb(db);
      return { status: 'ok', code: 200, message: 'Deleted chat' } as T;
    }

    case 'getinvites':
      requireToken();
      return { status: 'ok', code: 200, message: 'Invites loaded', invites: db.invites } as unknown as T;

    case 'rejectinvite': {
      requireToken();
      const chatid = Number(params.chatid);
      db.invites = db.invites.filter((i) => i.chatid !== chatid);
      saveMockDb(db);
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

      if (typeof params.photo === 'string' && params.photo) {
        photoid = `photo_${id}`;
        db.photos[photoid] = params.photo;
      }
      if (typeof params.file === 'string' && params.file) {
        fileid = `file_${id}`;
        db.files[fileid] = params.file;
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
      saveMockDb(db);

      return { status: 'ok', code: 200, message: 'Message posted' } as T;
    }

    default:
      throwError(400, `Unbekannter Befehl: ${name}`);
  }
}
