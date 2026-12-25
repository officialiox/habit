'use client';

import { useEffect, useRef, useState } from 'react';

const defaults = { theme:'Shadow Monarch (Default)', snow:'Medium', atmosphere:true, interactions:true, reduce:false };
type Preferences = typeof defaults;
const key = 'monarch.appearance';

function read(): Preferences {
  try { return {...defaults, ...JSON.parse(localStorage.getItem(key) || '{}')}; }
  catch { return defaults; }
}

function apply(p: Preferences) {
  const month = new Date().getMonth();
  const winter = p.theme === 'Frost Monarch (Winter)' ||
    (p.theme === 'Automatic Seasonal Theme' && (month === 11 || month < 2));
  Object.assign(document.documentElement.dataset, {
    winter, snow:p.snow, atmosphere:p.atmosphere, frost:winter && p.interactions,
    reduce:p.reduce, paused:document.hidden
  });
  window.dispatchEvent(new Event('monarch-change'));
}

export function Appearance(){
  const [prefs,setPrefs] = useState(defaults);
  const current = useRef(defaults);
  useEffect(()=>{
    current.current = read();
    setPrefs(current.current);
    let timer:number;
    function sync(){
      apply(current.current);
      clearTimeout(timer);
      const now = new Date();
      timer = window.setTimeout(sync, new Date().setHours(24,0,0,0)-now.getTime()+100);
    }
    sync();
    document.addEventListener('visibilitychange',sync);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',sync)};
  },[]);
  function update(change:Partial<Preferences>){
    const next = {...current.current,...change};
    current.current = next;
    setPrefs(next);
    try { localStorage.setItem(key,JSON.stringify(next)); } catch {}
    apply(next);
  }
  return <fieldset className="appearance">
    <legend className="sr-only">Appearance</legend>
    <label>Theme<select value={prefs.theme} onChange={e=>update({theme:e.target.value})}>
      {['Shadow Monarch (Default)','Frost Monarch (Winter)','Automatic Seasonal Theme'].map(t=><option key={t}>{t}</option>)}
    </select></label>
    <label>Snowfall<select value={prefs.snow} onChange={e=>update({snow:e.target.value})}>
      {['Off','Light','Medium','Heavy'].map(t=><option key={t}>{t}</option>)}
    </select></label>
    {(['atmosphere','interactions','reduce'] as const).map((k,i)=><label key={k}>
      <input type="checkbox" checked={prefs[k]} onChange={e=>update({[k]:e.target.checked})}/>
      {['Enable atmospheric effects','Enable frost interactions','Reduce motion'][i]}
    </label>)}
  </fieldset>;
}

export function WinterSnowfall({hero=false}:{hero?:boolean}){
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const canvas = ref.current!;
    const context = canvas.getContext('2d');
    if (!context) return;
    const ctx = context;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0;
    function start(){
      cancelAnimationFrame(frame);
      const {winter,reduce,atmosphere} = document.documentElement.dataset;
      const snow = document.documentElement.dataset.snow;
      const w=canvas.clientWidth, h=canvas.clientHeight;
      ctx.clearRect(0,0,w,h);
      if (!snow || !w || !h || document.hidden || winter!=='true' || motion.matches ||
          reduce==='true' || snow==='Off' || (hero && atmosphere==='false')) return;
      const ratio=Math.min(devicePixelRatio,2);
      canvas.width=w*ratio; canvas.height=h*ratio;
      ctx.setTransform(ratio,0,0,ratio,0,0);
      const mobile=innerWidth<=768;
      const total=snow==='Heavy' ? (mobile?35:120) : snow==='Light' ? (mobile?20:60) : (mobile?28:90);
      const count=hero?Math.ceil(total*.2):Math.floor(total*.8);
      const flakes=Array.from({length:count},()=>{
        const z=Math.random();
        return {x:Math.random()*w,y:Math.random()*h,d:.5+2.5*z*z,
          speed:7+z*16+Math.random()*8,phase:Math.random()*6.28,opacity:.15+.46*z};
      });
      let last=performance.now();
      function draw(now:number){
        frame=requestAnimationFrame(draw);
        if(now-last<1000/30)return;
        const dt=Math.min(.1,(now-last)/1000);
        last=now;
        ctx.clearRect(0,0,w,h);
        ctx.fillStyle='#f0f9ff';
        for(const f of flakes){
          f.y+=dt*f.speed;
          f.x+=dt*(4*Math.sin(now/4500)+6*Math.cos(f.phase+now/1900));
          if(f.y>h+5){f.y=-5; f.x=Math.random()*w}
          if(f.x>w+5)f.x=-5;
          if(f.x< -5)f.x=w+5;
          ctx.globalAlpha=f.opacity;
          ctx.shadowBlur=f.d>2.65?3:0;
          ctx.shadowColor='#bae6fd';
          ctx.beginPath();ctx.arc(f.x,f.y,f.d/2,0,Math.PI*2);ctx.fill();
        }
      }
      frame=requestAnimationFrame(draw);
    }
    const observer=new ResizeObserver(start);
    observer.observe(canvas);
    motion.addEventListener('change',start);
    window.addEventListener('monarch-change',start);
    return ()=>{observer.disconnect();cancelAnimationFrame(frame);
      motion.removeEventListener('change',start);window.removeEventListener('monarch-change',start)};
  },[hero]);
  return <canvas className={hero?'crown-snow':'winter-snow'} ref={ref} aria-hidden="true"/>;
}
