import { alertTown, scene, apiOrigin, sessionHeaders, api, refresh, town } from './client';
type Packet = { event: string; payload: Record<string, unknown> };
export function connect(dispatch: (ev: string, payload: Record<string, unknown>) => void, status: (up: boolean) => void) {
  const controller = new AbortController();
  let retry = 0;
  let pending = 0;
  const receive = (data:string) => {
    const { event, payload } = JSON.parse(data);
    if (event === 'revoked') {
      controller.abort();
      location.reload();
      return;
    }
    if (event === 'ready') {
      status(true);
      refresh().catch(() => {});
      return;
    }
    if (event === 'update') {
      if (payload?.rev && payload.rev<=town().rev) return;
      if (!pending)
        pending = window.setTimeout(() => {
          pending = 0;
          refresh().catch(() => {});
        }, 250);
      return;
    }
    dispatch(event, payload);
  };
  // EventSource cannot carry the session header across origins.
  async function listen() {
    let delay=2000;
    try {
      const response = await fetch(apiOrigin + '/api/live' + (scene.room ? '?room='+scene.room : ''), {
        headers: sessionHeaders(), signal: controller.signal, cache: 'no-store'
      });
      if (response.status===503) {
        alertTown('Town is full. Retrying in 10 seconds.');
        delay=10000;
      }
      if (response.status===400) await refresh();
      if (!response.ok || !response.body) throw Error('Disconnected');
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      for (;;) {
        const {value, done} = await reader.read();
        if (done) break;
        const frames = (buffer + value).split('\n\n');
        buffer = frames.pop()!;
        for (const frame of frames) if (frame.startsWith('data: ')) receive(frame.slice(6));
      }
    } catch { /* reconnect below */ }
    if (!controller.signal.aborted) {
      status(false);
      retry = window.setTimeout(listen, delay);
    }
  }
  void listen();
  return {
    send(packet: Packet) {
      if (!town().id) return;
      api('signal', packet).catch(() => {});
    },
    close() {
      controller.abort();
      window.clearTimeout(retry);
      window.clearTimeout(pending);
    },
  };
}
