import { scene, town, isMuted } from '../town/client';
import { world } from '../world/state';
import { useSyncExternalStore } from 'react';
import { hooks, me, net, peers } from './net';

import { VoiceRelay } from './voiceRelay';

// Prefer direct WebRTC. Either side can request temporary town relay audio.
const ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
/** Direct connections get heavy past this many; the closest people beyond it wait their turn. */
const MAX_CALLS = 16;
const RETRY = 4000;

export type MicState = 'off' | 'asking' | 'on' | 'muted' | 'blocked';

interface Call {
  pc: RTCPeerConnection;
  audio: HTMLAudioElement;
  analyser: AnalyserNode | null;
  level: number;
  gain: GainNode;
  since: number;
}

const calls = new Map<string, Call>();
let mic: MediaStream | null = null;
let micState = 'off' as MicState;
let started = false;
let micAttempt = 0;
let ctx: AudioContext | null = null;
let mine: AnalyserNode | null = null;
let myLevel = 0;
const buf = new Uint8Array(256);

let output: AnalyserNode;
let relay: VoiceRelay | undefined;
const waiting = new Map<string, number>();
const listeners = new Set<() => void>();
function direct(id: string) {
  const call = calls.get(id);
  return call?.pc.connectionState === 'connected' && !!call.analyser && !call.pc.getReceivers()[0]?.track.muted;
}
function volume(id: string) {
  if (!eligible(id)) return 0;
  if (scene.call) return 1;
  const p = peers.get(id)!;
  return Math.max(0.4, Math.min(1, (14 - Math.hypot(p.x - world.player.x, p.z - world.player.z)) / 9));
}
function refresh() {
  for (const [id, c] of calls) c.gain.gain.value = relay?.ids.has(id) ? 0 : volume(id);
  emit();
}
let snap = { mic: micState, talking: 0, relayed: 0, suspended: false };
function emit() {
  const ids = new Set(relay?.ids);
  for (const id of calls.keys()) if (direct(id)) ids.add(id);
  snap = { mic: micState, talking: ids.size, relayed: relay?.ids.size ?? 0, suspended: ctx?.state !== 'running' };
  listeners.forEach((l) => l());
}

const DEBUG = new URLSearchParams(location.search).has('debug');
const log = (...a: unknown[]) => DEBUG && console.warn('[voice]', ...a);

function audioCtx() {
  if (!ctx) {
    const AC =
      window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    output = ctx.createAnalyser();
    output.fftSize = 256;
    output.connect(ctx.destination);
    ctx.onstatechange = emit;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  return ctx;
}

function meter(stream: MediaStream) {
  try {
    const a = audioCtx().createAnalyser();
    a.fftSize = 256;
    audioCtx().createMediaStreamSource(stream).connect(a);
    return a;
  } catch {
    return null;
  }
}

function loudness(a: AnalyserNode | null) {
  if (!a) return 0;
  a.getByteTimeDomainData(buf);
  let sum = 0;
  for (let i = 0; i < a.fftSize; i++) sum += (buf[i] - 128) ** 2;
  return Math.sqrt(sum / a.fftSize) / 128;
}

/** Wait (briefly) until the connection knows its addresses, so one message carries them all. */
function gathered(pc: RTCPeerConnection) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise<void>((done) => {
    const t = setTimeout(done, 2500);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(t);
        done();
      }
    });
  });
}

function hangUp(id: string) {
  const c = calls.get(id);
  if (!c) return;
  calls.delete(id);
  c.gain.disconnect();
  c.pc.close();
  c.audio.srcObject = null;
  c.audio.remove();
  emit();
}

function attachMic(pc: RTCPeerConnection) {
  if (mic && pc.signalingState !== 'closed') pc.addTrack(mic.getAudioTracks()[0], mic);
}

function newCall(id: string, offering: boolean): Call {
  hangUp(id);
  const pc = new RTCPeerConnection({ iceServers: ICE });
  const audio = document.createElement('audio');
  audio.autoplay = true;
  audio.setAttribute('playsinline', '');
  document.body.appendChild(audio);
  // Keep the stream attached for Chromium, with one audible path via Web Audio.
  audio.muted = true;
  const gain = audioCtx().createGain();
  gain.gain.value = volume(id);
  gain.connect(output);
  const call: Call = { pc, audio, analyser: null, level: 0, gain, since: Date.now() };
  if (offering) attachMic(pc);
  pc.ontrack = (e) => {
    const stream = e.streams[0] ?? new MediaStream([e.track]);
    audio.srcObject = stream;
    audio.play().catch(() => {});
    call.analyser = meter(stream);
    call.analyser?.connect(gain);
    e.track.onunmute = emit;
    e.track.onmute = emit;
  };
  pc.onconnectionstatechange = () => {
    log(id, pc.connectionState);
    emit();
    if (pc.connectionState === 'failed' && calls.get(id) === call) {
      hangUp(id);
    }
  };
  calls.set(id, call);
  emit();
  return call;
}

export const voiceGroup={id:''}
function eligible(id: string) {
  if(voiceGroup.id&&!town().groups.some(g=>g.id===voiceGroup.id&&g.members.includes(id)&&g.members.includes(me.id)))return false

  if (!started || !town().id || micState !== 'on' || isMuted(id)) return false;
  if (scene.call) return id === scene.call;
  const p = peers.get(id);
  return (
    !!p && p.room === scene.room && Math.hypot(p.x - world.player.x, p.y - world.player.y, p.z - world.player.z) < 14
  );
}
async function dial(id: string) {
  if (!window.RTCPeerConnection || !eligible(id) || calls.size >= MAX_CALLS) return;
  const call = newCall(id, true);

  try {
    await call.pc.setLocalDescription(await call.pc.createOffer());
    await gathered(call.pc);
    if (calls.get(id) !== call) return;
    net.direct(id, { v: 'offer', sdp: call.pc.localDescription?.sdp });
  } catch (e) {
    log('offer failed', e);
  }
}

async function onDirect(from: string, d: Record<string, unknown>) {
  if (!window.RTCPeerConnection || !eligible(from) || typeof d.sdp !== 'string' || d.sdp.length > 20000) return;
  try {
    if (d.v === 'off') {
      hangUp(from);
      return;
    }
    if (d.v === 'offer') {
      if (calls.size >= MAX_CALLS && !calls.has(from)) return;
      const call = newCall(from, false);
      await call.pc.setRemoteDescription({ type: 'offer', sdp: d.sdp });
      attachMic(call.pc);
      await call.pc.setLocalDescription(await call.pc.createAnswer());
      await gathered(call.pc);
      if (calls.get(from) !== call) return;
      net.direct(from, { v: 'answer', sdp: call.pc.localDescription?.sdp });
    } else if (d.v === 'answer') {
      const call = calls.get(from);
      if (call && call.pc.signalingState === 'have-local-offer')
        await call.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp });
    } else if (d.v === 'call') {
      // they'd like us to ring them (we have the smaller id)
      if (me.id < from) dial(from);
    }
  } catch (e) {
    log('setup failed', e);
  }
}

function arrived(id: string) {
  if (!eligible(id)) return;
  if (me.id < id) dial(id);
  // Ask for a fresh offer, including when we unmute after the first offer expired.
  else if (!calls.has(id)) net.direct(id, { v: 'call', sdp: '' });
}

async function openMic() {
  if (!navigator.mediaDevices?.getUserMedia) {
    micState = 'blocked';
    return emit();
  }
  const ac = audioCtx();
  const attempt = ++micAttempt;
  micState = 'asking';
  emit();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    if (attempt !== micAttempt) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    mic = stream;
    const track = mic.getAudioTracks()[0];
    track.onended = () => {
      if (mic === stream) voice.silence();
    };
    track.onunmute = () => {
      if (mic === stream && micState === 'on') { audioCtx(); emit(); }
    };
    micState = 'on';
    mine = meter(mic);
    for (const id of scene.call ? [scene.call] : peers.keys()) arrived(id);
    const scope = scene.call ? town().calls.find((c) => c.active && [c.from, c.to].includes(scene.call))?.id : 'nearby';
    if (scope) relay = new VoiceRelay(ac, mic, output, scope, volume, refresh);
  } catch (e) {
    if (attempt !== micAttempt) return;
    log('microphone refused', e);
    micState = 'blocked';
  }
  emit();
}

export const voice = {
  /** Join the town call (from the Enter click, so the browser lets audio play). */
  start() {
    if (started) return;
    started = true;
    audioCtx();
    hooks.arrived = arrived;
    hooks.left = hangUp;
    hooks.direct = (from, d) => void onDirect(from, d);
    const resume = () => {
      if (micState === 'on' && ctx?.state !== 'running') audioCtx();
    };
    window.addEventListener('pointerdown', resume);
    window.addEventListener('touchend', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) resume();
    });
    window.setInterval(() => {
      if (micState !== 'on') return;
      const ids = (scene.call ? [scene.call] : [...peers.keys()]).filter(eligible).slice(0, MAX_CALLS);
      for (const id of waiting.keys()) if (!ids.includes(id)) waiting.delete(id);
      for (const id of calls.keys()) if (!ids.includes(id)) hangUp(id);
      const need: string[] = [];
      for (const id of ids) {
        const now = Date.now(),
          call = calls.get(id);
        if (direct(id)) waiting.delete(id);
        else if (!waiting.has(id)) waiting.set(id, now);
        else if (now - waiting.get(id)! > 6000) need.push(id);
        if (call) call.gain.gain.value = relay?.ids.has(id) ? 0 : volume(id);
        if (me.id < id && !relay?.ids.has(id) && (!call || (!direct(id) && now - call.since > RETRY * 3)))
          void dial(id);
      }
      relay?.sync(ids, need);
    }, 600);
  },

  silence() {
    ++micAttempt;
    relay?.close();
    relay = undefined;
    waiting.clear();
    myLevel = 0;
    for (const id of calls.keys()) {
      net.direct(id, { v: 'off', sdp: '' });
      hangUp(id);
    }
    mic?.getTracks().forEach((t) => t.stop());
    mic = null;
    micState = 'off';
    voiceGroup.id='';
    mine = null;
    emit();
  },
  toggleMute() {
    if (!town().id) return;
    if (micState === 'on') return voice.silence();
    if (micState === 'blocked' || micState === 'off') return openMic();
  },

  /** 0…1, how loud someone is right now (for the speaking ring on their name). */
  level(id: string) {
    const c = calls.get(id);
    if (!c) return 0;
    c.level = Math.max(loudness(c.analyser), c.level * 0.85);
    return c.level;
  },

  myLevel() {
    if (micState !== 'on') return 0;
    myLevel = Math.max(loudness(mine), myLevel * 0.85);
    return myLevel;
  },

  outputLevel() {
    return micState === 'on' ? loudness(output) : 0;
  },
  testSpeaker() {
    const ac = audioCtx(),
      tone = ac.createOscillator(),
      gain = ac.createGain();
    tone.connect(gain).connect(ac.destination);
    gain.gain.value = 0.08;
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.4);
    tone.start();
    tone.stop(ac.currentTime + 0.4);
  },
  connected(id: string) {
    return direct(id) || !!relay?.ids.has(id);
  },
};

if (DEBUG) Object.assign(window, { esVoice: voice, esCalls: calls });

export function useVoice() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => snap,
  );
}
