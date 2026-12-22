import { useEffect } from 'react';
import { site } from './content/site.js';

// The browser tab title, e.g. "Projects · Eesha Imran". No name = just your name (the pond).
export function useTitle(name) {
  useEffect(() => {
    document.title = name ? `${name} · ${site.name}` : `${site.name} · Portfolio`;
  }, [name]);
}
