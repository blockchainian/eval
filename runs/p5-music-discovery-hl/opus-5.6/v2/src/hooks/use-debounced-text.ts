import { useEffect, useState } from 'react';

/** Returns the text once it has stopped changing; clearing it applies at once. */
export function useDebouncedText(text: string, delayMs: number): string {
  const [debouncedText, setDebouncedText] = useState(text);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedText(text), text === '' ? 0 : delayMs);

    return () => clearTimeout(timer);
  }, [text, delayMs]);

  return text === '' ? '' : debouncedText;
}
