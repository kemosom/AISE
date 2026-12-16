import React,{useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {BookOpen,RotateCcw,X} from 'lucide-react';
import {answersCorrect,drawQuestion,type QuestionDeck} from '../lib/lab78-review';
import {questionsFor,type CodeInsertKind} from '../lib/bell-code-questions';

type Props={kind:CodeInsertKind;filename:string;source:string;solution:string;onInsert:(code:string)=>void;disabled:boolean;storageKey:string};
export function CodeQuestionInsert({kind,filename,source,solution,onInsert,disabled,storageKey}:Props){
  const id=useId();
  const [question,setQuestion]=useState<ReturnType<typeof questionsFor>[number]|null>(null);
  const [answer,setAnswer]=useState<string|undefined>();
  const [wrong,setWrong]=useState(false),[hint,setHint]=useState(false);
  const [notice,setNotice]=useState('');
  const [previous,setPrevious]=useState<string|null>(null);
  const trigger=useRef<HTMLButtonElement>(null),dialog=useRef<HTMLDivElement>(null);
  const deck=useRef<QuestionDeck|null>(null);
  const next=()=>{
    let saved=deck.current;
    try{const value=JSON.parse(localStorage.getItem(storageKey)||'null');if(value&&Array.isArray(value.remaining))saved=value;}catch{/* Continue with the current question deck. */}
    const pool=questionsFor(kind),draw=drawQuestion(pool,saved);
    deck.current=draw.deck;
    try{localStorage.setItem(storageKey,JSON.stringify(draw.deck));}catch{/* Questions also work without browser storage. */}
    const original=pool.find(q=>q.id===draw.question.id)!;
    setQuestion({...original,parts:draw.question.parts});setAnswer(undefined);setWrong(false);setHint(false);setNotice('');
  };
  useEffect(()=>{
    if(!question)return;
    dialog.current?.querySelector<HTMLElement>('h2')?.focus();
    const keys=(e:KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();setQuestion(null);return;}
      if(e.key!=='Tab')return;
      const controls=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')??[]);
      const first=controls[0],last=controls[controls.length-1];
      if(e.shiftKey&&(document.activeElement===first||document.activeElement?.tagName==='H2')){e.preventDefault();last?.focus();}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
    };
    document.addEventListener('keydown',keys);
    return()=>{document.removeEventListener('keydown',keys);trigger.current?.focus();};
  },[question]);
  const submit=(event:React.FormEvent)=>{
    event.preventDefault();if(!question||answer===undefined||disabled)return;
    if(!answersCorrect(question,{0:answer})){setWrong(true);setHint(true);return;}
    setPrevious(source);onInsert(solution);setQuestion(null);
    setNotice(question.explanation+' The full code is now in '+filename+'. Read it, then run the checks.');
  };
  return <>
    <div className="bell-insert-tools"><button ref={trigger} className="bell-btn bell-btn-outline" type="button" disabled={disabled} onClick={next} aria-label={'Insert code into '+filename}><BookOpen size={16}/>Insert code</button>
      {previous!==null&&<button className="bell-btn bell-btn-outline" type="button" disabled={disabled} onClick={()=>{onInsert(previous);setPrevious(null);setNotice('Your previous code has been restored. Run the checks again.');}} aria-label={'Undo insert into '+filename}><RotateCcw size={16}/>Undo insert</button>}
    </div>
    {notice&&<p className="bell-note" role="status">{notice}</p>}
    {question&&createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4">
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={id+'-title'} aria-describedby={id+'-description'} className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="border-b border-slate-200 px-6 py-5"><div className="flex items-start justify-between gap-4"><h2 id={id+'-title'} tabIndex={-1} className="text-xl font-semibold text-slate-950 outline-none">Answer one question to insert the code</h2><button type="button" aria-label="Close code question" className="rounded p-1 text-slate-600 hover:bg-slate-100" onClick={()=>setQuestion(null)}><X size={20}/></button></div><p id={id+'-description'} className="mt-3 text-sm leading-6 text-slate-600">A correct answer fills <strong>{filename}</strong> with the complete code. Undo insert restores your previous code.</p></header>
        <form className="flex min-h-0 flex-1 flex-col" onSubmit={submit}><div className="overflow-y-auto px-6 py-5"><p className="text-base leading-7 text-slate-900">{question.scenario}</p><fieldset className="mt-5 space-y-3"><legend className="sr-only">{question.parts[0].prompt}</legend>{question.parts[0].options.map(option=><label key={option.id} className={'flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm leading-6 '+(answer===option.id?'border-blue-800 bg-blue-50 text-blue-950':'border-slate-200 text-slate-800 hover:bg-slate-50')}><input type="radio" name={id+'-answer'} value={option.id} checked={answer===option.id} onChange={()=>{setAnswer(option.id);setWrong(false);}} className="mt-1.5 h-4 w-4 shrink-0 accent-blue-900"/><span>{option.text}</span></label>)}</fieldset>
          {hint&&<p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm leading-6 text-slate-700"><b>Hint:</b> {question.hint}</p>}
          {wrong&&<p role="alert" className="mt-4 rounded-lg bg-amber-50 p-3 text-sm leading-6 text-amber-950">That answer does not follow the rule. Read the hint and try again. Your code has not changed.</p>}
        </div><footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4"><div className="flex flex-wrap gap-4"><button type="button" className="text-sm text-slate-600 underline underline-offset-4" onClick={()=>setHint(v=>!v)}>{hint?'Hide hint':'Show hint'}</button><button type="button" className="text-sm text-slate-600 underline underline-offset-4" onClick={next}>Another question</button></div><button type="submit" disabled={answer===undefined||disabled} className="rounded-lg bg-blue-900 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40">Check answer and insert code</button></footer></form>
      </div>
    </div>,document.body)}
  </>;
}
