import React from 'react';
const colors=['#12696b','#6d5a95','#bd661e'];
export function LearningCurve({history,previous}:{history:any[];previous?:any[]|null}){
  const all=[...history,...(previous||[])];
  const max=Math.max(.1,...all.flatMap(r=>[r.train,r.validation]));
  const last=Math.max(1,...all.map(r=>r.epoch));
  const points=(rows:any[],key:string)=>rows.map(r=>`${64+r.epoch/last*680},${215-r[key]/max*155}`).join(' ');
  return <svg className="bell-chart" viewBox="0 0 800 272" role="img" aria-label="Measured training and validation error by training round" data-testid="learning-curve"><title>Measured learning curve</title>{[0,.5,1].map(v=><g key={v}><line x1="64" x2="744" y1={215-v*155} y2={215-v*155} stroke="#dce4e7"/><text x="54" y={220-v*155} textAnchor="end" fontSize="16" fill="#53636e">{(v*max).toFixed(2)}</text></g>)}{previous&&<polyline points={points(previous,'validation')} stroke={colors[1]} strokeWidth="2.5" strokeDasharray="3 5" fill="none"/>}<polyline points={points(history,'train')} stroke={colors[0]} strokeWidth="3" fill="none"/><polyline points={points(history,'validation')} stroke={colors[2]} strokeWidth="3" strokeDasharray="7 4" fill="none"/><text x="64" y="24" fontSize="16" fill={colors[0]}>Training</text><text x="176" y="24" fontSize="16" fill={colors[2]}>Validation</text>{previous&&<text x="304" y="24" fontSize="16" fill={colors[1]}>Previous validation</text>}<text x="64" y="239" fontSize="16">0</text><text x="744" y="239" textAnchor="end" fontSize="16">{last}</text><text x="338" y="265" fontSize="16">Training round</text></svg>;
}
export function SelectionBars({comparisons,total}:{comparisons:any[];total:number}){
  const max=Math.max(1,total,...comparisons.map(c=>c.found));
  return <div className="bell-selection-chart" role="img" aria-label="Historically defective classes covered by each review method" data-testid="selection-graph">{comparisons.map((c,i)=><div className="bell-selection-bar" key={c.strategy}><span>{c.strategy}</span><div className="bell-selection-track"><span style={{width:(100*c.found/max)+'%',background:colors[i]}}/></div><b>{Number.isInteger(c.found)?c.found:c.found.toFixed(2)}</b></div>)}<p className="bell-small">Scale: 0 to {max} historically defective classes. Every method has the same line budget.</p></div>;
}
export function BudgetCurve({points,total}:{points:any[];total:number}){
  const max=Math.max(1,total),xmin=Math.min(...points.map(p=>p.percent)),xmax=Math.max(...points.map(p=>p.percent));
  const x=(v:number)=>72+(v-xmin)/Math.max(1,xmax-xmin)*620;
  const y=(v:number)=>222-v/max*155;
  return <svg className="bell-chart" viewBox="0 0 800 288" role="img" aria-label="Measured defective-class coverage at 10, 20 and 30 percent review budgets" data-testid="budget-graph"><title>Measured results at three review budgets</title>{[0,.5,1].map(v=><g key={v}><line x1="72" x2="692" y1={y(v*max)} y2={y(v*max)} stroke="#dce4e7"/><text x="58" y={y(v*max)+5} textAnchor="end" fontSize="16">{Math.round(v*max)}</text></g>)}{points[0].comparisons.map((c:any,i:number)=><g key={c.strategy}><text x={i===0?72:i===1?230:480} y="25" fill={colors[i]} fontSize="15">{c.strategy}</text><polyline points={points.map(p=>`${x(p.percent)},${y(p.comparisons[i].found)}`).join(' ')} fill="none" stroke={colors[i]} strokeWidth="3" strokeDasharray={i===2?'5 4':undefined}/>{points.map(p=><circle key={p.percent} cx={x(p.percent)} cy={y(p.comparisons[i].found)} r="4.5" fill={colors[i]}><title>{c.strategy}: {p.percent}% budget, {p.comparisons[i].found.toFixed(2)} defective classes covered</title></circle>)}</g>)}{points.map(p=><text key={p.percent} x={x(p.percent)} y="249" textAnchor="middle" fontSize="16">{p.percent}%</text>)}<text x="272" y="278" fontSize="16">Review budget (% of lines)</text></svg>;
}
