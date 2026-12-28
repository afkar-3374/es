import * as T from 'three';
import { scene, town, townTime, api, alertTown, action } from '../town/client';
import { world } from '../world/state';
import { stageDistance } from './concert';
import { life, motor, decks, deckZ } from './life';
import { accompany, social, socialStart, stopPair } from './social';
import { today } from './calendar.mjs';
import { bayTravel, net, peers, me, type Profile } from '../net/net';
import { inReach, slidePast } from '../net/reach';
import { voice } from '../net/voice';
import { sculpt } from './character';
import { city } from './city';
import { horizon } from './sky';
import { transit, schedule, stops } from './transit';
import { ox, oz, walkable, landing, stations, benches } from './layout';
import jobs from '../town/errands.json';
export const reactions = ['Wave', 'Laugh', 'Cry', 'Dance', 'Punch', 'High five', 'Love'];
export const emoji = ['👋', '😂', '😢', '🕺', '🥊', '🙌', '💖'];
export const glows: Record<string, string> = {
  Lagoon: '#41ffe2',
  Orchid: '#ff63db',
  Sunrise: '#ffb43a',
  Festival: '#f9ff92',
};
export const game = {
  x: -4,
  z: 55,
  yaw: 0,
  pitch: 0.181,
  jx: 0,
  jz: 0,
  zoom: 5.3,
  entered: false,
  modal: false,
  ride: false,
  sitting: false,
  jump: 0,
  vy: 0,
  floor: 0,
  weather: 'Twilight',
  selfie: false,
  cabin: false,
  photo: false,
  low: false,
};
const keys = new Set<string>();
const pos = () => world.player.set(game.x + ox, game.jump + game.floor, game.z + oz);
function sync() {
  world.avatar.copy(pos());
}
export function go(x: number, z: number, yaw = 0) {
  if (game.ride || game.sitting) return alertTown('Leave your seat first');
  if (!walkable(x, z)) return alertTown('Choose another landing');
  stopPair();
  bayTravel.vehicle = '';
  game.floor = 0;
  game.selfie = false;
  Object.assign(game, { x, z, yaw, pitch: 0.181, jump: 0, vy: 0 });
  sync();
  world.heading = yaw;
  net.pulse();
}
export function join(profile: Profile) {
  game.entered = true;
  sync();
  net.start(profile);
  voice.start();
  socialStart();
}
export async function find(id: string) {
  if (game.ride || game.sitting) return alertTown('Leave your seat first');
  try {
    const p = await api('find', { to: id });
    const spot = landing(p.x - ox, p.z - oz);
    if (!spot || Math.abs(p.y) > 2.5) return alertTown('No open space nearby');
    go(spot.x, spot.z, spot.yaw);
    alertTown('Joined nearby');
  } catch (e) {
    alertTown((e as Error).message);
  }
}
export function route() {
  const user = town().me,
    progress = user?.errand;
  if (!progress) return;
  const job = jobs.find((j) => j.id === progress.id);
  const p = job?.steps[progress.step];
  if (!job || !p) return;
  const dx = p.x - ox - game.x,
    dz = p.z - oz - game.z;
  return {
    p,
    progress,
    job,
    d: Math.hypot(dx, dz),
    angle: Math.atan2(dx, -dz) + game.yaw,
    move: 'move' in p ? p.move : '',
  };
}
let running = false;
export async function complete(move = '') {
  const r = route();
  if (bayTravel.vehicle || game.floor) return alertTown('Return on foot to finish tasks');
  if (!r || running || r.move !== move || r.d > 2.82 || game.ride || game.sitting) return;
  running = true;
  try {
    await api('signal', net.locationPacket());
    await action(
      'errand',
      {
        command: 'step',
        job: r.job.id,
        step: r.progress.step,
        to: (r.progress.day === today(townTime()).day && !r.progress.team && social.partner) || undefined,
      },
      r.progress.step + 1 === r.job.steps.length
        ? '✓ ' +
            r.job.name +
            '  +' +
            (r.job.pay +
              (r.progress.day === today(townTime()).day
                ? today(townTime()).bonus + (r.progress.team || social.partner ? 40 : 0)
                : 0)) +
            ' coins'
        : 'Next marker unlocked',
    );
  } catch {
    alertTown('Reconnect and try again');
  } finally {
    running = false;
  }
}
let punchAt = 0;
export function react(i: number) {
  const now = performance.now(),
    move = reactions[i];
  if (social.pair || bayTravel.vehicle || !move || game.modal || game.ride || game.sitting) return;
  if (i === 4) {
    if (now < punchAt) return;
    if (town().me?.space) return alertTown('Personal space is on');
    punchAt = now + 850;
    const target = [...peers.values()]
      .filter(
        (p) =>
          !p.mode && now - p.heard < 4000 && !town().me?.mute.includes(p.id) && inReach(world.player, game.yaw, p),
      )
      .sort(
        (a, b) =>
          Math.hypot(a.x - world.player.x, a.z - world.player.z) -
          Math.hypot(b.x - world.player.x, b.z - world.player.z),
      )[0];
    net.strike(target?.id);
    if (!target) alertTown('Practice punch · Face a player within 1.6 m');
  }
  world.heading = game.yaw;
  scene.gesture = move;
  scene.until = now + (i === 4 ? 660 : i === 3 ? 4400 : 2450);
  net.pulse();
  void complete(move);
}
const dist = ([x, z]: number[]) => Math.hypot(x - game.x, z - game.z);
export function enterDeck(v: (typeof decks)[number]) {
  if (game.ride || game.sitting) return;
  if (decks.indexOf(v) >= 2 && !town().me?.bayItems?.includes(v.name))
    return alertTown('Buy this apartment in Style');
  stopPair();
  bayTravel.vehicle = '';
  Object.assign(game, { selfie: false, x: v.x, z: deckZ, yaw: 0, pitch: -0.035, floor: v.y, jump: 0, vy: 0 });
  sync();
  net.pulse();
}
export function exitDeck() {
  const v = decks.find((d) => d.y === game.floor);
  if (v) go(v.door, v.z);
}
const door = () => decks.find((v) => dist([v.door, v.z]) < 2.6);
export function prompt() {
  if (game.floor) return decks.find((v) => v.y === game.floor)!.act;
  if (bayTravel.vehicle) return 'Park ' + bayTravel.vehicle;
  if (!game.ride && !game.sitting && door()) return 'Enter ' + door()!.name;
  const t = schedule(townTime());
  if (game.ride) return t.parked ? 'Exit · ' + stops[t.id] : 'Next · ' + stops[t.next] + ' · ' + t.left + 's';
  if (game.sitting) return 'Stand up';
  const station = stations.findIndex((p) => dist(p) < 3.2);
  if (station >= 0)
    return t.parked && station === t.id
      ? 'Board Skyline Loop'
      : 'Train in ' + Math.ceil(((station * 24000 - (townTime() % 96000) + 96000) % 96000) / 1000) + 's';
  if (benches.some((p) => dist(p) < 2.6)) return 'Sit down';
  return '';
}
export function use() {
  if (bayTravel.vehicle) {
    bayTravel.vehicle = '';
    net.pulse();
    return;
  }
  if (game.floor) {
    const act = prompt();
    scene.gesture = act === 'Sip tea' ? 'Sip' : act === 'Relax' ? 'Wave' : act;
    scene.until = performance.now() + 4000;
    if (act === 'Relax') {
      scene.gesture = 'Relax';
      game.x = decks.find((d) => d.y === game.floor)!.x;
      game.z = deckZ + 3.86;
    }
    net.pulse();
    return;
  }
  if (!game.ride && !game.sitting && door()) return enterDeck(door()!);
  const t = schedule(townTime());
  if (game.ride) {
    if (!t.parked) return;
    game.cabin = false;
    game.ride = false;
    world.riding = null;
    const [x, z] = stations[t.id];
    go(x, z, z < 0 ? Math.PI : 0);
  } else if (game.sitting) {
    game.sitting = false;
    world.seat = null;
    const b = benches.find((p) => dist(p) < 1);
    if (b) go(b[0], b[1] + Math.sign(b[1]) * 1.55);
  } else if (t.parked && dist(stations[t.id]) < 3.2) {
    game.selfie = false;
    game.ride = true;
    game.yaw = 0;
    game.pitch = -0.14;
    world.riding = { eye: new T.Vector3(), yaw: 0 };
  } else {
    const b = benches.find((p) => dist(p) < 2.6);
    if (!b) return;
    game.x = b[0];
    game.z = b[1];
    game.yaw = b[1] > 0 ? 0 : Math.PI;
    game.sitting = true;
    world.seat = { eye: new T.Vector3(), standAt: pos().clone(), yaw: game.yaw };
  }
  net.pulse();
}
export function mount(canvas: HTMLCanvasElement, labels: HTMLDivElement) {
  const small = matchMedia('(pointer:coarse)').matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: !small, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.35 : 1.65));
  const root = new T.Scene(),
    camera = new T.PerspectiveCamera(63, 0.1, 0.075, 1800);
  const sky = horizon(root, small),
    bay = city(root),
    train = transit(root),
    living = life(root, small);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 0.8 ? 78 : 71;
    camera.updateProjectionMatrix();
  };
  resize();
  const marker = new T.Group();
  const ring = new T.Mesh(new T.RingGeometry(1.42, 1.63, 48), new T.MeshBasicMaterial({ color: '#5bfff6' }));
  ring.rotation.x = -Math.PI / 2;
  const gem = new T.Mesh(new T.OctahedronGeometry(0.43), new T.MeshBasicMaterial({ color: '#ffe654' }));
  marker.add(gem, ring);
  root.add(marker);
  const shadow = new T.MeshBasicMaterial({
    color: '#241839',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const disc = new T.CircleGeometry(0.47, 24);
  function actor(look: number) {
    const model = sculpt(look),
      blob = new T.Mesh(disc, shadow);
    blob.rotation.x = -Math.PI / 2;
    const aura = new T.Mesh(new T.TorusGeometry(0.48, 0.035, 6, 36), new T.MeshBasicMaterial());
    aura.rotation.x = Math.PI / 2;
    const group = new T.Group();
    group.add(model.root, aura);
    root.add(group, blob);
    const tag = document.createElement('span');
    labels.append(tag);
    return { group, model, blob, tag, aura, look };
  }
  const people = new Map<string, ReturnType<typeof actor>>();
  function remove(id: string) {
    const v = people.get(id)!;
    v.tag.remove();
    root.remove(v.group, v.blob);
    v.model.dispose();
    v.aura.geometry.dispose();
    v.aura.material.dispose();
    people.delete(id);
  }
  const screen = new T.Vector3(),
    velocity = new T.Vector2();
  const controller = new AbortController(),
    sig = { signal: controller.signal };
  addEventListener('resize', resize, sig);
  addEventListener(
    'keydown',
    (e) => {
      if (game.modal || !game.entered || e.ctrlKey || e.metaKey || e.altKey) return;
      keys.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Space' && !game.jump && !game.ride && !game.sitting) {
        e.preventDefault();
        game.vy = 5.3;
      }
      if (e.code === 'KeyE') use();
      if (e.code.startsWith('Digit')) react(+e.code.slice(-1) - 1);
    },
    sig,
  );
  addEventListener('keyup', (e) => keys.delete(e.code), sig);
  addEventListener(
    'blur',
    () => {
      keys.clear();
      game.jx = game.jz = 0;
    },
    sig,
  );
  let pointer = -1,
    lastX = 0,
    lastY = 0;
  canvas.onpointerdown = (e) => {
    pointer = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(pointer);
  };
  canvas.onpointermove = (e) => {
    if (e.pointerId !== pointer) return;
    game.yaw -= (e.clientX - lastX) * 0.006;
    game.pitch = T.MathUtils.clamp(game.pitch - (e.clientY - lastY) * 0.004, -0.66, 0.56);
    lastX = e.clientX;
    lastY = e.clientY;
  };
  canvas.onlostpointercapture = () => {
    pointer = -1;
  };
  canvas.onwheel = (e) => (game.zoom = T.MathUtils.clamp(game.zoom + e.deltaY * 0.006, 2.3, 10));
  let previous = performance.now(),
    frame = 0;
  const down = (s: string) => Number(keys.has(s));
  const rides = new Map<string, T.Group>();
  function clearMotor(id: string) {
    const m = rides.get(id);
    if (!m) return;
    m.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    root.remove(m);
    rides.delete(id);
  }
  let average = 0.016,
    frames = 0;
  const facing = new T.Vector3();
  function render(now: number) {
    frame = requestAnimationFrame(render);
    if (document.hidden) return;
    const dt = Math.min(0.075, (now - previous) * 0.001);
    previous = now;
    const ms = townTime(),
      time = ms * 0.001;
    sky.time.value = time % 5000;
    const weather = sky.update(ms);
    game.weather = weather.label;
    average = average * 0.96 + 0.04 * dt;
    if (++frames % 80 === 0) {
      const low = average > 0.038;
      if (low !== game.low) {
        game.low = low;
        renderer.setPixelRatio(
          low ? Math.min(devicePixelRatio, 0.8) : Math.min(devicePixelRatio, small ? 1.35 : 1.65),
        );
      }
    }
    bay.animate(time);
    const carriage = train(ms);
    if (game.modal) keys.clear();
    game.yaw += (down('ArrowLeft') - down('ArrowRight')) * dt * 2.2;
    const sin = Math.sin(game.yaw),
      cos = Math.cos(game.yaw);
    const f = down('KeyW') + down('ArrowUp') - down('KeyS') - down('ArrowDown') - game.jz;
    const r = down('KeyD') - down('KeyA') + game.jx;
    const axis = new T.Vector2(r * cos - f * sin, -f * cos - r * sin);
    accompany(game, axis, ms);
    if (axis.lengthSq() > 1) axis.normalize();
    if (game.modal || game.sitting || game.ride) axis.set(0, 0);
    velocity.lerp(
      axis.multiplyScalar(
        bayTravel.vehicle
          ? bayTravel.vehicle === 'Roadster'
            ? 17
            : 11
          : down('ShiftLeft') || Math.hypot(game.jx, game.jz) > 0.91
            ? 8
            : 4.55,
      ),
      1 - Math.exp(-19 * dt),
    );
    if (game.entered && !game.ride && !game.sitting) {
      game.vy -= 14 * dt;
      game.jump = Math.max(0, game.jump + game.vy * dt);
      if (!game.jump) game.vy = 0;
      const step = { x: velocity.x * dt, y: 0, z: velocity.y * dt };
      for (const p of peers.values()) {
        if (!p.mode && p.id !== social.pair?.id) slidePast(world.player, step, p, town().me?.space ? 1.5 : 0.71);
      }
      const allowed = (x: number, z: number) => {
        const radius = bayTravel.vehicle === 'Roadster' ? 1.4 : 0.38;
        if (!game.floor) return walkable(x, z, radius);
        const dx = Math.abs(x - decks.find((d) => d.y === game.floor)!.x),
          dz = z - deckZ;
        return dx < 8.1 && dz > -6.6 && dz < 4 && !(dx > 2 && dx < 6.7 && Math.abs(dz + 1) < 2.25);
      };
      if (allowed(game.x + step.x, game.z)) game.x += step.x;
      if (allowed(game.x, game.z + step.z)) game.z += step.z;
      if (velocity.length() > 0.14) world.heading = Math.atan2(-velocity.x, -velocity.y);
      else if (now > scene.until) world.heading = game.yaw;
      sync();
    }
    if (!game.entered) {
      camera.position.set(-17 + Math.sin(time * 0.05) * 5, 12, 33);
      camera.lookAt(-19, 19, -69);
    } else if (game.ride) {
      carriage.getWorldDirection(facing);
      game.x = carriage.position.x;
      game.z = carriage.position.z;
      game.jump = 11;
      sync();
      const angle = Math.atan2(-facing.x, -facing.z) + game.yaw + 0.42;
      camera.position.copy(carriage.position);
      camera.position.x += Math.sin(angle) * 20;
      camera.position.z += Math.cos(angle) * 20;
      camera.position.y += 10;
      camera.rotation.set(game.pitch - 0.22, angle, 0, 'YXZ');
    } else {
      const y = game.floor + game.jump + 1.32 + game.zoom * 0.32;
      let d = 0.3;
      for (; d < game.zoom; d += 0.18) {
        const x = game.x + sin * d,
          z = game.z + cos * d;
        if (game.floor) {
          const deck = decks.find((v) => v.y === game.floor)!;
          if (z > deckZ + 6.3 || Math.abs(x - deck.x) > 8.18) {
            d -= 0.16;
            break;
          }
        } else if (solidsForCamera(x, z)) break;
      }
      camera.position.set(
        game.x + sin * d,
        Math.min(y, game.floor + game.jump + 1.32 + d * 0.32) - Math.min(0.47, game.pitch) * d,
        game.z + cos * d,
      );
      camera.rotation.set(game.pitch - 0.2, game.yaw, 0, 'YXZ');
    }
    if (game.ride && game.cabin) {
      camera.position.copy(carriage.position).addScaledVector(facing, -2.84);
      camera.position.y += 1.85;
      camera.rotation.set(game.pitch + 0.12, Math.atan2(-facing.x, -facing.z) + game.yaw + 0.88, 0, 'YXZ');
    }
    if (game.selfie && !game.ride) {
      const a = world.heading;
      let dist = game.zoom * 0.72;
      for (let d = 0.9; d < dist; d += 0.15) {
        const x = game.x - Math.sin(a) * d,
          z = game.z - Math.cos(a) * d;
        if (
          game.floor
            ? z > deckZ + 6.25 || Math.abs(x - decks.find((v) => v.y === game.floor)!.x) > 8.17
            : solidsForCamera(x, z)
        ) {
          dist = d;
          break;
        }
      }
      camera.position.set(game.x - Math.sin(a) * dist, game.floor + 1.65, game.z - Math.cos(a) * dist);
      camera.lookAt(game.x, game.floor + 1.22, game.z);
    }
    stageDistance(Math.hypot(game.x, game.z + 55, game.floor));
    living(ms, dt, camera, weather.wet);
    camera.updateMatrixWorld();
    const task = route();
    marker.visible = !!task;
    if (task) {
      marker.position.set(task.p.x - ox, 0.105, task.p.z - oz);
      gem.rotation.y = time * 2;
      gem.position.y = 2.37 + 0.21 * Math.sin(time * 3);
    }
    bay.lamps.forEach((m, i) =>
      m.material.color.set(task?.job.id === 'lights' && task.progress.step <= i ? '#503865' : '#ffdf80'),
    );
    const active = new Set<string>();
    function draw(
      id: string,
      look: number,
      x: number,
      y: number,
      z: number,
      yaw: number,
      speed: number,
      gesture: string,
      text: string,
      glow?: string,
      sit = false,
    ) {
      active.add(id);
      if (people.has(id) && people.get(id)!.look !== look) remove(id);
      let a = people.get(id);
      if (!a) {
        a = actor(look);
        people.set(id, a);
        a.group.position.set(x, y, z);
      }
      const g = a.group;
      g.position.lerp(screen.set(x, y, z), id === me.id ? 1 : 1 - Math.exp(-16 * dt));
      g.rotation.y = Math.PI + yaw + (gesture === 'Dance' ? 0.44 * Math.sin(now * 0.008) : 0);
      g.position.y = y;
      const vehicle = id === me.id ? bayTravel.vehicle : peers.get(id)?.vehicleBay;
      let model = rides.get(id);
      if (model && model.name !== vehicle) {
        clearMotor(id);
        model = undefined;
      }
      if (vehicle) {
        if (!model) {
          model = motor(vehicle);
          model.name = vehicle;
          rides.set(id, model);
          root.add(model);
        }
        model.position.copy(g.position);
        model.rotation.y = g.rotation.y;
        g.position.y += 0.57;
      }
      g.visible = vehicle !== 'Roadster';
      a.model.pose(dt, speed, sit || !!vehicle || gesture === 'Relax', gesture, vehicle ? 'bike' : '');
      if (gesture === 'Relax') a.model.root.position.y += 1.08;
      if (gesture === 'Dance') a.model.root.position.y += Math.abs(Math.sin(now * 0.008)) * 0.19;
      a.aura.visible = !!glow && Object.hasOwn(glows, glow);
      if (a.aura.visible) {
        a.aura.material.color.set(glows[glow!]);
        a.aura.position.y = 0.15 + 0.075 * Math.sin(time * 4);
      }
      a.blob.position.set(x, id === me.id ? game.floor + 0.091 : 0.091, z);
      a.blob.visible = y < 2 || (!!game.floor && y === game.floor);
      a.blob.scale.set(1.1, 0.85 + 0.35 * Math.cos(ms / 240000), 1);
      a.blob.position.x += 0.18 * Math.cos(ms / 240000);
      screen.copy(g.position);
      screen.y += 2.22;
      screen.project(camera);
      a.tag.hidden = !text || screen.z > 1 || screen.z < 0 || Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1;
      if (!a.tag.hidden) {
        a.tag.style.left = (screen.x + 1) * 50 + '%';
        a.tag.style.top = (1 - screen.y) * 50 + '%';
        if (a.tag.textContent !== text) a.tag.textContent = text;
      }
    }
    // Local performers are scenery and never appear in Find.
    for (const [i, x] of [-5, 4, 6].entries())
      draw('performer' + i, 7 + i * 148, x, 0, -54 + i, Math.PI, 0, 'Dance', '');
    for (let i = 0; i < 4; i++) {
      const phase = time * 0.028 + i * 1.57;
      const speed = Math.cos(phase) * 1.86;
      draw(
        'walker' + i,
        56 + i * 121,
        66 * Math.sin(phase),
        0,
        i % 2 ? 45.4 : -46.5,
        (-Math.sign(speed) * Math.PI) / 2,
        Math.abs(speed),
        '',
        '',
      );
    }
    if (game.entered && !game.ride) {
      const g = now < scene.until ? scene.gesture : '';
      draw(
        me.id,
        me.look,
        game.x,
        game.floor + game.jump,
        game.z,
        world.heading,
        velocity.length(),
        g,
        g
          ? emoji[reactions.indexOf(g)] || '💫'
          : world.bubble && now - world.bubble.at < 4200
            ? world.bubble.text
            : '',
        town().me?.glow,
        game.sitting,
      );
    }
    for (const p of peers.values())
      if (!p.mode || p.mode === 1)
        draw(
          p.id,
          p.look,
          p.x - ox,
          p.y,
          p.z - oz,
          p.yaw,
          now - p.heard < 430 ? p.speed : 0,
          p.gesture,
          p.bubble && now - p.bubble.at < 4300
            ? p.name + ' · ' + p.bubble.text
            : p.name + ' ' + (emoji[reactions.indexOf(p.gesture)] || ''),
          p.glow,
          p.mode === 1,
        );
    for (const id of people.keys()) if (!active.has(id)) remove(id);
    for (const id of rides.keys()) if (!active.has(id)) clearMotor(id);
    if (!game.modal || frames % 12 === 0 || game.photo) renderer.render(root, camera);
    if (game.photo) {
      game.photo = false;
      canvas.toBlob(
        (blob) => {
          if (!blob) return;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'Sunset-Bay-' + Date.now() + '.jpg';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        },
        'image/jpeg',
        0.94,
      );
    }
  }
  frame = requestAnimationFrame(render);
  return () => {
    cancelAnimationFrame(frame);
    controller.abort();
    for (const id of people.keys()) remove(id);
    sky.water.dispose();
    root.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.map?.dispose();
        o.material.dispose();
      }
    });
    renderer.dispose();
  };
}
import { solids } from './layout';
function solidsForCamera(x: number, z: number) {
  return solids.some(
    ([a, b, w, d]) => (d >= 2 || w < 0.6) && Math.abs(x - a) < w + 0.17 && Math.abs(z - b) < d + 0.17,
  );
}
