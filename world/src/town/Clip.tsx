import { useEffect, useRef, useState } from 'react';
import { scene, alertTown } from './client';

// Capture only rendered frames. No microphone, webcam or chat overlay.
export function Clip() {
  const [busy, setBusy] = useState(false),
    [url, setUrl] = useState('');
  const stop = useRef<() => void>();
  useEffect(
    () => () => {
      stop.current?.();
    },
    [],
  );
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  function record() {
    const canvas = scene.gl;
    if (!canvas?.captureStream || !window.MediaRecorder) return alertTown('Recording is unavailable in this browser.');
    let stream: MediaStream | undefined;
    try {
      stream = canvas.captureStream(24);
      const recorder = new MediaRecorder(stream);
      const pieces: Blob[] = [];
      function finish() {
        if (recorder.state !== 'inactive') recorder.stop();
        stream?.getTracks().forEach((t) => t.stop());
      }
      const timeout = setTimeout(finish, 10000);
      stop.current = () => {
        recorder.onstop = null;
        clearTimeout(timeout);
        finish();
      };
      recorder.ondataavailable = (e) => {
        if (e.data.size) pieces.push(e.data);
      };
      recorder.onstop = () => {
        clearTimeout(timeout);
        finish();
        stop.current = undefined;
        setBusy(false);
        if (pieces.length) setUrl(URL.createObjectURL(new Blob(pieces, { type: recorder.mimeType })));
        else alertTown('No frames captured.');
      };
      recorder.start();
      setBusy(true);
      setUrl('');
    } catch {
      stop.current?.();
      stream?.getTracks().forEach((t) => t.stop());
      alertTown('Recording unavailable.');
    }
  }
  return (
    <section className="es-box">
      <small>Silent world video · keep Camera open</small>
      <button disabled={busy} onClick={record}>
        {busy ? 'Recording…' : 'Record 10 seconds'}
      </button>
      {url && (
        <>
          <video src={url} controls playsInline style={{ width: '100%' }} />
          <a href={url} download="Sparkzz-Zity">
            Download video
          </a>
        </>
      )}
    </section>
  );
}
