// Walk from Central's spawn to its gate, then to either platform door.
export async function walk(page, goal, side = 1) {
  await page.evaluate(
    ([goal, side]) =>
      new Promise((resolve, reject) => {
        const start = performance.now(),
          origin = esWorld.player.clone();
        function frame() {
          const p = esWorld.player;
          const garden = p.y < 0 && Math.abs(p.y) > 10;
          const distance =
            goal === 'gate'
              ? p.z - 16.45
              : goal === 'door'
                ? 3.85 - Math.hypot(p.x - origin.x, p.z - origin.z)
                : goal === 'exit'
                  ? Math.hypot(garden ? p.z - 619 : p.x + 600, (garden ? -p.x : p.z) - 5.15) - 0.85
                  : 1.55 - Math.hypot(p.x - origin.x, p.z - origin.z);
          const axis = goal === 'door' ? 'x' : 'y';
          if (distance < 0.1 || performance.now() - start > 30000) {
            esInput.joystick[axis] = 0;
            return distance < 0.1 ? resolve() : reject(Error(goal + ' blocked at ' + p.toArray()));
          }
          esInput.joystick[axis] = goal === 'door' ? side : 1;
          requestAnimationFrame(frame);
        }
        frame();
      }),
    [goal, side],
  );
}
export async function passage(page, touch, exit = false, snap = async () => {}) {
  const tap = (b) => (touch ? b.tap() : b.click());
  const lift = touch !== exit;
  await tap(page.locator('.rail-prompt'));
  await tap(
    page.getByRole('button', { name: (exit ? 'Exit by ' : 'Take ') + (lift ? 'lift' : 'escalator'), exact: true }),
  );
  await page.waitForFunction(() => esWorld.freeCam);
  await tap(page.locator('.station-passage'));
  await page.waitForTimeout(2400);
  await snap();
  await tap(page.locator('.station-passage').filter({ hasText: /Leave lift|Step off/ }));
  await page.waitForFunction(
    (exit) =>
      !esWorld.dismountAt &&
      !esWorld.freeCam &&
      (exit ? Math.abs(esWorld.player.y) < 1 : Math.abs(esWorld.player.y) > 10),
    exit,
  );
}
