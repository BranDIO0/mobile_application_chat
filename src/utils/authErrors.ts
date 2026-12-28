/**
 * Issue #137: Understandable messages for login and registration, without technical
 * error codes. The code is only written to the developer console.
 */
const AUTH_ERROR_MESSAGES: Record<number, string> = {
  451: 'Ungültiges Kürzel. Studierende: 6 Buchstaben + 2 Ziffern (z. B. jaehit00), Dozierende: 6 Buchstaben (z. B. chkohl).',
  452: 'Dieses Kürzel ist bereits registriert. Bitte melde dich an.',
  453: 'Das Passwort ist zu kurz (mindestens 6 Zeichen).',
  454: 'Zu diesem Kürzel gibt es noch kein Konto. Bitte registriere dich zuerst.',
  455: 'Das Passwort ist falsch.',
  456: 'Deine Sitzung ist abgelaufen. Bitte melde dich erneut an.',
};

const SERVER_UNAVAILABLE =
  'Der Chat-Server ist gerade nicht erreichbar. Bitte versuche es später noch einmal.';

/** Removes prefixes like "Fehler 452: ", "HTTP 404: " or "Serverfehler (502): ". */
function stripErrorCode(message: string): string {
  return message.replace(/^(?:Fehler|HTTP|Serverfehler)\s*\(?\d{3}\)?\s*:\s*/i, '').trim();
}

/**
 * @param code     HTTP/application status code of the failed request, if any
 * @param fallback Generic message from `formatError` for all other cases
 */
export function getAuthErrorMessage(code: number | undefined, fallback: string): string {
  if (code !== undefined) {
    const mapped = AUTH_ERROR_MESSAGES[code];
    if (mapped) return mapped;
    if (code >= 500) return SERVER_UNAVAILABLE;
  }
  return stripErrorCode(fallback) || fallback;
}
