import type { Module } from '../../data/catalog';
import { getActiveSemesterCode } from '../semesterConfig';

export const MAX_CHATNAME_LENGTH = 30;

/**
 * Matches "_", ":", and "::" delimiter formats so names stay under the 30-char server limit
 * and avoid Error 402 (Illegal characters in parameter) on the HSE Live & Backup servers.
 */
export const MOD_REGEX =
  /^(?:(?<sem>[A-Z]{2}\d{2})(?:::?|_))?MOD(?:::?|_)(?<mod>.+?)(?:(?:::?|_)(?<kind>MAIN|SUB[SEP]?)(?:(?:::?|_)(?<sub>.+))?)?$/i;

export const CUSTOM_REGEX = /^(?:(?<sem>[A-Z]{2}\d{2})(?:::?|_))?CUSTOM(?:::?|_)(?<name>.+)$/i;

const PIN_TOGGLE_REGEX = /^\[PIN_TOGGLE::(?<targetId>[^:]+)::(?<state>0|1)\]$/i;

/**
 * Sanitizes a token so it only contains ASCII letters, digits, and underscores
 * to comply with the HSE server's parameter validation (Error 402).
 */
export function sanitizeServerToken(s: string): string {
  return s
    .trim()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae')
    .replace(/Ö/g, 'Oe')
    .replace(/Ü/g, 'Ue')
    .replace(/ß/g, 'ss')
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export function buildPinToggleCommand(targetMsgId: string, important: boolean): string {
  return `[PIN_TOGGLE::${targetMsgId}::${important ? '1' : '0'}]`;
}

export function parsePinToggleCommand(
  rawText?: string,
): { targetMsgId: string; important: boolean } | null {
  if (!rawText) return null;
  const m = rawText.trim().match(PIN_TOGGLE_REGEX);
  if (!m || !m.groups) return null;
  return {
    targetMsgId: m.groups.targetId,
    important: m.groups.state === '1',
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = Math.round(bytes / 1024);
  if (kb < 1024) return `${kb} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function clampRoomName(name: string): string {
  return name.slice(0, MAX_CHATNAME_LENGTH);
}

export function buildModuleMainRoomName(
  mod: Module,
  semCode: string = getActiveSemesterCode(),
): string {
  const modKey = sanitizeServerToken(mod.slug || mod.short).slice(0, 14) || 'Modul';
  return clampRoomName(`${semCode.toUpperCase()}_MOD_${modKey}_MAIN`);
}

function buildSubgroupPrefix(mod: Module, type: string, semCode: string): string {
  const modKey = sanitizeServerToken(mod.slug || mod.short).slice(0, 10) || 'Mod';
  const kind = type === 'Übungsblatt' ? 'SUBE' : type === 'Projekt' ? 'SUBP' : 'SUBS';
  return `${semCode.toUpperCase()}_MOD_${modKey}_${kind}_`;
}

/**
 * Number of characters left for the subgroup name after the server prefix
 * (e.g. "WS26_MOD_Mathe_1_SUBS_"), so the room name stays within 30 characters.
 */
export function getSubgroupNameBudget(
  mod: Module,
  type = 'Lerngruppe',
  semCode: string = getActiveSemesterCode(),
): number {
  return Math.max(2, MAX_CHATNAME_LENGTH - buildSubgroupPrefix(mod, type, semCode).length);
}

/** Length of a subgroup name as it is stored on the server (umlauts become two letters). */
export function getStoredNameLength(name: string): number {
  return sanitizeServerToken(name).length;
}

export function buildSubgroupRoomName(
  mod: Module,
  subgroupName: string,
  type = 'Lerngruppe',
  semCode: string = getActiveSemesterCode(),
): string {
  const prefix = buildSubgroupPrefix(mod, type, semCode);
  const maxSubLen = getSubgroupNameBudget(mod, type, semCode);
  const subKey = sanitizeServerToken(subgroupName).slice(0, maxSubLen) || 'Gruppe';
  return clampRoomName(`${prefix}${subKey}`);
}

/**
 * Display name of a subgroup exactly as other members will see it after the
 * room list is reloaded (shortened, umlauts replaced, underscores as spaces).
 */
export function getStoredSubgroupName(
  mod: Module,
  subgroupName: string,
  type = 'Lerngruppe',
  semCode: string = getActiveSemesterCode(),
): string {
  const prefix = buildSubgroupPrefix(mod, type, semCode);
  const raw = buildSubgroupRoomName(mod, subgroupName, type, semCode);
  return raw.slice(prefix.length).replace(/_/g, ' ').trim();
}

export function buildCustomGroupRoomName(groupName: string): string {
  const prefix = 'CUSTOM_';
  const maxLen = MAX_CHATNAME_LENGTH - prefix.length;
  const key = sanitizeServerToken(groupName).slice(0, maxLen) || 'Gruppe';
  return clampRoomName(`${prefix}${key}`);
}
