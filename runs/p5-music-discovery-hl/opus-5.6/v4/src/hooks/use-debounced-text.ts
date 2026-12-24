import { useEffect, useState } from 'react';

/** Follows `text` once it has stopped changing for `delayMs`. */
export function useDebouncedText(text: string, delayMs: number): string {
  const [settledText, setSettledText] = useState(text);

  useEffect(() => {
    const timer = setTimeout(() => setSettledText(text), delayMs);
    return () => clearTimeout(timer);
  }, [text, delayMs]);

  return settledText;
}
