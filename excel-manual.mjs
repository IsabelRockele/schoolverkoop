import {PRODUCTS,money,quantity} from './excel-import.mjs';
const nameKey=s=>String(s||'').trim().toLocaleLowerCase('nl').split(/\s+/).sort().join(' ');
export function manualOrder(input){
  const text=(value,label)=>{const s=String(value||'').trim().replace(/\s+/g,' ');if(!s || s.length>160)throw Error(`Vul ${label} in (maximaal 160 tekens).`);return s;};
  const id=String(input.id||'');if(!/^[a-zA-Z0-9_-]{8,100}$/.test(id))throw Error('Ongeldige bestelcode.');
  const items=PRODUCTS.map(p=>{const item=input.items?.find(i=>i.key===p.key);const count=quantity(item?.count??0);if(count>10000)throw Error('Aantal is te groot.');const price=count ? money(item?.price) : 0;return {key:p.key,count,price,revenue:count*price};});
  if(!items.some(i=>i.count))throw Error('Vul minstens één productaantal in.');
  const gift=money(input.gift??0),total=items.reduce((s,i)=>s+i.revenue,gift);
  if(!Number.isSafeInteger(total))throw Error('Totaal is te groot.');
  const group=text(input.group,'de klas');
  return {id,row:`Handmatig ${id}`,source:'manual',student:text(input.student,'de leerlingnaam'),buyer:text(input.buyer,'de kopernaam'),group:/^(akb|atheneum klein[- ]brabant)$/i.test(group)?'AKB':group,items,gift,total,mollie:input.mollie===true,active:true,createdAt:new Date().toISOString()};
}
export function orderSignature(order){return JSON.stringify([nameKey(order.student),String(order.group).trim().toLowerCase(),nameKey(order.buyer),PRODUCTS.map(p=>order.items.filter(i=>i.key===p.key).reduce((s,i)=>s+i.count,0)),order.total]);}
export function combineOrders(excel,manual){return [...excel,...manual.filter(o=>o.active!==false)];}
export function mollieOrderCount(orders){return orders.filter(o=>o.source!=='manual'||o.mollie===true).length;}
export function suggestedPrices(orders){return Object.fromEntries(PRODUCTS.map(p=>{const prices=[...new Set(orders.flatMap(o=>o.items.filter(i=>i.key===p.key).map(i=>i.price)))];return [p.key,prices.length===1?prices[0]:null];}));}
