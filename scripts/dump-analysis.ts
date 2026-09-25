import { ComponentParser } from '../src/component-parser';
const name = process.argv[2];
const a = new ComponentParser().parseComponent(`/home/claude/testgen-ai/examples/${name}.tsx`);
const j = a.jsx;
console.log('setters', j.setters, 'outside', j.outsideClickSetters, 'early', j.earlyReturnNull, 'defaults', j.propDefaults);
for (const e of j.elements) {
  const ev = Object.entries(e.events).map(([k, v]) => `${k}->[${v.setters.join(',')}|${v.callbacks.join(',')}${v.stopsPropagation ? '|stop' : ''}]`).join(' ');
  console.log(`#${e.id} <${e.tag}> p=${e.parent} tid=${e.testId?.raw ?? '-'} ${ev} cond=${JSON.stringify(e.conditions)} map=${e.map ? e.map.source + ':' + e.map.item : '-'} own=${JSON.stringify(e.ownInterpolations)} txt=${JSON.stringify(e.ownText)} cls=${JSON.stringify(e.classLiterals.map(c => c.cls + '<-' + c.cond))} clsx=${JSON.stringify(e.classFromExpr)}`);
}
