import { useStore } from '../store';

/** A flat portrait for browsers without WebGL. */
export function StaticHollis() {
  const asleep = useStore((s) => s.phase === 'asleep');
  return (
    <div className="stage stage--static" aria-hidden="true">
      <svg viewBox="0 0 400 400">
        <path d="M150 262Q60 284 30 330L16 420H384L370 330Q340 284 250 262Z" fill="#8c3a22" />
        <path d="M94 340Q98 380 92 420M306 340Q302 380 308 420" stroke="#6a2a17" strokeWidth="3" fill="none" />
        <rect x="150" y="222" width="100" height="58" rx="16" fill="#7a321c" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${157 + i * 7.8} 228v46`} stroke="#652713" strokeWidth="2" />)}
        <g transform={asleep ? 'rotate(4 200 236) translate(0 8)' : undefined}>
          <path d="M268 62L312 -8" stroke="#77766f" strokeWidth="4" strokeLinecap="round" /><circle cx="312" cy="-8" r="5" fill="#c8401c" />
          <path d="M140 60Q142 36 200 36T260 60" fill="none" stroke="#4a2a1a" strokeWidth="11" strokeLinecap="round" />
          <rect x="104" y="58" width="192" height="164" rx="32" fill="#d9cfb8" />
          <rect x="118" y="72" width="164" height="136" rx="20" fill="#23272a" />
          <circle cx="184" cy="138" r="59" fill="#c9c6bd" /><circle cx="184" cy="138" r="53" fill="#0a0d0c" />
          {asleep
            ? <path d="M154 140h20M194 140h20" stroke="#6b4a26" strokeWidth="5" strokeLinecap="round" />
            : <><rect x="157" y="112" width="15" height="38" rx="7.5" fill="#ffc27a" /><rect x="196" y="112" width="15" height="38" rx="7.5" fill="#ffc27a" /></>}
          <circle cx="263" cy="98" r="10" fill="#0c0d0e" /><circle cx="263" cy="128" r="10" fill="#0c0d0e" /><circle cx="263" cy="152" r="4" fill={asleep ? '#5c1206' : '#ff5a2a'} />
          {[166, 172, 178, 184].map((y) => <path key={y} d={`M253 ${y}h20`} stroke="#000" strokeWidth="2.5" />)}
        </g>
        <path d="M140 222Q120 300 158 300M262 222Q300 330 246 350" fill="none" stroke="#17181a" strokeWidth="4" />
      </svg>
    </div>
  );
}
