(function(root){
"use strict";
const currencies=["EUR","BGN","RUB","USD"], kinds=["tasks","money","food"];
const empty=()=>({version:1,tasks:[],money:[],food:[]});
const pad=n=>String(n).padStart(2,"0");
const day=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");
function validDate(v){if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v))return false; const d=new Date(v+"T12:00:00");return !isNaN(d)&&day(d)===v}
function minor(v){v=String(v).trim().replace(",",".");if(!/^\d{1,8}(?:\.\d{1,2})?$/.test(v))return null;const [a,b=""]=v.split("."); const n=Number(a)*100+Number(b.padEnd(2,"0"));return n>0?n:null}
const txt=(v,n)=>typeof v==="string"&&v.length<=n;
function row(k,r){
 if(!r||!txt(r.id,100)||!r.id||!validDate(r.date))return null;
 const x={id:r.id,date:r.date};
 if(k==="tasks"&&txt(r.title,140)&&r.title.trim()&&typeof r.done==="boolean"&&txt(r.group,32)&&txt(r.time,5)&&(!r.time||/^([01]\d|2[0-3]):[0-5]\d$/.test(r.time)))return {...x,title:r.title,done:r.done,group:r.group,time:r.time};
 if(k==="money"&&["in","out"].includes(r.type)&&currencies.includes(r.currency)&&Number.isSafeInteger(r.amount)&&r.amount>0&&r.amount<=9999999999&&txt(r.cat,50)&&r.cat.trim()&&txt(r.note,140))return {...x,type:r.type,currency:r.currency,amount:r.amount,cat:r.cat,note:r.note};
 if(k==="food"&&txt(r.title,140)&&r.title.trim()&&Number.isInteger(r.grams)&&r.grams>=1&&r.grams<=5000&&(r.density===null||(Number.isInteger(r.density)&&r.density>=0&&r.density<=1000))&&txt(r.photo,250000)&&(!r.photo||/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(r.photo)))return {...x,title:r.title,grams:r.grams,density:r.density,photo:r.photo};
 return null;
}
function validate(x){if(!x||x.version!==1)throw Error("Это не копия этой версии планера."); const y=empty();
 for(const k of kinds){if(!Array.isArray(x[k])||x[k].length>10000)throw Error("Не удалось прочитать список "+k+"."); const ids=new Set(); for(const v of x[k]){const r=row(k,v);if(!r||ids.has(r.id))throw Error("В копии есть повреждённая или повторная запись."); ids.add(r.id);y[k].push(r)}}return y}
function merge(current,backup){const v=validate(backup),o=empty();for(const k of kinds){const id=new Set(current[k].map(a=>a.id));o[k]=[...current[k],...v[k].filter(a=>!id.has(a.id))]}return o}
function summary(money,month,currency){const m=money.filter(r=>(!month||r.date.startsWith(month+"-"))&&r.currency===currency);let income=0,expense=0;const by=new Map();for(const r of m){if(r.type==="in")income+=r.amount;else{expense+=r.amount;by.set(r.cat,(by.get(r.cat)||0)+r.amount)}}return {rows:m.slice().sort((a,b)=>b.date.localeCompare(a.date)),income,expense,balance:income-expense,cats:[...by].sort((a,b)=>b[1]-a[1])}}
const calories=(grams,density)=>density===null?null:Math.round(grams*density/100);
const api={currencies,kinds,empty,day,validDate,minor,row,validate,merge,summary,calories};
if(typeof module!=="undefined")module.exports=api;else root.Model=api;
})(globalThis);
