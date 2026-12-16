import assert from 'node:assert/strict';
import {codeQuestions,questionsFor,type CodeInsertKind} from '../src/lib/bell-code-questions';
import {answersCorrect,drawQuestion,type QuestionDeck} from '../src/lib/lab78-review';
assert.equal(codeQuestions.length,20);
assert.equal(new Set(codeQuestions.map(q=>q.id)).size,20);
for(const q of codeQuestions){
  assert.equal(q.parts.length,1,'Each insertion must require one question');
  const p=q.parts[0];
  assert.equal(p.options.length,4);
  assert.equal(new Set(p.options.map(o=>o.text)).size,4);
  assert(p.options.some(o=>o.id===p.answer));
  assert(!answersCorrect(q,{}));
  assert(answersCorrect(q,{0:p.answer}));
  for(const option of p.options.filter(o=>o.id!==p.answer))assert(!answersCorrect(q,{0:option.id}));
  assert(q.hint.length>0&&q.explanation.length>0);
}
for(const kind of ['review','review-tests','exposure','guard','guard-tests'] as CodeInsertKind[]){
  const pool=questionsFor(kind),seen=new Set<string>();
  let deck:QuestionDeck|null=null;
  for(let i=0;i<pool.length;i++){
    const next=drawQuestion(pool,deck,()=>.37);deck=next.deck;
    assert(!seen.has(next.question.id));seen.add(next.question.id);
    assert.equal(next.question.parts.length,1);
  }
  const previous=deck!.last;
  const next=drawQuestion(pool,deck,()=>.37);
  assert.notEqual(next.question.id,previous,'Avoid repeating the last question when the deck restarts');
}
console.log('20 single-question challenges: valid choices, answer checks and non-repeating topic decks passed.');
