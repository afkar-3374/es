import { WebSocketServer } from 'ws';

// Live-only audio. Each socket belongs to a single microphone session and scope.
// Both users must explicitly list each other before any samples can flow.
export function attachVoice(server, db, live, settings, route='/api/voice') {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096, perMessageDeflate: false });
  const participants = new Map();
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== route) {
      if(!['/api/voice','/newbiee/api/voice'].includes(req.url))socket.destroy();
      return;
    }
    const origin = req.headers.origin;
    if (
      !origin ||
      !(
        origin === settings.PUBLIC_URL ||
        origin === settings.RENDER_EXTERNAL_URL ||
        (!settings.PUBLIC_URL && origin === 'http://' + req.headers.host)
      )
    ) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      let user,
        second = 0,
        packets = 0;
      const deadline = setTimeout(() => ws.terminate(), 6000);
      ws.on('error', () => ws.terminate());
      ws.on('close', () => {
        clearTimeout(deadline);
        if (user && participants.get(user.id) === user) participants.delete(user.id);
      });
      function routes() {
        const peers = [];
        for (const id of user.allow) {
          const peer = participants.get(id);
          if (
            !peer ||
            peer.scope !== user.scope ||
            !peer.allow.has(user.id) ||
            !(user.need.has(id) || peer.need.has(user.id)) ||
            peer.at < Date.now() - 5000 ||
            peer.ws.readyState !== 1
          )
            continue;
          if (live.canTalk(user.id, id, user.scope)) peers.push(peer);
        }
        return peers;
      }
      ws.on('message', (raw, binary) => {
        const now = Date.now();
        if (now - second >= 1000) {
          second = now;
          packets = 0;
        }
        if (++packets > 45) return ws.terminate();
        if (binary) {
          if (!user || raw.length !== 1440 || now - user.at > 5000 || participants.get(user.id) !== user) return;
          for (const peer of routes()) {
            if (peer.ws.bufferedAmount < 16384) peer.ws.send(Buffer.concat([user.prefix, raw]));
          }
          return;
        }
        let data;
        try {
          data = JSON.parse(raw.toString());
        } catch {
          return ws.terminate();
        }
        if (!user) {
          const token = req.headers.cookie?.match(/(?:^|; *)es_session=([a-f0-9]{64})/)?.[1] || data?.token;
          if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return ws.terminate();
          const id = db.session(token);
          if (!id || typeof data.scope !== 'string' || data.scope.length > 64) return ws.terminate();
          deadline.refresh();
          participants.get(id)?.ws.terminate();
          user = {
            id,
            ws,
            token,
            scope: data.scope,
            allow: new Set(),
            need: new Set(),
            at: now,
            prefix: Buffer.from(id + '\n'),
          };
          participants.set(id, user);
          return;
        }
        if (
          participants.get(user.id) !== user ||
          db.session(user.token) !== user.id ||
          !Array.isArray(data?.allow) ||
          !Array.isArray(data.need) ||
          data.allow.length > 16 ||
          data.need.length > 16
        )
          return ws.terminate();
        deadline.refresh();
        user.at = now;
        user.allow = new Set(data.allow);
        user.need = new Set(data.need);
        ws.send(JSON.stringify(routes().map((peer) => peer.id)));
      });
    });
  });
}
