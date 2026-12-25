import { useId } from 'react';
import { Crown, Star } from 'lucide-react';

// Each face of the turning leaf can appear twice during a turn.
export function PassportEmblem() {
  const uid = useId().replace(/:/g, '');
  return (
    <svg className="cp-emblem" viewBox="0 0 260 260" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={uid + 'foil'} x2=".4" y2="1">
          <stop stopColor="#FAF5FF"/><stop offset=".45" stopColor="#D6C1E8"/>
          <stop offset="1" stopColor="#9A6BCC"/>
        </linearGradient>
        <pattern id={uid + 'dots'} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="2.05" fill="white"/>
        </pattern>
        <mask id={uid + 'screen'}><path fill={'url(#' + uid + 'dots)'} d="M0 0H260V260H0Z"/></mask>
        <path id={uid + 'petal'} d="M130 30Q166 33 195 64T160 63Q146 54 130 30Z" />
      </defs>
      <g stroke="#9A6BCC" strokeWidth=".75">
        {[76,89,99,112].map(r => <circle key={r} cx="130" cy="130" r={r} opacity=".64"/>)}
        <circle cx="130" cy="130" r="107" strokeDasharray="1 3.67" strokeWidth="4"/>
        {Array.from({length: 36}, (_,i) => (
          <use href={'#' + uid + 'petal'} key={i} transform={'rotate(' + i*10 + ' 130 130)'} opacity=".48"/>
        ))}
        {[0,45,90,135,180,225,270,315].map(angle => (
          <g key={angle} transform={'rotate(' + angle + ' 130 130)'}>
            <path d="M130 12V43" />
            <path d="M130 8L135 18 130 28 125 18Z" stroke="#D6C1E8" fill="#3E1F5E"/>
          </g>
        ))}
      </g>
      <path mask={'url(#' + uid + 'screen)'} fill={'url(#' + uid + 'foil)'}
        d="M130 62 182 91V113L156 99 130 85 101 101 182 145V169L130 198 78 169V147L130 175 159 159 78 115V91Z"/>
      <path d="M102 137 78 150M158 123 182 110" stroke="#D6C1E8" strokeWidth="3"/>
    </svg>
  );
}

export function GoldSeal({ year }: {year?: number}) {
  return (
    <div className="cp-foil" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <polygon points={Array.from({length:72}, (_,i) => {
          const a = i * Math.PI / 36;
          const r = i % 2 ? 55 : 60;
          return [60 + r*Math.cos(a), 60 + r*Math.sin(a)].map(n => n.toFixed(2)).join(',');
        }).join(' ')} fill="currentColor"/>
        <g fill="none" stroke="#1B0D2E">
          <circle cx="60" cy="60" r="51"/>
          <circle cx="60" cy="60" r="46" strokeWidth="4" strokeDasharray=".7 3"/>
          <circle cx="60" cy="60" r="41"/>
        </g>
      </svg>
      <div>{year ? <><Star size={16} fill="currentColor"/>{year}</> : <Crown size="48%" strokeWidth={1.6}/>}</div>
    </div>
  );
}

export function MatRulers() {
  return <>
    {['top','bottom','left','right'].map(edge => (
      <div key={edge} className={'cp-ruler cp-' + edge} aria-hidden="true">
        {Array.from({ length: 60 }, (_, n) => <span key={n}>{String(n).padStart(2,'0')}</span>)}
      </div>
    ))}
    {['tl','tr','bl','br'].map(corner => <span aria-hidden="true" key={corner} className={'cp-register cp-' + corner}/>)}
  </>;
}
