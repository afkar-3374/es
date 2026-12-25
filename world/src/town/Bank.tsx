import { useState } from 'react';
import { action, formatId, nameOf, phone, requestKey, useTown } from './client';
import { transferLimit } from './economy.mjs';

export function Bank() {
  const s = useTown(),
    p = s.me!;
  const [to, choose] = useState(p.friends[0] || ''),
    [amount, setAmount] = useState('');
  const [review, confirm] = useState<{ to: string; amount: number; requestId: string }>();
  const [busy, lock] = useState(false),
    [filter, show] = useState('All');
  const held = s.jobs.filter((j) => j.by === p.id).reduce((v, j) => v + j.price, 0);
  const limit = Math.min(transferLimit, p.coins);
  const valid = p.friends.includes(to) && Number.isInteger(+amount) && +amount > 0 && +amount <= limit;
  const rows = p.ledger.filter((row) => filter === 'All' || (filter === 'Received' ? row.amount > 0 : row.amount < 0));
  return (
    <>
      <div className="es-card">
        <small>SPARK BANK · AVAILABLE</small>
        <h2>⚡ {p.coins.toLocaleString('en-IN')}</h2>
        <small>Game currency only · no cash value</small>
      </div>
      {held > 0 && (
        <button onClick={() => phone('Jobs', undefined, 'Board')}>{held} coins held for jobs · Manage</button>
      )}
      <h3>Send to a friend</h3>
      {review ? (
        <div className="es-box">
          <strong>
            {review.amount} coins to {nameOf(review.to)} · {formatId(review.to)}
          </strong>
          <small>After transfer · {p.coins - review.amount} coins. Transfers are final.</small>
          <button
            className="primary"
            disabled={busy || review.amount > p.coins || !p.friends.includes(review.to)}
            onClick={async () => {
              lock(true);
              if (await action('transfer', review, 'Transfer complete')) {
                confirm(undefined);
                setAmount('');
                show('All');
              }
              lock(false);
            }}
          >
            {busy ? 'Sending…' : 'Confirm transfer'}
          </button>
          <button disabled={busy} onClick={() => confirm(undefined)}>
            Cancel
          </button>
        </div>
      ) : !p.friends.length ? (
        <button onClick={() => phone('Friends')}>Add a friend to send coins</button>
      ) : !limit ? (
        <button onClick={() => phone('Jobs')}>Earn coins with a free shift</button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) confirm({ to, amount: +amount, requestId: requestKey() });
          }}
        >
          <label>
            Recipient
            <select value={to} onChange={(e) => choose(e.target.value)}>
              {p.friends.map((id) => (
                <option key={id} value={id}>
                  {nameOf(id)} · {formatId(id)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Spark Coins
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={limit}
              step={1}
              required
              value={amount}
              placeholder={'1–' + limit}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <button disabled={!valid} className="primary">
            Review transfer
          </button>
        </form>
      )}
      <h3>Activity</h3>
      <div className="es-row">
        {['All', 'Received', 'Spent'].map((k) => (
          <button aria-pressed={k === filter} key={k} onClick={() => show(k)}>
            {k}
          </button>
        ))}
      </div>
      <small>
        Showing {rows.length} of your latest {p.ledger.length} entries · up to 100
      </small>
      {rows.map((v, i) => (
        <div className="es-box" key={i}>
          <b>
            {v.amount > 0 ? '+' : ''}
            {v.amount} · {v.note}
          </b>
          <small>
            {new Date(v.at).toLocaleString()}
            {v.balance !== undefined ? ' · Balance ' + v.balance : ''}
          </small>
          {v.reference && <small>Receipt {v.reference.slice(0, 12)}</small>}
        </div>
      ))}
    </>
  );
}
