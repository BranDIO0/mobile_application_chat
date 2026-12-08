import { useEffect, useState } from 'react';

/**
 * Debounces string input by `delayMs` while resetting immediately when cleared.
 */
export function useDebouncedValue(value: string, delayMs = 180): string {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(value);
    }, delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return value.trim() === '' ? '' : debounced;
}
