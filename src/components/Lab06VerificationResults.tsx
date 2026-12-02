import React from 'react';

type Check = {name: string; passed: boolean};
type Counts = {coverage: number; boundary_violations: number; missing_owners: number; components: number};
type CaseResult = {
  checks: Check[]; error: string | null;
  student_result: Counts | null; expected_result: Counts | null;
  student_graph: {adjacency: number[][]; laplacian: number[][]; eigenvalues: number[]} | null;
  design_result: {passed: boolean; violations: string[]} | null;
  selected_edge_count: number;
};
export type Lab06Verification = CaseResult & {suite: (CaseResult & {design: string})[]};

const measures: {key: keyof Counts; label: string; required: number}[] = [
  {key:'coverage',label:'Responsibilities covered',required:6},
  {key:'missing_owners',label:'Missing required owners',required:0},
  {key:'boundary_violations',label:'Boundary violations',required:0},
  {key:'components',label:'Connected groups',required:3},
];
const matrixText = (rows: number[][]) => rows.map(row => row.map(value =>
  Number.isInteger(value) ? String(value) : value.toPrecision(5)).join('\t')).join('\n');

export function Lab06VerificationResults({result,current,busy,onRerun}: {
  result: Lab06Verification; current: boolean; busy: boolean; onRerun: () => void;
}) {
  const matched=result.checks.filter(check=>check.passed).length;
  const checkerCorrect=!result.error&&result.checks.length===6&&matched===6;
  const suiteMatched=result.suite.reduce((sum,item)=>sum+item.checks.filter(check=>check.passed).length,0);
  const suiteTotal=result.suite.length*6;
  return <div className="space-y-4 border-t border-slate-200 p-5" aria-label="Student Python execution results">
    <h4 className="text-xl font-semibold">Results returned by your Python</h4>
    {!current ? <div className="space-y-3 rounded-lg bg-amber-50 p-4 text-amber-950" role="status">
      <p className="font-semibold">Results are out of date.</p>
      <p>You changed the code or assignments after the last run. Run your Python again to calculate the values for this design.</p>
      <button type="button" disabled={busy} onClick={onRerun} className="rounded-lg bg-blue-900 px-4 py-2 font-semibold text-white disabled:opacity-50">Run code on this edited design</button>
    </div> : <>
      <p className="leading-7">This run used {result.selected_edge_count} selected assignments. These values come from your <code>verify_design()</code> function.</p>
      {result.error&&<p className="whitespace-pre-wrap rounded-lg bg-red-50 p-3 text-red-800" role="alert">Python could not finish: {result.error}</p>}
      {result.student_result&&<div className="overflow-x-auto"><table className="w-full text-left">
        <caption className="mb-2 text-left font-semibold">Your code’s values for the selected design</caption>
        <thead><tr className="border-b"><th className="py-2 pr-4">Measure</th><th className="pr-4">Your Python returned</th><th>Required for a valid design</th></tr></thead>
        <tbody>{measures.map(({key,label,required})=><tr key={key} className="border-b">
          <th className="py-3 pr-4 font-medium">{label}</th>
          <td className={'pr-4 font-semibold '+(checkerCorrect?(result.student_result![key]===required?'text-emerald-800':'text-red-800'):'text-slate-800')}>{result.student_result![key]}</td>
          <td>{required}</td>
        </tr>)}</tbody>
      </table></div>}
      {checkerCorrect&&result.design_result ? <div role="status" className={'rounded-lg p-4 '+(result.design_result.passed?'bg-emerald-50 text-emerald-950':'bg-amber-50 text-amber-950')}>
        <p className="font-semibold">Your checker is working. {result.design_result.passed?'The selected design meets the contract.':'The selected design has violations.'}</p>
        {result.design_result.violations.length>0&&<ul className="mt-2 list-disc space-y-1 pl-5">{result.design_result.violations.map(message=><li key={message}>{message}</li>)}</ul>}
      </div> : <p className="rounded-lg bg-red-50 p-4 text-red-800">Your checker needs correction. A design verdict is available after all six calculations match the reference.</p>}
      <p className="leading-7 text-slate-700">The implementation checks below test whether your code calculated the right answer. They can all pass when your code correctly finds a design fault. Removing an optional assignment can leave these four counts unchanged; the assignment count and matrices still change.</p>
      <details><summary className="cursor-pointer font-semibold">Check my implementation ({matched}/6 calculations match)</summary>
        <div className="mt-3 space-y-2">{result.checks.map(check=><p key={check.name}>{check.passed?'MATCH':'MISMATCH'} · {check.name}</p>)}
          {result.expected_result&&<p className="break-words text-sm leading-6">Reference counts for comparison: {JSON.stringify(result.expected_result)}</p>}
        </div>
      </details>
      {result.student_graph&&<details><summary className="cursor-pointer font-semibold">Inspect matrices calculated by my Python</summary>
        <p className="my-3 text-sm leading-6">Node order: incident, archive, work, scheduler, notify, delivery, validate, store, assign, progress, send, receipt.</p>
        <p className="font-semibold">Your adjacency matrix</p><pre className="my-2 overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm leading-6 text-slate-100">{matrixText(result.student_graph.adjacency)}</pre>
        <p className="font-semibold">Your Laplacian matrix</p><pre className="my-2 overflow-x-auto rounded-lg bg-slate-950 p-4 text-sm leading-6 text-slate-100">{matrixText(result.student_graph.laplacian)}</pre>
        <p className="break-words text-sm leading-6">Eigenvalues: {result.student_graph.eigenvalues.map(value=>value.toPrecision(5)).join(', ')}</p>
      </details>}
      <details><summary className="cursor-pointer font-semibold">Test my checker on six designs ({suiteMatched}/{suiteTotal} calculations match)</summary>
        <p className="mt-3 leading-7">These fixed test cases check your implementation. Editing the selected design does not change the six test inputs.</p>
        {result.suite.map(item=><p key={item.design} className="my-2">{item.design} · {item.checks.filter(check=>check.passed).length}/6 calculations match {item.error&&' · '+item.error}</p>)}
      </details>
    </>}
  </div>;
}
