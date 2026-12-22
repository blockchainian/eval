import { useEffect, useState } from 'react';

/** Returns `text` once it has stopped changing for `delayMs`. */
export function useDebouncedText(text: string, delayMs: number): string {
  const [debouncedText, setDebouncedText] = useState(text);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedText(text), delayMs);
    return () => clearTimeout(timer);
  }, [text, delayMs]);

  return debouncedText;
}
