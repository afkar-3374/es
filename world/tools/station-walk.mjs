// Walk from the Central spawn far enough to use the marked entrance.
export async function walkToGate(page) {
  await page.evaluate(() => {
    esInput.joystick.y = 1;
  });
  try {
    await page.waitForFunction(() => esWorld.player.z < 16.55);
  } finally {
    await page.evaluate(() => {
      esInput.joystick.y = 0;
    });
  }
}
export async function passage(page, touch, exit = false, snap = async () => {}) {
  const tap = (b) => (touch ? b.tap() : b.click());
  const lift = touch !== exit;

  await tap(
    page.getByRole('button', { name: (exit ? 'Exit by ' : 'Take ') + (lift ? 'lift' : 'escalator'), exact: true }),
  );
  await page.waitForFunction(() => esWorld.freeCam);

  await page.waitForTimeout(2400);
  await snap();

  await page.waitForFunction(
    (exit) =>
      !esWorld.dismountAt &&
      !esWorld.freeCam &&
      (exit ? Math.abs(esWorld.player.y) < 1 : Math.abs(esWorld.player.y) > 10),
    exit,
  );
}
