import { apiOrigin, sessionHeaders } from '../town/client';

type Playback = { gain: GainNode; next: number };
const decoder = new TextDecoder();

export class VoiceRelay {
  ids = new Set<string>();
  private ws?: WebSocket;
  private retry = 0;
  private loading = false;
  private capture?: AudioWorkletNode;
  private source?: MediaStreamAudioSourceNode;
  private players = new Map<string, Playback>();
  private allowed: string[] = [];
  constructor(
    private ctx: AudioContext,
    private mic: MediaStream,
    private output: AudioNode,
    private scope: string,
    private volume: (id: string) => number,
    private changed: () => void,
  ) {}

  private async startCapture() {
    if (this.loading || this.capture) return;
    this.loading = true;
    try {
      await this.ctx.audioWorklet.addModule('/voice-capture.js');
      if (!this.ids.size) return;
      const node = (this.capture = new AudioWorkletNode(this.ctx, 'voice-capture'));
      node.port.onmessage = ({ data }) => {
        if (
          this.ws?.readyState === WebSocket.OPEN &&
          this.ws.bufferedAmount < 8192 &&
          [...this.ids].some((id) => this.volume(id) > 0)
        )
          this.ws.send(data);
      };
      this.source = this.ctx.createMediaStreamSource(this.mic);
      this.source.connect(node).connect(this.ctx.destination);
    } catch {
      this.setPeers([]);
      console.warn('Voice relay capture unavailable');
    } finally {
      this.loading = false;
    }
  }

  private setPeers(ids: string[]) {
    if (ids.length === this.ids.size && ids.every((id) => this.ids.has(id))) return;
    this.ids = new Set(ids);
    for (const [id, p] of this.players)
      if (!this.ids.has(id)) {
        p.gain.disconnect();
        this.players.delete(id);
      }
    if (ids.length) void this.startCapture();
    else {
      this.source?.disconnect();
      this.capture?.port.close();
      this.capture?.disconnect();
      this.capture = undefined;
    }
    this.changed();
  }

  private play(data: ArrayBuffer) {
    const bytes = new Uint8Array(data);
    const start = bytes.indexOf(10) + 1;
    if (!start || bytes.length - start !== 1440) return;
    const id = decoder.decode(bytes.subarray(0, start - 1));
    if (!this.ids.has(id) || !this.volume(id) || this.ctx.state !== 'running') return;
    let p = this.players.get(id);
    if (!p) {
      p = { gain: this.ctx.createGain(), next: 0 };
      p.gain.connect(this.output);
      this.players.set(id, p);
    }
    p.gain.gain.value = this.volume(id);
    const buffer = this.ctx.createBuffer(1, 720, 12000);
    const out = buffer.getChannelData(0),
      samples = new Int16Array(data.slice(start));
    for (let i = 0; i < samples.length; i++) out[i] = samples[i] / 32768;
    const now = this.ctx.currentTime;
    if (p.next > now + 0.35) return;
    if (p.next < now) p.next = now + 0.1;
    const node = this.ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(p.gain);
    node.start(p.next);
    p.next += buffer.duration;
  }

  sync(allow: string[], need: string[]) {
    this.allowed = allow;
    this.setPeers([...this.ids].filter((id) => allow.includes(id)));
    if (!allow.length) return this.close();
    if (!this.ws && Date.now() > this.retry) {
      const url = new URL('/api/voice', apiOrigin || location.origin);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = (this.ws = new WebSocket(url));
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        if (this.ws === ws)
          ws.send(JSON.stringify({ token: sessionHeaders().Authorization?.slice(7), scope: this.scope }));
      };
      ws.onmessage = ({ data }) => {
        if (this.ws !== ws) return;
        if (typeof data === 'string')
          this.setPeers(JSON.parse(data).filter((id: string) => this.allowed.includes(id) && this.volume(id)));
        else this.play(data);
      };
      ws.onclose = () => {
        if (this.ws === ws) {
          this.retry = Date.now() + 3000;
          this.close();
        }
      };
    }
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify({ allow, need }));
  }

  close() {
    this.ws?.close();
    this.ws = undefined;
    this.setPeers([]);
  }
}
