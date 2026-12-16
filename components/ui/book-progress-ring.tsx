import { bookProgressPresentation, type BookProgressDisplay } from '../../lib/book-progress';

export function BookProgressRing({progress, showPercent = false}:{progress?:BookProgressDisplay; showPercent?:boolean}) {
  const view=bookProgressPresentation(progress),state=view?.state??'hidden';
  const compactLabel = showPercent && state === 'spark' ? '<1%'
    : showPercent && state === 'complete' ? '100%'
    : view?.label;
  const circumference=2*Math.PI*18,angle=((view?.arcPercent??0)/100*360-90)*Math.PI/180;
  return <span className="book-progress-indicator" data-state={state} data-tier={state}>
    <span className="book-progress-ring" aria-hidden="true">
      <svg width="44" height="44" viewBox="0 0 44 44" focusable="false">
        <circle className="book-progress-shadow" cx={state==='complete'?23.2:22} cy="23.5" r="18"/>
        <circle className="book-progress-disc" cx="22" cy="22" r="18"/>
        <circle className="book-progress-track" cx="22" cy="22" r="18" fill="none" strokeWidth={state==='idle'||state==='loading'?1.5:2}/>
        <circle className="book-progress-arc" cx="22" cy="22" r="18" fill="none" strokeWidth={state==='complete'?2:3.75} strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference*(1-(view?.arcPercent??0)/100)} transform="rotate(-90 22 22)"/>
        {state==='momentum'&&<circle className="book-progress-tip" cx={22+18*Math.cos(angle)} cy={22+18*Math.sin(angle)} r="2.3"/>}
        {state==='complete'?<path className="book-progress-check" d="m15.5 22 4.5 4.5 8.5-9" fill="none" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round"/>:<text x="22" y={view?.subLabel?19:22} dy=".35em" textAnchor="middle">{view?.label}{view?.subLabel&&<tspan className="book-progress-unit" x="22" y="31">{view.subLabel}</tspan>}</text>}
      </svg>
    </span>
    <span className="book-progress-small" aria-hidden="true"><span className="book-progress-line"><span style={{width:`${view?.percent??0}%`}}/></span><span className="book-progress-label">{compactLabel || '\u00A0'}{!showPercent && view?.subLabel && ` ${view.subLabel}`}</span></span>
    {view&&state!=='loading'&&<span className="sr-only">{', '}{progress?.detailLabel??(state==='complete'?'100%':`${view.label}${view.subLabel?` ${view.subLabel}`:''}`)}</span>}
  </span>;
}
