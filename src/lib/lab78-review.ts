export type ReviewPart={prompt:string;options:{id:string;text:string}[];answer:string};
export type ReviewQuestion={id:string;topic:string;scenario:string;code?:string;parts:ReviewPart[];hint:string};
export type QuestionDeck={remaining:string[];last:string|null};

export function shuffled<T>(items:readonly T[],random:()=>number=Math.random):T[]{
  const result=[...items];
  for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
  return result;
}

export function drawQuestion(questions:readonly ReviewQuestion[],deck:QuestionDeck|null,random:()=>number=Math.random){
  if(!questions.length)throw new Error('The review question bank is empty.');
  const valid=new Set(questions.map(q=>q.id));
  let remaining=Array.from(new Set(Array.isArray(deck?.remaining)?deck.remaining:[])).filter(id=>valid.has(id));
  if(!remaining.length){
    remaining=shuffled(questions.map(q=>q.id),random);
    if(remaining.length>1&&remaining[0]===deck?.last)[remaining[0],remaining[1]]=[remaining[1],remaining[0]];
  }
  const id=remaining.shift()!;
  const question=questions.find(q=>q.id===id)!;
  return {question:{...question,parts:question.parts.map(part=>({...part,options:shuffled(part.options,random)}))},deck:{remaining,last:id}};
}

export function answersCorrect(question:ReviewQuestion,answers:Record<number,string>):boolean{
  return question.parts.every((part,index)=>answers[index]===part.answer);
}
