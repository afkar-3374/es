import { townTime, alertTown } from '../town/client';
let player: HTMLAudioElement | undefined;
export const concert = { listening: false };
export function listen() {
  if (!player) {
    player = new Audio(import.meta.env.BASE_URL + 'moon-stage.mp3');
    player.loop = true;
    player.volume = 0.42;
  }
  if (concert.listening) {
    player.pause();
    concert.listening = false;
    return;
  }
  player.currentTime = (townTime() / 1000) % 24;
  concert.listening = true;
  player.play().catch(() => {
    concert.listening = false;
    alertTown('Could not start the stage audio');
  });
}
export function stageDistance(distance: number) {
  if (!player || !concert.listening) return;
  if (distance > 30) {
    listen();
    return;
  }
  player.volume = 0.46 * Math.min(1, (30 - distance) / 20);
}
