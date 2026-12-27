import { useEffect, useState } from 'react';

/** Returns the text once it has stopped changing for `delayMs`. */
export function useDebouncedText(text: string, delayMs: number): string {
  const [debouncedText, setDebouncedText] = useState(text);

  useEffect(() => {
    const timeoutId = setTimeout(() => setDebouncedText(text), delayMs);

    return () => clearTimeout(timeoutId);
  }, [text, delayMs]);

  return debouncedText;
}
