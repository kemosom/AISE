import React,{useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {BookOpen,CheckCircle2,Lightbulb,RotateCcw,X} from 'lucide-react';
import rulesSolution from '../../labs/lab07-08-amazon/solutions/delivery_rules_solution.py?raw';
import testsSolution from '../../labs/lab07-08-amazon/solutions/delivery_tests_solution.py?raw';
import {answersCorrect,drawQuestion,type QuestionDeck,type ReviewQuestion} from '../lib/lab78-review';
import {reviewQuestions} from '../lib/lab78-review-questions';

type Props={kind:'rules'|'tests';source:string;onInsert:(source:string)=>void;disabled:boolean;storageKey:string};
const button='inline-flex items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-base font-semibold text-blue-950 hover:bg-blue-100 disabled:opacity-50';

export function Lab78SolutionChallenge({kind,source,onInsert,disabled,storageKey}:Props){
  const id=useId();
  const [question,setQuestion]=useState<ReviewQuestion|null>(null);
  const [answers,setAnswers]=useState<Record<number,string>>({});
  const [wrong,setWrong]=useState(false),[showHint,setShowHint]=useState(false);
  const [notice,setNotice]=useState(''),[previous,setPrevious]=useState<string|null>(null);
  const trigger=useRef<HTMLButtonElement|null>(null),dialog=useRef<HTMLDivElement|null>(null),questionBody=useRef<HTMLDivElement|null>(null);
  const memoryDeck=useRef<QuestionDeck|null>(null);
  const target=kind==='rules'?'dispatcher.py':'test_dispatcher.py';
  const solution=kind==='rules'?rulesSolution:testsSolution;
  const solutionName=kind==='rules'?'delivery_rules_solution.py':'delivery_tests_solution.py';
  const deckKey=storageKey+':review-question-deck:v1';
  const nextQuestion=()=>{
    let deck=memoryDeck.current;
    try{const saved=JSON.parse(localStorage.getItem(deckKey)||'null');if(saved&&Array.isArray(saved.remaining))deck=saved;}catch{/* Use the in-memory deck when browser storage is unavailable. */}
    const draw=drawQuestion(reviewQuestions,deck);
    memoryDeck.current=draw.deck;
    try{localStorage.setItem(deckKey,JSON.stringify(draw.deck));}catch{/* The question still works without persistence. */}
    setQuestion(draw.question);setAnswers({});setWrong(false);setShowHint(false);setNotice('');
  };
  useEffect(()=>{
    if(!question)return;
    questionBody.current?.scrollTo({top:0});
    dialog.current?.querySelector<HTMLElement>('h2')?.focus();
    const keydown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();setQuestion(null);return;}
      if(event.key!=='Tab')return;
      const controls=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')??[]);
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey&&(document.activeElement===first||document.activeElement?.tagName==='H2')){event.preventDefault();last?.focus();}
      else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    };
    document.addEventListener('keydown',keydown);
    return()=>{document.removeEventListener('keydown',keydown);trigger.current?.focus();};
  },[question]);
  const submit=(event:React.FormEvent)=>{
    event.preventDefault();if(!question||disabled)return;
    if(!answersCorrect(question,answers)){setWrong(true);setShowHint(true);return;}
    setPrevious(source);onInsert(solution);setQuestion(null);
    setNotice(`${solutionName} was inserted into ${target}. Read the code, then click ${kind==='rules'?'Check my changes':'Run my tests'}.`);
  };
  return <>
    <button ref={trigger} type="button" title="Answer a review question to insert the worked solution" className={button} disabled={disabled} onClick={nextQuestion}><BookOpen size={18} aria-hidden="true"/>Insert worked solution</button>
    {notice&&<div role="status" className="basis-full rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-950"><p className="flex items-start gap-2"><CheckCircle2 size={19} className="mt-0.5 shrink-0" aria-hidden="true"/>{notice}</p></div>}
    {previous!==null&&<button type="button" className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 underline underline-offset-4 disabled:opacity-50" disabled={disabled} onClick={()=>{onInsert(previous);setPrevious(null);setNotice('Your previous code was restored. Run the checks again.');}}><RotateCcw size={16} aria-hidden="true"/>Undo solution insertion</button>}
    {question&&createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-3 sm:p-6">
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={id+'-title'} aria-describedby={id+'-description'} className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <header className="border-b border-slate-200 bg-blue-50 px-5 py-5 sm:px-7">
          <div className="flex items-start justify-between gap-4"><div><p className="text-sm font-semibold text-blue-900">{question.topic} · Question {reviewQuestions.findIndex(q=>q.id===question.id)+1} of {reviewQuestions.length}</p><h2 id={id+'-title'} tabIndex={-1} className="mt-2 text-xl font-semibold text-slate-950 focus:outline-none">Solve the question to insert the code</h2></div><button type="button" aria-label="Close review question" className="rounded-lg p-2 text-slate-700 hover:bg-white" onClick={()=>setQuestion(null)}><X size={20} aria-hidden="true"/></button></div>
          <p id={id+'-description'} className="mt-3 text-sm leading-6 text-slate-700">Answer both parts correctly. The worked solution will replace <strong>{target}</strong>. You can undo the insertion. The code still needs to pass the lab checks.</p>
        </header>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div ref={questionBody} className="overflow-y-auto px-5 py-5 sm:px-7">
            <p className="whitespace-pre-line text-base leading-7 text-slate-800">{question.scenario}</p>
            {question.code&&<pre className="mt-4 overflow-auto rounded-xl bg-slate-950 p-4 text-sm leading-6 text-slate-100">{question.code}</pre>}
            <div className="mt-5 grid gap-5 md:grid-cols-2">{question.parts.map((part,index)=><fieldset key={index} className="min-w-0 rounded-xl border border-slate-200 p-4"><legend className="px-1 text-sm font-semibold text-blue-900">Part {index+1}</legend><p className="mb-3 font-medium leading-6 text-slate-900">{part.prompt}</p><div className="space-y-2">{part.options.map(option=><label key={option.id} className={'flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm leading-6 '+(answers[index]===option.id?'border-blue-700 bg-blue-50 text-blue-950':'border-slate-200 hover:bg-slate-50')}><input type="radio" name={id+'-part-'+index} value={option.id} checked={answers[index]===option.id} onChange={()=>{setAnswers(old=>({...old,[index]:option.id}));setWrong(false);}} className="mt-1.5 h-4 w-4 shrink-0 accent-blue-900"/><span>{option.text}</span></label>)}</div></fieldset>)}</div>
            {showHint&&<p className="mt-4 rounded-lg bg-slate-50 p-4 text-sm leading-6 text-slate-700"><strong>Hint:</strong> {question.hint}</p>}
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white px-5 py-4 sm:px-7">
            {wrong&&<p role="alert" className="basis-full rounded-lg bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">Both answers must follow the stated rules. Read the hint and check your reasoning. Your code has not changed.</p>}
            <div className="flex flex-wrap gap-4"><button type="button" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 underline underline-offset-4" onClick={()=>setShowHint(value=>!value)}><Lightbulb size={16} aria-hidden="true"/>{showHint?'Hide hint':'Show hint'}</button><button type="button" className="text-sm font-medium text-slate-600 underline underline-offset-4" onClick={nextQuestion}>Try another question</button></div>
            <button type="submit" disabled={disabled||question.parts.some((_,index)=>answers[index]===undefined)} className="rounded-lg bg-blue-900 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50">Check answers and insert code</button>
          </footer>
        </form>
      </div>
    </div>,document.body)}
  </>;
}
