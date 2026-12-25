import { useEffect, useState } from 'react';
import { apiOrigin, sessionHeaders } from './client';

export function useMedia(id: string) {
  const [src, set] = useState('');
  useEffect(() => {
    set('');
    if (!/^[a-f0-9]{64}$/.test(id)) return;
    const controller = new AbortController();
    let url = '';
    fetch(apiOrigin + '/api/media/' + id, { headers: sessionHeaders(), signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const blob = await response.blob();
        if (!controller.signal.aborted) {
          url = URL.createObjectURL(blob);
          set(url);
        }
      }).catch(() => {});
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return src;
}
export function Postcard({ id }: { id: string }) {
  const src = useMedia(id);
  return src ? <img alt="Town postcard" src={src} /> : null;
}
