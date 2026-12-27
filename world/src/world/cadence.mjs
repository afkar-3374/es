// Pace rendering in seconds, independent of a 60/90/120/144 Hz panel.
export function cadence(){
  let deadline=0,last=0,rate=0;
  return (now,hz)=>{
    if(!hz){deadline=last=rate=0;return 0}
    if(rate!==hz){rate=hz;deadline=now}
    if(now+0.6<deadline)return 0;
    const period=1000/rate;
    deadline=now-deadline>=period?now+period:deadline+period;
    const dt=last?Math.min(0.1,(now-last)/1000):1/rate;
    last=now;
    return dt;
  };
}
