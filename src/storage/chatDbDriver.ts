/**
 * TypeScript module resolution entrypoint for platform-specific chat DB drivers.
 * Metro automatically resolves `chatDbDriver.native.ts` (expo-sqlite) on iOS/Android
 * and `chatDbDriver.web.ts` (IndexedDB) on Web.
 */
export { createPlatformChatDbDriver } from './chatDbDriver.web';
