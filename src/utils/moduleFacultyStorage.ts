import { isFacultyId, type FacultyId } from '../data/faculties';
import { getItemSync, removeItemSync, setItemSync } from './platformStorage';

const MODULE_FACULTY_STORAGE_KEY = 'hey_chat_module_faculties_v1';

export function loadModuleFacultyOverrides(): Record<string, FacultyId> {
  try {
    const raw = getItemSync(MODULE_FACULTY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, FacultyId> = {};
    for (const [key, val] of Object.entries(parsed as Record<string, unknown>)) {
      if (isFacultyId(val)) result[key] = val;
    }
    return result;
  } catch {
    return {};
  }
}

export function saveModuleFacultyOverride(moduleId: string, facultyId: FacultyId): void {
  try {
    const current = loadModuleFacultyOverrides();
    current[moduleId] = facultyId;
    setItemSync(MODULE_FACULTY_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota errors
  }
}

export function clearModuleFacultyOverrides(): void {
  removeItemSync(MODULE_FACULTY_STORAGE_KEY);
}
