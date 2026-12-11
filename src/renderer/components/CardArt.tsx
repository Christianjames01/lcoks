import { useId, type ReactNode } from 'react';

/**
 * Card faces drawn after each Philippine bank's and e-wallet's own card: its colours,
 * signature pattern and wordmark. Drawn in SVG (320 × 200), so they stay sharp at every
 * size and carry no sample names or numbers. The wallet card puts the chip, card ending,
 * your balance and the network mark on top.
 */

const F = 'Arial Black, Arial, Helvetica, sans-serif';
const R = 'Arial, Helvetica, sans-serif';

/** Wordmark text. */
function W({ x = 20, y = 38, size = 24, fill = '#fff', weight = 900, font = F, spacing = 0, children, italic, anchor }: { x?: number; y?: number; size?: number; fill?: string; weight?: number; font?: string; spacing?: number; children: ReactNode; italic?: boolean; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} fontWeight={weight} fontFamily={font} letterSpacing={spacing} fontStyle={italic ? 'italic' : undefined} textAnchor={anchor}>
      {children}
    </text>
  );
}

type Art = (id: string) => ReactNode;

/** Linear gradient definition. */
const lg = (id: string, stops: string[], x2 = 1, y2 = 1) => (
  <linearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
    {stops.map((c, i) => (
      <stop key={i} offset={i / Math.max(1, stops.length - 1)} stopColor={c} />
    ))}
  </linearGradient>
);
const rg = (id: string, stops: string[], cx = 0.7, cy = 0.5, r = 0.8) => (
  <radialGradient id={id} cx={cx} cy={cy} r={r}>
    {stops.map((c, i) => (
      <stop key={i} offset={i / Math.max(1, stops.length - 1)} stopColor={c} />
    ))}
  </radialGradient>
);
const bg = (fill: string) => <rect width="320" height="200" fill={fill} />;

/** Dots that fade along a diagonal band (Maya, BankCom). */
function halftone(color: string, from = 0, step = 9) {
  const out: ReactNode[] = [];
  for (let y = 0; y <= 200; y += step)
    for (let x = from; x <= 320; x += step) {
      const t = (x - y * 0.9 - 60) / 160;
      const r = Math.max(0, 1 - Math.abs(t)) * 3.2;
      if (r > 0.3) out.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={color} />);
    }
  return <g>{out}</g>;
}

/** Concentric rings. */
const rings = (cx: number, cy: number, from: number, to: number, step: number, color: string, width = 1) => (
  <g fill="none" stroke={color} strokeWidth={width}>
    {Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => (
      <circle key={i} cx={cx} cy={cy} r={from + i * step} />
    ))}
  </g>
);

/** Parallel diagonal lines. */
const lines = (color: string, step = 8, width = 1, angle = -35) => (
  <g stroke={color} strokeWidth={width} transform={`rotate(${angle} 160 100)`}>
    {Array.from({ length: 80 }, (_, i) => (
      <line key={i} x1={-200 + i * step} y1="-200" x2={-200 + i * step} y2="400" />
    ))}
  </g>
);

const ARTS: Record<string, Art> = {
  // ---------------------------------------------------------------- e-wallets
  gcash: (u) => (
    <>
      <defs>{rg(`${u}a`, ['#2F7BFF', '#0A4FD6', '#062E8C'], 0.7, 0.5, 0.75)}</defs>
      {bg(`url(#${u}a)`)}
      {rings(225, 100, 18, 170, 11, 'rgba(255,255,255,0.10)', 1.4)}
      <path d="M262 62a54 54 0 1 0 14 40h-40" fill="none" stroke="#5FA0FF" strokeWidth="15" strokeLinecap="round" opacity="0.85" />
      <path d="M288 60a72 72 0 0 1 0 82M302 48a90 90 0 0 1 0 106" fill="none" stroke="#9CC4FF" strokeWidth="6" strokeLinecap="round" opacity="0.5" />
      <W size={22}>GCash</W>
    </>
  ),
  maya: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1B1B1B', '#050505'])}</defs>
      {bg(`url(#${u}a)`)}
      {halftone('rgba(255,255,255,0.22)')}
      <path d="M210 200L320 120V200Z" fill="#C9A45B" opacity="0.85" />
      <W size={30} fill="#3BE8A0" font={R} weight={700} spacing={-1}>
        maya
      </W>
    </>
  ),
  grabpay: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#00C35A', '#00A84B', '#007A36'])}</defs>
      {bg(`url(#${u}a)`)}
      <circle cx="270" cy="40" r="120" fill="#009A44" opacity="0.6" />
      <circle cx="300" cy="190" r="90" fill="#00803A" opacity="0.6" />
      <W size={26} font={R} weight={700}>
        Grab<tspan fontWeight={400}>Pay</tspan>
      </W>
    </>
  ),
  shopeepay: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#FF7A3D', '#EE4D2D', '#D0361A'])}</defs>
      {bg(`url(#${u}a)`)}
      <g transform="translate(205 40)" opacity="0.22" fill="#fff">
        <path d="M10 40h100l-10 110H20Z" />
        <path d="M38 40a22 22 0 0 1 44 0" fill="none" stroke="#fff" strokeWidth="9" />
      </g>
      <W size={24} font={R} weight={700}>
        ShopeePay
      </W>
    </>
  ),
  coinsph: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#2B6BFF', '#0B3FD4', '#06237A'])}</defs>
      {bg(`url(#${u}a)`)}
      <g transform="translate(240 100) rotate(45)" opacity="0.9">
        <rect x="-8" y="-62" width="16" height="50" rx="8" fill="#FF5A5F" />
        <rect x="-8" y="12" width="16" height="50" rx="8" fill="#22C55E" />
        <rect x="-62" y="-8" width="50" height="16" rx="8" fill="#FBBF24" />
        <rect x="12" y="-8" width="50" height="16" rx="8" fill="#38BDF8" />
      </g>
      <W size={24} font={R} weight={700}>
        coins
      </W>
    </>
  ),
  palawanpay: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#14A050', '#00843D', '#005A2B'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M150 200C210 120 260 90 320 80V200Z" fill="#FFD200" opacity="0.9" />
      <path d="M190 200C240 140 280 120 320 115V200Z" fill="#F5B700" />
      <W size={22} font={R} weight={800}>
        PalawanPay
      </W>
    </>
  ),
  diskartech: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1CC2DE', '#0094B8', '#006A8A'])}</defs>
      {bg(`url(#${u}a)`)}
      <circle cx="290" cy="30" r="90" fill="#FFC20E" opacity="0.18" />
      <rect x="225" y="60" width="54" height="80" rx="18" fill="none" stroke="#FFC20E" strokeWidth="8" opacity="0.8" />
      <W size={22} font={R} weight={800}>
        DiskarTech
      </W>
    </>
  ),
  qrph: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1A4DC4', '#0038A8', '#001E5E'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M220 0H320V200H180Z" fill="#CE1126" opacity="0.85" />
      <path d="M200 0H222L182 200H160Z" fill="#FCD116" />
      <W size={26}>QR Ph</W>
    </>
  ),
  paypal: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#0070E0', '#003087', '#001C64'])}</defs>
      {bg(`url(#${u}a)`)}
      <W x={300} y={170} size={150} fill="rgba(255,255,255,0.08)" italic anchor="end">
        P
      </W>
      <W size={26} italic>
        PayPal
      </W>
    </>
  ),
  lazada: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1A0E9C', '#3A1FD0', '#F57224'], 1, 0.6)}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M250 60l30-15 30 15v40l-30 25-30-25Z" fill="#FF3E6C" opacity="0.85" />
      <W size={24} font={R} weight={800}>
        Lazada
      </W>
    </>
  ),
  tayocash: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#6A4BEA', '#4A2CC0', '#2D1890'])}</defs>
      {bg(`url(#${u}a)`)}
      <g transform="translate(250 100)" fill="#fff" opacity="0.85">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <rect key={a} x="-6" y="-42" width="12" height="28" rx="6" transform={`rotate(${a})`} />
        ))}
        <circle r="8" fill="#FFB400" />
      </g>
      <W size={22} font={R} weight={800}>
        TayoCash
      </W>
    </>
  ),

  // ------------------------------------------------------------ traditional
  bdo: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1250D6', '#0033A0', '#001A57'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M170 200L320 40V200Z" fill="#0A2A80" opacity="0.6" />
      {[0, 14, 28].map((d) => (
        <path key={d} d={`M${190 + d} 200L320 ${66 + d}`} stroke="#FFC72C" strokeWidth="2.5" opacity="0.8" />
      ))}
      <W size={30} spacing={-1}>
        BD<tspan fill="#FFC72C">O</tspan>
      </W>
    </>
  ),
  bpi: (u) => (
    <>
      <defs>
        {lg(`${u}a`, ['#D8232A', '#A80F16', '#6E080D'])}
        {lg(`${u}b`, ['rgba(255,255,255,0.18)', 'rgba(255,255,255,0)'])}
      </defs>
      {bg(`url(#${u}a)`)}
      {/* the woven lattice of the BPI debit card */}
      <g opacity="0.9">
        {[-120, -40, 40, 120, 200, 280].map((x) => (
          <rect key={`a${x}`} x={x} y="-60" width="34" height="340" fill={`url(#${u}b)`} transform={`rotate(40 ${x} 100)`} />
        ))}
        {[-60, 20, 100, 180, 260, 340].map((x) => (
          <rect key={`b${x}`} x={x} y="-60" width="34" height="340" fill="rgba(60,0,4,0.28)" transform={`rotate(-40 ${x} 100)`} />
        ))}
      </g>
      <path d="M236 56l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#F7D774" opacity="0.8" />
      <rect x="20" y="16" width="20" height="24" rx="4" fill="#E9B949" />
      <W x={46} y={38} size={26}>
        BPI
      </W>
    </>
  ),
  metrobank: (u) => (
    <>
      <defs>
        {lg(`${u}a`, ['#0F7C73', '#0A5E58', '#06403C'])}
        {lg(`${u}b`, ['#1FA195', '#0C6D65'])}
      </defs>
      {bg(`url(#${u}a)`)}
      <path d="M120 200C230 170 230 60 320 0V200Z" fill={`url(#${u}b)`} opacity="0.9" />
      <path d="M120 200C230 170 230 60 320 0" fill="none" stroke="#B8E6DF" strokeWidth="1.5" opacity="0.6" />
      <path d="M20 26l12-10 12 10v12H20Z" fill="none" stroke="#fff" strokeWidth="3" />
      <W x={50} y={38} size={20} font={R} weight={700}>
        Metrobank
      </W>
    </>
  ),
  pnb: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1A4C9E', '#0A2F6B', '#061C40'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M200 0H320V200H140Z" fill="#0E3A82" />
      <path d="M196 0H212L152 200H136Z" fill="#D7141A" />
      <path d="M222 0H230L170 200H162Z" fill="#FCD116" opacity="0.9" />
      <W size={28}>PNB</W>
    </>
  ),
  landbank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#2E9E3A', '#007A33', '#004D20'])}</defs>
      {bg(`url(#${u}a)`)}
      <g transform="translate(255 120)" fill="#7DD35A" opacity="0.55">
        <path d="M0 40C-6 0-6-30 0-60 6-30 6 0 0 40Z" />
        <path d="M0 40C-30 20-44-6-48-30-20-16-6 6 0 40Z" />
        <path d="M0 40C30 20 44-6 48-30 20-16 6 6 0 40Z" />
      </g>
      <path d="M150 200C210 170 270 168 320 176V200Z" fill="#F5D000" opacity="0.85" />
      <W size={22}>LANDBANK</W>
    </>
  ),
  dbp: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1655C9', '#3A2D9E', '#8A2D8E'], 1, 0.4)}</defs>
      {bg(`url(#${u}a)`)}
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M0 ${150 - i * 18}C100 ${110 - i * 18} 200 ${190 - i * 18} 320 ${120 - i * 18}`} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="10" />
      ))}
      <W size={28}>DBP</W>
    </>
  ),
  chinabank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#F0262B', '#C8131A', '#7E0B0F'])}</defs>
      {bg(`url(#${u}a)`)}
      <g transform="translate(225 52)" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="14">
        <rect width="96" height="96" rx="18" />
        <path d="M70 30H30V66H70M30 48H62" />
      </g>
      <W size={20}>CHINABANK</W>
    </>
  ),
  rcbc: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#2A2A2A', '#151515', '#050505'])}</defs>
      {bg(`url(#${u}a)`)}
      {lines('rgba(255,255,255,0.04)', 3, 1, 60)}
      <path d="M36 12l18 10v20l-18 10-18-10V22Z" fill="none" stroke="#C9A24C" strokeWidth="2.4" />
      <W x={60} y={38} size={22} fill="#D8B45C" font={R} weight={400} spacing={2}>
        RCBC
      </W>
    </>
  ),
  securitybank: (u) => (
    <>
      <defs>
        {lg(`${u}a`, ['#24465C', '#1A3446', '#0B1A24'])}
        {lg(`${u}b`, ['#8BD14A', '#2BB0E8'])}
      </defs>
      {bg(`url(#${u}a)`)}
      <path d="M300 10C230 30 230 90 260 110S300 180 220 200H270C330 170 300 120 280 100S250 40 320 20Z" fill={`url(#${u}b)`} opacity="0.75" />
      <W size={20} font={R} weight={700}>
        Security Bank
      </W>
    </>
  ),
  unionbank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#FF9A2E', '#F47A00', '#D35F00'])}</defs>
      {bg(`url(#${u}a)`)}
      <W x={330} y={190} size={170} fill="rgba(255,255,255,0.13)" anchor="end" spacing={-14}>
        UB
      </W>
      <W size={22} font={R} weight={800}>
        UnionBank
      </W>
    </>
  ),
  eastwest: (u) => (
    <>
      <defs>
        {lg(`${u}a`, ['#7A7A7E', '#4E4E52', '#2C2C2F'])}
        {lg(`${u}b`, ['#9E2BB5', '#6A1F8A'])}
      </defs>
      {bg(`url(#${u}a)`)}
      <path d="M150 200L320 30V110L230 200Z" fill="rgba(255,255,255,0.12)" />
      <path d="M32 14L46 28 32 42 18 28Z" fill={`url(#${u}b)`} />
      <path d="M32 22L38 28 32 34 26 28Z" fill="#E6D33A" />
      <W x={52} y={38} size={24} fill="#E7A6F5" font={R} weight={700}>
        eastwest
      </W>
    </>
  ),
  psbank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#5D86B5', '#355F92', '#1D3E68'])}</defs>
      {bg(`url(#${u}a)`)}
      <g transform="translate(222 40)" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="9">
        <rect width="80" height="96" rx="16" />
        <path d="M18 30H62M18 50H62M18 70H62" />
      </g>
      <W size={26}>
        <tspan fill="#E4002B">PS</tspan>Bank
      </W>
    </>
  ),
  aub: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#D6242D', '#A60F1C', '#640810'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M170 200L320 60V100L215 200Z" fill="#E8B44C" opacity="0.28" />
      <path d="M235 200L320 120V150L270 200Z" fill="#E8B44C" opacity="0.5" />
      <W size={28} fill="#F1C866">
        AUB
      </W>
    </>
  ),
  bankcom: () => (
    <>
      {bg('#0B0B10')}
      <g opacity="0.9">
        {halftone('rgba(80,170,255,0.5)', 120, 7)}
      </g>
      <circle cx="210" cy="90" r="30" fill="#E24FA0" opacity="0.18" />
      <circle cx="270" cy="120" r="34" fill="#46D19A" opacity="0.18" />
      <g transform="translate(20 16)" fill="#F2C531">
        <path d="M0 4C6 0 10 0 10 8V22C6 20 2 20 0 22Z" />
        <path d="M24 4C18 0 14 0 14 8V22C18 20 22 20 24 22Z" />
      </g>
      <W x={50} y={36} size={17}>
        Bank of Commerce
      </W>
    </>
  ),
  pbcom: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#ED2630', '#C30A14', '#7E0710'])}</defs>
      {bg(`url(#${u}a)`)}
      <W x={330} y={185} size={180} fill="rgba(255,255,255,0.12)" anchor="end">
        P
      </W>
      <W size={26}>PBCOM</W>
    </>
  ),
  sterling: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#7EC3EC', '#4A9BD6', '#2A72B0'])}</defs>
      {bg(`url(#${u}a)`)}
      <g transform="translate(270 34)">
        <circle r="16" fill="#F7A823" />
        <path d="M-10 6C0-14 14-6 6 6S-6 22 10 14" fill="none" stroke="#fff" strokeWidth="4" />
      </g>
      <W size={22} font={R} weight={700}>
        Sterling Bank
      </W>
      <W y={54} size={10} font={R} weight={400}>
        of Asia
      </W>
    </>
  ),
  maybank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#FFDA55', '#FFC72C', '#E8A800'])}</defs>
      {bg(`url(#${u}a)`)}
      <circle cx="262" cy="100" r="70" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="12" />
      <W size={24} fill="#111" font={R} weight={800}>
        Maybank
      </W>
    </>
  ),
  ctbc: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#00A396', '#00857C', '#00524C'])}</defs>
      {bg(`url(#${u}a)`)}
      <circle cx="268" cy="60" r="34" fill="#E60012" opacity="0.85" />
      <W size={24}>CTBC BANK</W>
    </>
  ),
  hsbc: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#E21D3A', '#B5174F', '#2E4FA8'], 1, 0.7)}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M90 200L250 0H300L140 200Z" fill="rgba(255,255,255,0.18)" />
      <path d="M150 200L310 0H320V12L170 200Z" fill="rgba(255,255,255,0.28)" />
      <g transform="translate(22 16)">
        <path d="M0 12L12 0V24ZM48 12L36 0V24ZM12 0H36L24 12ZM12 24H36L24 12Z" fill="#fff" />
      </g>
      <W x={78} y={38} size={22}>
        HSBC
      </W>
    </>
  ),

  // ---------------------------------------------------------- digital banks
  gotyme: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#4FF3F5', '#1ED8E2', '#00B4C4'])}</defs>
      {bg(`url(#${u}a)`)}
      <W x={340} y={190} size={170} fill="rgba(0,0,0,0.07)" anchor="end" spacing={-10}>
        GO
      </W>
      <W size={30} fill="#0A0A0A" spacing={-2}>
        GO
      </W>
      <W x={78} y={38} size={13} fill="#0A0A0A" font={R} weight={700}>
        Tyme
      </W>
    </>
  ),
  cimb: () => (
    <>
      {bg('#FAFAFA')}
      <path d="M210 50H270L306 86 270 122H210L246 86Z" fill="#EC1C24" />
      <path d="M210 50H246L282 86H246Z" fill="#8C0D10" />
      <path d="M20 18H40L48 28 40 38H20L28 28Z" fill="#EC1C24" />
      <W x={54} y={36} size={18} fill="#111" font={R} weight={800}>
        CIMB<tspan fontWeight={400}> BANK</tspan>
      </W>
    </>
  ),
  maribank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#FF8433', '#F56A12', '#E05A00'])}</defs>
      {bg(`url(#${u}a)`)}
      <W x={330} y={150} size={92} fill="rgba(255,255,255,0.12)" font={R} weight={800} anchor="end" spacing={-3}>
        Mari
      </W>
      <W size={26} font={R} weight={800} spacing={-0.5}>
        MariBank
      </W>
      <path d="M150 30q12 8 24 0" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  tonik: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#9A86FF', '#6C55F0', '#4227C9'])}</defs>
      {bg(`url(#${u}a)`)}
      <circle cx="300" cy="10" r="110" fill="#FF6FB5" opacity="0.25" />
      <W size={28} font={R} weight={700}>
        tonik
      </W>
    </>
  ),
  unobank: (u) => (
    <>
      <defs>
        {lg(`${u}a`, ['#24164F', '#120C33', '#060418'])}
        {lg(`${u}b`, ['#FF7A3D', '#E2338C', '#6A3DE8'], 1, 0)}
      </defs>
      {bg(`url(#${u}a)`)}
      <circle cx="290" cy="170" r="110" fill={`url(#${u}b)`} opacity="0.4" />
      <W size={30} fill={`url(#${u}b)`} font={R} weight={800}>
        uno
      </W>
      <W x={84} y={36} size={10} font={R} weight={600}>
        digital bank
      </W>
    </>
  ),
  uniondigital: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#7A5CC8', '#4E3693', '#251854'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M220 40V120A36 36 0 0 0 292 120V40" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="22" />
      <W size={20} font={R} weight={800}>
        UnionDigital
      </W>
    </>
  ),
  ownbank: () => (
    <>
      {bg('#0A0A0A')}
      <circle cx="270" cy="60" r="80" fill="#22C55E" opacity="0.14" />
      <W size={22} spacing={1}>
        OWN BANK
      </W>
    </>
  ),
  ofbank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#2D5BD6', '#1838A8', '#0B1F6E'])}</defs>
      {bg(`url(#${u}a)`)}
      <circle cx="262" cy="70" r="58" fill="rgba(255,255,255,0.14)" />
      <path d="M220 60q20-14 40 0t40 0M214 84q24 10 48 0t48 0" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="3" />
      <rect x="18" y="16" width="8" height="24" fill="#E4252B" />
      <rect x="28" y="16" width="16" height="24" fill="#FCD116" />
      <W x={50} y={36} size={16} font={R} weight={800}>
        Overseas FilipinoBank
      </W>
    </>
  ),

  // ----------------------------------------------------- other providers
  cebuana: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#1A5E8F', '#0E4A7B', '#062B4A'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M290 60A50 50 0 1 0 290 140" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="18" />
      <path d="M232 36q22-10 44 0" fill="none" stroke="#F5B400" strokeWidth="6" strokeLinecap="round" />
      <W size={22} font={R} weight={800}>
        Cebuana
      </W>
    </>
  ),
  mlhuillier: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#F02A31', '#D3141B', '#8E0E12'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M240 60H300L316 80 270 130 224 80Z" fill="rgba(255,255,255,0.22)" />
      <path d="M224 80H316M256 60L246 80 270 130 294 80 284 60" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
      <W size={22}>M LHUILLIER</W>
    </>
  ),
  palawanpawnshop: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#FFE04D', '#FFD200', '#F2B300'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M160 200C220 150 270 140 320 140V200Z" fill="#00843D" />
      <path d="M180 200C230 160 270 156 320 158" fill="none" stroke="#E4252B" strokeWidth="5" />
      <W size={20} fill="#C8102E">
        PALAWAN
      </W>
      <W y={58} size={13} fill="#00843D" font={R} weight={800}>
        PAWNSHOP
      </W>
    </>
  ),
  cardbank: (u) => (
    <>
      <defs>{lg(`${u}a`, ['#2A37D6', '#1E2BC8', '#0F1677'])}</defs>
      {bg(`url(#${u}a)`)}
      <path d="M236 150L258 58H280L258 150Z" fill="#FFD200" />
      <path d="M262 108L300 72M258 112L290 150" stroke="#FFD200" strokeWidth="16" />
      <path d="M284 40a26 26 0 0 1 22 22M284 26a40 40 0 0 1 36 36" fill="none" stroke="#FFD200" strokeWidth="6" strokeLinecap="round" />
      <W size={22} fill="#FFD200">
        CARD BANK
      </W>
    </>
  )
};
ARTS.mayabank = ARTS.maya!;

/** Whether a provider has a drawn card face. */
export const hasCardArt = (id: string | undefined): id is string => !!id && id in ARTS;

/** The drawn card face of a provider (fills the card). */
export function CardArt({ id }: { id: string }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '');
  const art = ARTS[id];
  if (!art) return null;
  return (
    <svg className="wcard-art" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
      {art(u)}
    </svg>
  );
}
