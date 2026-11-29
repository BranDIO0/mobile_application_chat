import { useEffect, useState } from 'react';

/**
 * Gibt `value` erst zurück, wenn er sich `delay` ms lang nicht geändert hat.
 * So wird beim Tippen nicht bei jedem Buchstaben neu gesucht (Issue #33, AC 5).
 */
export function useDebouncedValue<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}
