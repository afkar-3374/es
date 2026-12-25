import { isTouch } from '../player/input';

// Keep the device's current orientation, including after rotation and app switching.
const standalone =
  matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches ||
  navigator.userAgent.includes('ESTownApp');
export function goFullscreen() {
  if (document.fullscreenElement || standalone) return;
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
}

export function keepFullscreen() {
  if (isTouch) return;
  const back = (e: Event) => {
    if (e instanceof KeyboardEvent && (e.code === 'Escape' || e.key === 'F11')) return;
    goFullscreen();
  };
  window.addEventListener('pointerup', back, true);
  window.addEventListener('keydown', back, true);
  return () => {
    window.removeEventListener('pointerup', back, true);
    window.removeEventListener('keydown', back, true);
  };
}

// The virtual keyboard can shrink the visible area without changing the layout viewport.
export function trackKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport || !isTouch) return;
  const sync = () => {
    const style = document.documentElement.style;
    style.setProperty('--visible-height', viewport.height + 'px');
    style.setProperty('--visible-top', viewport.offsetTop + 'px');
  };
  sync();
  viewport.addEventListener('resize', sync);
  viewport.addEventListener('scroll', sync);
  return () => {
    viewport.removeEventListener('resize', sync);
    viewport.removeEventListener('scroll', sync);
  };
}
