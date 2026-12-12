import type { summarizeShelfProgress } from '../../lib/book-progress';
export function SeriesProgressPill({value,label,detail}:{value:ReturnType<typeof summarizeShelfProgress>;label:string;detail?:string}) {
  if(!value)return null;
  const percent=value.started&&value.percent<1?'<1%':`${Math.round(value.percent)}%`;
  return <span className="shelf-series-progress"><span className="shelf-series-bar" aria-hidden="true"><span style={{width:`${value.percent}%`}}/></span><span>{label}</span><span className="shelf-series-percent"> · {percent}</span>{detail&&<span className="shelf-series-detail"> · {detail}</span>}</span>;
}
