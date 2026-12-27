import { alertTown, scene, apiOrigin, sessionHeaders, api, refresh, town } from './client';
type Packet = { event: string; payload: Record<string, unknown> };
export function connect(dispatch: (ev: string, payload: Record<string, unknown>) => void, status: (up: boolean) => void) {
  const controller = new AbortController();
  let retry = 0;
  let stream: AbortController | undefined;
  let lastPacket = 0;
  let failures = 0;
  // The server sends a heartbeat every 15 s, even in an empty town.
  const wake = () => {
    if (controller.signal.aborted || document.hidden) return;
    if (stream && Date.now()-lastPacket>40000) stream.abort();
    else if (!stream && retry && navigator.onLine) {
      clearTimeout(retry);
      void listen();
    }
  };
  window.addEventListener('online',wake,{signal:controller.signal});
  document.addEventListener('visibilitychange',wake,{signal:controller.signal});
  const watchdog=window.setInterval(()=>{
    if(stream && Date.now()-lastPacket>40000) stream.abort();
  },5000);
  controller.signal.addEventListener('abort',()=>{
    clearInterval(watchdog);
    stream?.abort();
  });
  let pending = 0;
  const receive = (data:string) => {
    const { event, payload } = JSON.parse(data);
    if (event === 'revoked') {
      controller.abort();
      location.reload();
      return;
    }
    if (event === 'ready') {
      failures=0;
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
    if(stream || controller.signal.aborted)return;
    retry=0;
    stream=new AbortController();
    lastPacket=Date.now();
    let delay=Math.min(12000,1000*2**Math.min(4,failures++))+Math.random()*400;
    try {
      const response = await fetch(apiOrigin + '/api/live' + (scene.room ? '?room='+scene.room : ''), {
        headers: sessionHeaders(), signal: stream.signal, cache: 'no-store'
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
        lastPacket=Date.now();
        const frames = (buffer + value).split('\n\n');
        buffer = frames.pop()!;
        for (const frame of frames) if (frame.startsWith('data: ')) receive(frame.slice(6));
      }
    } catch { /* reconnect below */ }
    stream=undefined;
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
