import { useEffect, useState } from 'react';
import { bowl, pins, pockets, shot } from './arcade';
import './activities.css';

type Props = { kind: string; save: (kind: string, score: number) => void };
export function Lanes({ kind, save }: Props) {
  const pool = kind === 'Billiards';
  const [round, next] = useState(0),
    [aim, set] = useState(0),
    [rolling, roll] = useState(false),
    [points, score] = useState(0),
    [rack, reset] = useState(pins.map((_, i) => i)),
    [note, say] = useState('');
  const ball = shot(round % 3, aim),
    done = round === (pool ? 3 : 2);
  useEffect(() => {
    if (!rolling) return;
    const timer = setTimeout(() => {
      const left = bowl(aim, rack),
        end = pool ? round === 2 : !left.length || round === 1;
      const total = pool ? points + (ball.sunk ? (round === 2 ? 340 : 330) : 0) : (10 - left.length) * 100;
      say(
        pool
          ? ball.sunk
            ? 'Pocketed!'
            : ball.hit
              ? 'Missed pocket'
              : 'Missed ball'
          : !left.length
            ? round
              ? 'Spare!'
              : 'Strike!'
            : rack.length - left.length + ' pins down',
      );
      if (!pool) reset(left);
      if (end) save(kind, total);
      next(end ? (pool ? 3 : 2) : round + 1);
      score(total);
      roll(false);
      set(0);
    }, 1000);
    return () => clearTimeout(timer);
  }, [rolling, round, aim, rack, points, pool, kind, save, ball.sunk, ball.hit]);
  return (
    <section className="es-box">
      <strong>
        {done ? 'Final score' : pool ? 'Shot ' + (round + 1) + ' of 3' : 'Roll ' + (round + 1) + ' of 2'} · {points} / 1000
      </strong>
      {!done && (
        <>
          <svg
            key={String(rolling)}
            className="z-lane"
            viewBox="0 0 240 244"
            role="img"
            aria-label={pool ? 'Pool table with highlighted pocket' : 'Bowling lane'}
          >
            <rect width="240" height="244" rx="16" fill={pool ? '#123c39' : '#322755'} />
            <rect x={pool ? 7 : 61} y="7" width={pool ? 226 : 118} height="230" rx="10" fill={pool ? '#14856f' : '#eab36d'} />
            {pool ? (
              pockets.map((x) => (
                <circle
                  key={x}
                  cx={x}
                  cy="16"
                  r="12"
                  fill="#061e2c"
                  stroke={x === ball.pocket ? '#ffe464' : '#235950'}
                  strokeWidth="4"
                />
              ))
            ) : (
              <>
                {[70, 90, 110, 130, 150, 170].map((x) => (
                  <path key={x} d={'M' + x + ' 8v228'} stroke="#d99a55" strokeWidth="2" />
                ))}
                {rack.map((i) => (
                  <g key={i} transform={'translate(' + pins[i].x + ' ' + pins[i].y + ')'}>
                    {rolling && !bowl(aim, rack).includes(i) && (
                      <animate attributeName="opacity" from="1" to="0" begin=".55s" dur=".25s" fill="freeze" />
                    )}
                    <circle r="8" fill="white" />
                    <circle r="5" fill="none" stroke="#ed4761" strokeWidth="2" />
                  </g>
                ))}
              </>
            )}
            <path
              d={pool ? 'M120 214L' + (120 + aim) + ' 16' : 'M' + (120 + aim) + ' 214V23'}
              stroke={pool ? 'white' : '#512853'}
              strokeDasharray="4 5"
              strokeWidth="2"
            />
            {pool && (
              <circle cx={ball.x} cy={ball.y} r="9" fill="#ff754c" stroke="#ffcd86">
                {rolling && ball.hit && (
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    from="0 0"
                    to={ball.ex - ball.x + ' ' + (ball.ey - ball.y)}
                    begin="0.4s"
                    dur=".42s"
                    fill="freeze"
                  />
                )}
              </circle>
            )}
            <circle
              cx={pool ? 120 : 120 + aim}
              cy="214"
              r={pool ? 9 : 12}
              fill={pool ? 'white' : '#5732a9'}
              stroke={pool ? '#cff' : '#bd93fd'}
            >
              {rolling && (
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  from="0 0"
                  to={pool ? ball.cx - 120 + ' ' + (ball.cy - 214) : '0 -190'}
                  dur={pool ? '.4s' : '.75s'}
                  fill="freeze"
                />
              )}
            </circle>
          </svg>
          <small>
            {pool ? 'Line up the white ball, orange ball and gold pocket.' : 'Slide to position your ball. Clear all ten pins.'}
          </small>
          <input
            type="range"
            aria-label="Aim"
            min={pool ? -102 : -46}
            max={pool ? 102 : 46}
            step={pool ? 2 : 1}
            value={aim}
            disabled={rolling}
            onChange={(e) => set(+e.target.value)}
          />
          <button className="primary" disabled={rolling} onClick={() => roll(true)}>
            {pool ? 'Shoot' : 'Roll'}
          </button>
        </>
      )}
      <b role="status">{note}</b>
      {done && (
        <button
          onClick={() => {
            next(0);
            reset(pins.map((_, i) => i));
            score(0);
            say('');
          }}
        >
          Play again
        </button>
      )}
    </section>
  );
}
const camp = ['Groundsheet', 'Poles', 'Tent fly', 'Pegs', 'Lantern'];
const route = [1, 2, 3, 2, 1, 0, 1, 2];
export function Outdoors({ kind, save }: Props) {
  const camping = kind === 'Camping';
  const [step, advance] = useState(0),
    [miss, penalty] = useState(0),
    [note, say] = useState('');
  const total = camping ? camp.length : route.length,
    done = step === total,
    score = Math.max(100, 1000 - 100 * miss);
  function choose(ok: boolean) {
    if (!ok) {
      penalty(miss + 1);
      say(camping ? 'Check the packing guide.' : 'Stay on the amber route.');
      return;
    }
    say('');
    advance(step + 1);
    if (step + 1 === total) save(kind, score);
  }
  return (
    <section className="es-box">
      <strong>
        {camping ? 'Emerald Forest · Set up camp' : 'Adventure Park · Summit route'} · {step}/{total}
      </strong>
      {camping ? (
        <>
          <Landscape step={step} />
          {!done && (
            <>
              <small>Pitch in this order · {camp.join(' → ')}</small>
              <div className="es-row">
                {[2, 4, 1, 0, 3].map((i) => (
                  <button key={i} disabled={i < step} onClick={() => choose(i === step)}>
                    {camp[i]}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <>
          <div className="z-wall">
            {route.map((col, i) => (
              <div key={i}>
                {[0, 1, 2, 3].map((n) => (
                  <button
                    key={n}
                    disabled={step !== i}
                    aria-label={'Hold ' + (i + 1) + '-' + (n + 1)}
                    className={n === col ? 'amber' : ''}
                    onClick={() => choose(n === col)}
                  >
                    {n === col ? (i < step ? '✓' : i + 1) : '•'}
                  </button>
                ))}
              </div>
            ))}
          </div>
          <small>Climb from the bottom. Tap each amber hold in order.</small>
        </>
      )}
      <small role="status">
        {note} {miss} mistakes · −100 each
      </small>
      {done && (
        <button
          className="primary"
          onClick={() => {
            advance(0);
            penalty(0);
          }}
        >
          {score} points · Play again
        </button>
      )}
    </section>
  );
}
function Landscape({ step, t = 0 }: { step: number; t?: number }) {
  return (
    <svg viewBox="0 0 320 190" role="img" aria-label="A campsite under the stars" className="z-film">
      <defs>
        <linearGradient id="dusk" x2="0" y2="1">
          <stop stopColor="#1a2254" />
          <stop offset="1" stopColor="#d884a4" />
        </linearGradient>
      </defs>
      <rect width="320" height="190" fill="url(#dusk)" />
      {Array.from({ length: 36 }, (_, i) => (
        <circle key={i} cx={(i * 43) % 320} cy={(i * 37) % 92} r={1 + 0.65 * Math.sin(i + t * 3)} fill="#fffac8" />
      ))}
      <circle cx={260 - t * 5} cy={58 - t * 2} r="20" fill="#ffe6af" />
      <path d="M0 120L75 46 142 108 208 62 320 121V190H0" fill="#424678" />
      <path d="M0 95 Q130 132 320 98V190H0" fill="#126366" />
      <path d="M0 159 Q156 102 320 142V190H0" fill="#103d47" />
      {[18, 54, 273, 305].map((x, i) => (
        <path
          key={x}
          transform={'translate(' + x + ' ' + (i % 2) * 26 + ')'}
          d="M0 54L-22 110H-12L-29 137H29L12 110H22Z"
          fill="#102d40"
        />
      ))}
      {step >= 1 && <ellipse cx="150" cy="161" rx="83" ry="8" fill="#447e73" />}
      {step >= 2 && <path d="M87 161L124 93 162 161M124 93H197L234 161" stroke="#ffe5ae" strokeWidth="4" fill="none" />}
      {step >= 3 && (
        <>
          <path d="M124 93H197L234 161H162Z" fill="#f37b4a" />
          <path d="M87 161L124 93 162 161Z" fill="#ffd36e" />
          <path d="M103 161L124 116 145 161Z" fill={step === 5 ? '#fff7b8' : '#643751'} />
        </>
      )}
      {step >= 4 && <path d="M69 165L124 93M197 93L250 165" stroke="#fff3bc" fill="none" />}
      {step === 5 && <circle cx="124" cy="145" r={30 + 2 * Math.sin(t * 4)} fill="#ffef93" opacity=".2" />}
      {t > 0 && (
        <path
          transform={'translate(' + (t * 35 - 48) + ' ' + (18 + t * 2) + ')'}
          d="M0 0L-52 -7 -5 -4 0 -9 2 -3 9 0 2 2 0 8 -2 2Z"
          fill="#ffe590"
        />
      )}
    </svg>
  );
}
function Screening(){
  const [film,setFilm]=useState('');
  const [error,show]=useState('');
  useEffect(()=>()=>{if(film)URL.revokeObjectURL(film)},[film]);
  return <section className="es-box">
    <strong>Private screening</strong>
    <p>Choose a film from this device. It stays here. Closing Cinema ends playback.</p>
    <input type="file" accept="video/*" aria-label="Choose a film" style={{maxWidth:'100%'}} onChange={e=>{
      const file=e.target.files?.[0];
      if(!file)return;
      e.currentTarget.value='';
      if(!file.type.startsWith('video/')){show('Choose a video file.');return}
      show('');setFilm(URL.createObjectURL(file));
    }}/>
    {film&&<><video key={film} src={film} controls playsInline style={{width:'100%',background:'#111',borderRadius:12}} onError={()=>show('Try a video format supported by this browser.')}/>
    <button onClick={()=>{setFilm('');show('')}}>End screening</button></>}
    {error&&<small role="alert">{error}</small>}
  </section>
}
export function Cinema() {
  const [start, play] = useState(0),
    [t, time] = useState(0);
  useEffect(() => {
    if (!start) return;
    const timer = setInterval(() => {
      const n = Math.min(12, (performance.now() - start) / 1000);
      time(n);
      if (n === 12) clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, [start]);
  return (
    <section className="es-box">
      <Screening/>
      <strong>Spark Cinema · A Light in the Hills</strong>
      <Landscape step={start ? Math.min(5, Math.floor(t / 1.8)) : 5} t={t} />
      <progress value={t} max={12} />
      <small>Original silent short · 12 seconds</small>
      <button
        className="primary"
        disabled={!!start && t < 12}
        onClick={() => {
          time(0);
          play(performance.now());
        }}
      >
        {!start ? 'Watch now' : t === 12 ? 'Replay' : 'Screening…'}
      </button>
    </section>
  );
}
