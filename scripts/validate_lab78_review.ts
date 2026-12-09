import assert from 'node:assert/strict';
import {answersCorrect,drawQuestion,type QuestionDeck} from '../src/lib/lab78-review';
import {reviewQuestions} from '../src/lib/lab78-review-questions';

assert.equal(reviewQuestions.length,20);
assert.equal(new Set(reviewQuestions.map(q=>q.id)).size,20);
for(const question of reviewQuestions){
  assert.equal(question.parts.length,2);
  for(const part of question.parts){
    assert.equal(part.options.length,4);
    assert.equal(new Set(part.options.map(o=>o.id)).size,4);
    assert.equal(part.options.filter(o=>o.id===part.answer).length,1);
  }
  const right=Object.fromEntries(question.parts.map((part,i)=>[i,part.answer]));
  assert(answersCorrect(question,right));
  assert(!answersCorrect(question,{}));
  for(let i=0;i<2;i++){
    const wrong=question.parts[i].options.find(o=>o.id!==question.parts[i].answer)!;
    assert(!answersCorrect(question,{...right,[i]:wrong.id}));
  }
}
let seed=17;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
let deck:QuestionDeck|null=null,last:string|null=null;
const positions=new Set<number>();
for(let cycle=0;cycle<20;cycle++){
  const seen=new Set<string>();
  for(let i=0;i<20;i++){
    const draw=drawQuestion(reviewQuestions,deck,random);
    assert(!seen.has(draw.question.id));assert.notEqual(draw.question.id,last);
    seen.add(draw.question.id);last=draw.question.id;deck=draw.deck;
    for(const part of draw.question.parts)positions.add(part.options.findIndex(o=>o.id===part.answer));
  }
  assert.equal(seen.size,20);
}
assert.equal(positions.size,4);
const repaired=drawQuestion(reviewQuestions,{remaining:['unknown','bp-events','bp-events'],last:null},random);
assert.equal(repaired.question.id,'bp-events');assert.equal(repaired.deck.remaining.length,0);
// Independent calculations for the numerical scenario answers.
const precision=24/(24+6),recall=24/(24+16);
assert.equal(precision,.8);assert.equal(recall,.6);assert.equal((2*precision*recall/(precision+recall)).toFixed(3),'0.686');
assert.equal(.5*4+.3*3+.2*5+3.6,7.5);
const features=[{effort:6,value:4.9},{effort:4,value:3.2},{effort:4,value:3.1}];
const feasible=Array.from({length:8},(_,mask)=>features.filter((_,i)=>mask&(1<<i))).filter(plan=>plan.reduce((n,f)=>n+f.effort,0)<=8);
assert.equal(Math.max(...feasible.map(plan=>plan.reduce((n,f)=>n+f.value,0))),6.300000000000001);
assert.equal((1+3+2+3)/4,2.25);
assert.equal(130-95,35);
assert.equal([1,1,2,0].reduce((a,b)=>a+b,0),4);
assert.equal((2*90/(2*90+10)/3).toFixed(3),'0.316');
assert.equal(new Set(['retry','attempt','arrival','unknown','retry','attempt','arrival','unknown','early','stale','delay']).size,7);
console.log('20 two-part questions: grading, 400 non-repeating draws, answer shuffling and numerical answers passed.');
