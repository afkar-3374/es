// Paper trades use a separate balance. No conversion to the town wallet.
export function quotes(now) {
  const tick = Math.floor(now / 60000);
  return Object.fromEntries(
    ['Palm Rail', 'Ocean Freight', 'Green Valley'].map((name, i) => [
      name,
      Math.round(35 + 18 * i + 9 * Math.sin(tick / (7 + i)) + 5 * Math.cos(tick * (i + 1))),
    ]),
  );
}
export function living({ a, p, id, now, h, own, other, friend, check, pick, text, bill, cool }) {
  switch (a.op) {
    case 'paperTrade': {
      const prices = quotes(now);
      const ticker = pick(a.ticker, Object.keys(prices)),
        price = prices[ticker];
      check(a.price === price, 'Price changed. Refresh the quote.');
      const account = (p.paper ??= { cash: 1000, shares: {} });
      const count = account.shares[ticker] || 0;
      const delta = pick(a.side, ['buy', 'sell']) === 'buy' ? 1 : -1;
      check(count + delta >= 0 && account.cash >= delta * price, 'Check demo funds and holdings');
      account.cash -= delta * price;
      account.shares[ticker] = count + delta;
      break;
    }
    case 'bond': {
      const kind = pick(a.kind, ['family', 'spouse']);
      const q = a.mode === 'invite' ? friend() : other();
      const request = (u) => u.invitesLife?.some((v) => v.from === (u === p ? q.id : id) && v.kind === kind);
      const drop = (u, v) => {
        u.invitesLife = (u.invitesLife || []).filter((i) => i.from !== v.id || i.kind !== kind);
      };
      if (a.mode === 'leave') {
        for (const [u, v] of [
          [p, q],
          [q, p],
        ]) {
          drop(u, v);
          if (kind === 'spouse' && u.spouse === v.id) delete u.spouse;
          if (kind === 'family') u.family = (u.family || []).filter((k) => k !== v.id);
        }
        break;
      }
      check(p.friends.includes(q.id) && q.friends.includes(id), 'Become friends first');
      if (kind === 'spouse')
        check(
          p.age === 'adult' && q.age === 'adult' && !p.spouse && !q.spouse && !p.family?.includes(q.id),
          'Requires two available adult friends',
        );
      else check(p.spouse !== q.id && !p.family?.includes(q.id), 'Already connected');
      if (a.mode === 'invite') {
        check(!request(q) && (q.invitesLife || []).length < 30, 'Invitation unavailable');
        cool('familyInvite', 5000);
        (q.invitesLife ??= []).push({ from: id, kind });
      } else {
        check(a.mode === 'accept' && request(p), 'Invitation unavailable');
        for (const [u, v] of [
          [p, q],
          [q, p],
        ]) {
          drop(u, v);
          if (kind === 'spouse') u.spouse = v.id;
          else (u.family ??= []).push(v.id);
        }
      }
      break;
    }
    case 'petCare': {
      const pets = (p.pets ??= []);
      if (a.mode === 'adopt') {
        check(pets.length < 6, 'Your household is full');
        const kind = pick(a.kind, ['cat', 'goat', 'hen', 'parrot']);
        const name = text(a.name, 16);
        bill(-30, 'Adoption · ' + kind);
        pets.push({ kind, name, born: now - 3600000, health: now });
        p.companion = pets.length - 1;
        break;
      }
      if (a.mode === 'rest') {
        delete p.companion;
        break;
      }
      check(Number.isInteger(a.index) && pets[a.index], 'Choose a pet');
      const pet = pets[a.index];
      if (a.mode === 'follow') p.companion = a.index;
      else if (a.mode === 'checkup') {
        check(now - pet.health >= 60000, 'Already checked');
        bill(-5, 'Veterinary visit');
        pet.health = now;
      } else if (a.mode === 'breed') {
        const ready = (v) =>
          v.kind === pet.kind && now - v.born >= 3600000 && now - v.health < 86400000 && now >= (v.next || 0);
        const mate = pets.find((v) => v !== pet && ready(v) && !v.parents && !pet.parents);
        check(
          mate && ready(pet) && pets.length < 6,
          'Needs two healthy adopted adults of one kind and room for a baby',
        );
        const name = text(a.name, 16);
        bill(-15, 'Nursery');
        pet.next = mate.next = now + 86400000;
        pets.push({ kind: pet.kind, name, born: now, health: now, parents: true });
        p.companion = pets.length - 1;
      } else check(false);
      break;
    }
    case 'renovate': {
      own();
      const feature = pick(a.feature, ['pool', 'roof', 'tv', 'kitchen']);
      check(!h.extras?.includes(feature), 'Already installed');
      bill(-40, 'Home · ' + feature);
      (h.extras ??= []).push(feature);
      break;
    }
    case 'stay': {
      if (a.checkout) {
        delete p.stay;
        break;
      }
      check(!(p.stay > now), 'Already booked');
      bill(-18, 'Spark Stay · one hour');
      p.stay = now + 3600000;
      break;
    }
    default:
      check(false);
  }
}
