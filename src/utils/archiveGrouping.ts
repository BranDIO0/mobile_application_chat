import type { Channel } from '../data/catalog';
import { formatSemesterHeading, getSemesterSortKey } from './semesterConfig';

export interface ArchivedSemesterSection {
  semCode: string;
  heading: string;
  totalRooms: number;
  groups: Array<{ id: string; title: string; items: Channel[] }>;
}

/**
 * Bundles archived channels under semester/year section headings sorted newest-first,
 * grouped by module inside each semester.
 */
export function groupArchivedChannelsBySemester(archived: Channel[]): ArchivedSemesterSection[] {
  const semesterBucketsMap = new Map<
    string,
    {
      semCode: string;
      heading: string;
      sortKey: number;
      totalRooms: number;
      modulesMap: Map<string, { id: string; title: string; items: Channel[] }>;
    }
  >();

  for (const ch of archived) {
    const semCode = (ch.semesterCode ?? 'SS25').toUpperCase();
    let bucket = semesterBucketsMap.get(semCode);
    if (!bucket) {
      bucket = {
        semCode,
        heading: formatSemesterHeading(semCode),
        sortKey: getSemesterSortKey(semCode),
        totalRooms: 0,
        modulesMap: new Map(),
      };
      semesterBucketsMap.set(semCode, bucket);
    }
    bucket.totalRooms += 1;

    const grpId = ch.archivedModuleId ?? `arch_${semCode}_${ch.id}`;
    const rawModTitle = (ch.archivedModuleTitle ?? ch.name).replace(
      /\s*\((?:WS|SS)[^)]+\)\s*$/i,
      '',
    );
    const existingMod = bucket.modulesMap.get(grpId);
    if (existingMod) {
      existingMod.items.push(ch);
    } else {
      bucket.modulesMap.set(grpId, { id: grpId, title: rawModTitle, items: [ch] });
    }
  }

  return Array.from(semesterBucketsMap.values())
    .sort((a, b) => b.sortKey - a.sortKey)
    .map((b) => ({
      semCode: b.semCode,
      heading: b.heading,
      totalRooms: b.totalRooms,
      groups: Array.from(b.modulesMap.values()),
    }));
}
