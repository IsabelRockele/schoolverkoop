import test from 'node:test';
import assert from 'node:assert/strict';
import {manualOrder,combineOrders,mollieOrderCount,orderSignature} from './excel-manual.mjs';
import {studentsFor} from './excel-distribution.mjs';
import {summarize} from './excel-import.mjs';
const input=()=>({id:'manual-test-001',buyer:'Testkoper',student:'Testleerling',group:'L4',items:[{key:'kerstrozen_wit',count:1,price:'4,00'},{key:'kerstrozen_rood',count:1,price:4},{key:'truffels_500_donker',count:1,price:12},{key:'truffels_500_melk',count:1,price:12}]});
test('manual quantities and prices feed class sheet and profit without Mollie fee',()=>{
  const order=manualOrder(input());assert.equal(order.total,3200);assert.equal(order.items.reduce((s,i)=>s+i.count,0),4);
  assert.equal(summarize([order]).revenue,3200);assert.equal(studentsFor([order],'L4')[0].total,4);assert.equal(mollieOrderCount([order]),0);
});
test('new Excel preserves manual additions; inactive additions do not count',()=>{
  const order=manualOrder(input()),excel={...order,source:undefined,row:2};
  assert.equal(combineOrders([], [order]).length,1);assert.equal(combineOrders([excel],[order]).length,2);
  assert.equal(combineOrders([excel],[{...order,active:false}]).length,1);
  assert.equal(mollieOrderCount([excel,order]),1);assert.equal(mollieOrderCount([{...order,mollie:true}]),1);
});
test('same order in Excel is recognizable with reversed pupil name',()=>{
  const order=manualOrder({...input(),student:'Anna Voorbeeld'});
  assert.equal(orderSignature(order),orderSignature({...order,student:'voorbeeld ANNA'}));
  assert.notEqual(orderSignature(order),orderSignature({...order,group:'L3'}));
});
test('empty, negative and fractional manual quantities are rejected',()=>{
  assert.throws(()=>manualOrder({...input(),items:[]}),/minstens/);
  for(const count of [-1,1.5])assert.throws(()=>manualOrder({...input(),items:[{key:'kerstrozen_wit',count,price:4}]}));
  assert.throws(()=>manualOrder({...input(),student:''}),/leerlingnaam/);
});
