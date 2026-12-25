import { api, refresh, town } from './client';
type Packet = { event: string; payload: Record<string, unknown> };
export function connect(dispatch: (ev: string, payload: Record<string, unknown>) => void, status: (up: boolean) => void) {
  const stream = new EventSource('/api/live');
  let pending = 0;
  stream.onmessage = (e) => {
    const { event, payload } = JSON.parse(e.data);
    if (event === 'ready') {
      status(true);
      refresh().catch(() => {});
      return;
    }
    if (event === 'update') {
      if (!pending)
        pending = window.setTimeout(() => {
          pending = 0;
          refresh().catch(() => {});
        }, 250);
      return;
    }
    dispatch(event, payload);
  };
  stream.onerror = () => status(false);
  return {
    send(packet: Packet) {
      if (!town().id) return;
      api('signal', packet).catch(() => {});
    },
    close() {
      stream.close();
      window.clearTimeout(pending);
    },
  };
}
