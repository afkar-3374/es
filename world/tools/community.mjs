import assert from 'node:assert/strict';

export async function checkCommunity({ p, q, id, other, db, open, hit, button }) {
  const group = db.read(id).groups[0].id;
  await db.action(id, { op: 'fund', amount: 240, group });
  await open(q, 'Clubs');
  await hit(q, 'Contribute 10');
  await open(p, 'Clubs');
  for (const name of ['Garden', 'Pitch', 'Clubhouse']) await button(p, '✓ ' + name).waitFor();
  assert.equal(await button(p, 'Contribute 10').count(), 0);
  console.log('three community projects');
  for (const kind of ['Party', 'Market', 'Vehicle exhibition', 'Cricket tournament', 'New Year']) {
    await open(p, 'Events');
    await p.getByPlaceholder('Event name').fill('Sunset ' + kind);
    await p.getByLabel('Type', { exact: true }).selectOption(kind);
    await p.getByLabel('Start now').check();
    if (kind === 'Party') await p.getByLabel('Invite my friends').check();
    assert.ok(await p.locator('input[name=at]').isDisabled());
    await hit(p, 'Post public invitation');
    await button(p, 'Cancel event').waitFor();
    await open(q, 'Events');
    await hit(q, 'RSVP');
    await p.getByText(/2 going/).waitFor();
    if (kind === 'Party') {
      assert.ok(db.read(other).messages.some((m) => m.body.includes('Sunset Party') && m.body.includes('IST')));
      await hit(q, 'Withdraw');
      await p.getByText(/1 going/).waitFor();
    }
    if (kind === 'Market') {
      await hit(q, 'Browse market');
      await q.getByText(/My stock/).waitFor();
    }
    if (kind === 'Vehicle exhibition') {
      await hit(q, 'Open garage');
      await q.getByText('PERSONAL GARAGE').waitFor();
    }
    if (kind === 'Cricket tournament') {
      await hit(q, 'Play Cricket');
      for (let i = 0; i < 5; i++) await hit(q, 'Swing');
      await p.getByText(/^Anu · [0-9]+$/).waitFor();
      await p.bringToFront();
      await p.getByText(/^Anu · [0-9]+$/).evaluate(el => el.scrollIntoView({ block: 'center' }));
      await p.screenshot({ path: '/tmp/cup53.jpg' });
    }
    if (kind === 'New Year') {
      for (const page of [p, q]) await page.waitForFunction(() => esScene.getObjectByName('Festival fireworks')?.visible);
      await hit(q, 'Watch fireworks');
      await q.bringToFront();
      await q.waitForFunction(() => esCamera.rotation.x > 0.15 &&
        esScene.getObjectByName('Festival fireworks').children.some(b => b.scale.x > 5 && b.material.opacity > 0.4));
      await q.waitForFunction(host => {
        const other = esPeers.get(host);
        return other && Math.hypot(esWorld.player.x - other.x, esWorld.player.z - other.z) >= 1.5;
      }, id);
      await q.waitForTimeout(250);
      await q.screenshot({ path: '/tmp/fire53.jpg' });
    }
    await hit(p, 'Cancel event');
    await button(p, 'Cancel event').waitFor({ state: 'hidden' });
    if (kind === 'New Year') await q.waitForFunction(() => !esScene.getObjectByName('Festival fireworks').visible);
    console.log(kind, 'passed');
  }
}
