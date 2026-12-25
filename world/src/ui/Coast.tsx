// Original travel poster for the welcome screen.
export function Coast() {
  return (
    <svg className="coast" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="evening" x2="0" y2="1">
          <stop stopColor="#238cb0" />
          <stop offset=".45" stopColor="#9adcd5" />
          <stop offset=".78" stopColor="#ffe09c" />
          <stop offset="1" stopColor="#ff9d73" />
        </linearGradient>
        <linearGradient id="surf" x2=".1" y2="1">
          <stop stopColor="#56c1be" />
          <stop offset="1" stopColor="#08677c" />
        </linearGradient>
        <g id="palm">
          <path d="M-9 0Q18-89 0-185Q32-121 8 0" fill="#512d35" />
          {[-85, -48, -12, 30, 75, 122, 162, 201].map((angle, i) => (
            <path
              key={angle}
              transform={'translate(0 -182) rotate(' + angle + ')'}
              fill={['#154947', '#21634e', '#083f44'][i % 3]}
              d="M0 0Q45-51 111 13L78 2L80-4L70 1L54-4L49-13L49-4Q17-9 0 0"
            />
          ))}
        </g>
        <g id="boat">
          <path fill="#133d50" d="M-50 0Q0 12 50-6L32 11H-27Z" />
          <path stroke="#214053" strokeWidth="3" d="M2 3V-85" />
          <path fill="#fff4d2" d="M-3-78L-39-4L-3-7Z" />
          <path fill="#f3643e" d="M8-62L37-9L8-6Z" />
        </g>
      </defs>
      <path fill="url(#evening)" d="M0 0H1440V510H0Z" />
      <circle cx="796" cy="390" r="128" fill="#ffedb6" opacity=".3" />
      <circle cx="796" cy="390" r="100" fill="#fff5c5" />
      <path fill="#fff5cf" opacity=".65" d="M390 279q45-19 98-17q37-50 93-15q50-9 91 24ZM940 205q40-13 95-13q45-55 119-10q42-4 96 21Z" />
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          transform={'translate(' + (677 + 36 * i) + ' ' + (206 - 18 * i + Math.sin(i * 3) * 30) + ') scale(' + (1 - i * 0.13) + ')'}
          d="M-18-5Q-5-6 0 3Q6-7 18-7"
          fill="none"
          stroke="#174656"
          strokeWidth="3"
        />
      ))}
      <path d="M0 466L340 414L480 438L527 420L715 498H0M865 498L1060 390L1120 402L1330 275L1440 306V500" fill="#568e92" />
      <path d="M0 490H1440V900H0Z" fill="url(#surf)" />
      {Array.from({ length: 74 }, (_, i) => (
        <rect
          key={i}
          x={770 + Math.sin(773 * i) * (30 + i * 1.6)}
          y={494 + i * 3.9}
          width={10 + 64 * Math.sin(i) ** 2}
          height={2 + (i % 4)}
          fill="#ffe7a2"
          opacity={0.85 - i * 0.009}
          rx="4"
        />
      ))}
      {Array.from({ length: 80 }, (_, i) => (
        <rect key={i} x={(i * 517) % 1440} y={500 + i * 5} width={16 + ((i * 13) % 93)} height="3" rx="2" fill="#c4fff3" opacity=".36" />
      ))}
      <use href="#boat" transform="translate(651 576) scale(.85)" />
      <use href="#boat" transform="translate(880 527) scale(.4)" />
      <path fill="#194d50" d="M864 527L949 474L1020 443L1440 371V540L1144 558Z" />
      {[980, 1020, 1190, 1240, 1320].map((x, i) => (
        <use key={x} href="#palm" transform={'translate(' + x + ' 430) scale(' + (0.46 + i * 0.065) + ')'} />
      ))}
      <path fill="#ad5541" d="M939 446L1440 345V499L1050 516L939 485Z" />
      {Array.from({ length: 21 }, (_, i) => (
        <rect key={i} x={940 + i * 25} y={434 - i * 5} width="16" height="24" fill="#ad5541" />
      ))}
      {[1096, 1312].map((x, i) => (
        <g key={x} transform={'translate(' + x + ' ' + (380 - i * 55) + ')'}>
          <path fill="#813a36" d="M-61 0H61L76 138Q0 160-76 138Z" />
          <path fill="#d67348" d="M-61 0H10L6 149L-76 138Z" />
          <path stroke="#f5a255" strokeWidth="7" d="M-64 22H64" />
          {[-50, -25, 0, 25, 50].map((dx) => (
            <g key={dx}>
              <rect x={dx - 9} y="-17" width="18" height="22" fill={dx > 5 ? '#813a36' : '#d67348'} />
              <rect x={dx - 3} y="41" width="6" height="15" fill="#512d35" />
            </g>
          ))}
        </g>
      ))}
      <path fill="#14434b" d="M899 538L982 504L1030 516L1109 492L1198 522L1440 461V600Z" />
      <path fill="#ffcf87" d="M1440 563Q1230 582 1150 661T647 900H1440Z" />
      <path stroke="#fff6d8" strokeWidth="9" fill="none" d="M1440 553Q1230 572 1140 651T607 900" />
      <path fill="#268464" d="M1440 620Q1250 619 1180 713L831 900H1440Z" />
      <use href="#palm" transform="translate(1450 770) rotate(-14) scale(2.85)" />
      <use href="#palm" transform="translate(104 830) rotate(17) scale(-3.1 3.1)" />
      {Array.from({ length: 46 }, (_, i) => (
        <ellipse
          key={i}
          transform={'translate(' + i * 34 + ' ' + (900 - 112 * Math.cos(i * 0.157) ** 6) + ') rotate(' + 60 * Math.sin(i) + ')'}
          rx="34"
          ry={78 + 36 * Math.cos(i)}
          fill={['#083b40', '#0e5650', '#10695b'][i % 3]}
        />
      ))}
    </svg>
  );
}
