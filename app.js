"use strict";
const M=Model,$=s=>document.querySelector(s), KEY="ens-my-day-local-v1";
const today=()=>M.day(new Date()), fmt=(date,options)=>new Intl.DateTimeFormat("ru",options).format(new Date(date+"T12:00:00"));
const safe=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cash=(n,c)=>new Intl.NumberFormat("ru",{style:"currency",currency:c}).format(n/100);
const uid=()=>globalThis.crypto?.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2);
let state=M.empty(), fatal=false, tab="day", date=today(), month=date.slice(0,7), period=month,currency="EUR",editor=null,timer,recipeText="",photoNonce=0;
try{const raw=localStorage.getItem(KEY); if(raw)state=M.validate(JSON.parse(raw));}catch{fatal=true}
function toast(v){clearTimeout(timer);$("#toast").textContent=v;timer=setTimeout(()=>$("#toast").textContent="",4500)}
function persist(next){if(fatal)throw Error("Хранилище недоступно или повреждено. Запись не изменена.");try{localStorage.setItem(KEY,JSON.stringify(next));state=next}catch{throw Error("Не удалось сохранить. Возможно, нет места. Сделай резервную копию и попробуй без фото.")}}
function update(k,r){persist({...state,[k]:[r,...state[k].filter(x=>x.id!==r.id)]})}
const labels={day:"Мой день",money:"Деньги",food:"Питание",backup:"Копия данных"};
const option=(v,label,sel)=>'<option value="'+safe(v)+'"'+(sel===v?' selected':'')+'>'+safe(label)+'</option>';
const btn=(a,label,cls="secondary",data="")=>'<button type="button" class="'+cls+'" data-act="'+a+'" '+data+'>'+label+'</button>';
const hero=(k,title,note,extra="")=>'<header class="hero'+(extra?' with-stones':'')+'"><p class="kicker">'+k+'</p><h1>'+title+'</h1><p>'+note+'</p>'+extra+'</header>';
function calendar(){
 const d=new Date(month+"-01T12:00:00"), y=d.getFullYear(), m=d.getMonth();
 const days=new Date(y,m+1,0).getDate(), start=(d.getDay()+6)%7, marked=new Set(state.tasks.map(x=>x.date));
 let html=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<small>'+x+'</small>').join('')+'<span></span>'.repeat(start);
 for(let i=1;i<=days;i++){const a=month+"-"+String(i).padStart(2,'0');html+='<button type="button" class="'+(a===today()?'today ':'')+(marked.has(a)?'has':'')+'" aria-pressed="'+(a===date)+'" aria-label="'+fmt(a,{day:"numeric",month:"long"})+(marked.has(a)?', есть дела':'')+'" data-act="date" data-date="'+a+'">'+i+'</button>'}
 return '<section class="card"><div class="head"><h2 style="text-transform:capitalize">'+fmt(month+"-01",{month:"long",year:"numeric"})+'</h2><div class="toolbar">'+btn('prev','‹','icon','aria-label="Предыдущий месяц"')+btn('next','›','icon','aria-label="Следующий месяц"')+'</div></div><div class="calendar">'+html+'</div><div class="toolbar note">'+btn('today','Сегодня')+btn('refresh','Обновить','secondary','title="Перечитать записи на этом устройстве"')+'</div></section>';
}
function dayView(pop){
 const list=state.tasks.filter(x=>x.date===date).sort((a,b)=>Number(a.done)-Number(b.done)||(a.time||"99").localeCompare(b.time||"99"));
 const done=list.filter(x=>x.done).length,n=Math.min(5,list.length||5),on=list.length?Math.ceil(done*n/list.length):0;
 const stones='<div class="stones"><div class="pebbles" aria-hidden="true">'+Array.from({length:n},(_,i)=>'<i class="pebble '+(i<on?'on':'')+(pop&&i===on-1?' pop':'')+'"></i>').join('')+'</div><small>'+done+' из '+list.length+'</small></div>';
 const rows=list.map(x=>'<div class="row"><button class="check" data-act="check" data-id="'+safe(x.id)+'" aria-label="'+safe("Отметить: "+x.title)+'" aria-pressed="'+x.done+'">'+(x.done?'✓':'')+'</button><button class="rowtext edit-row" data-act="edit-task" data-id="'+safe(x.id)+'"><strong>'+safe(x.title)+'</strong><small>'+safe([x.time,x.group].filter(Boolean).join(" · ")||"Без времени")+'</small></button></div>').join("");
 return hero("ЛИЧНЫЙ ПЛАНЕР","Мой день","Планы на день, в твоём ритме.",stones)+'<div class="grid">'+calendar()+'<section class="card"><div class="head"><h2>'+fmt(date,{weekday:"short",day:"numeric",month:"long"})+'</h2>'+btn('task','+ Дело','primary')+'</div>'+(rows||'<p class="empty">На эту дату пока нет дел.</p>')+'</section></div>';
}
function moneyView(){
 const s=M.summary(state.money,period,currency), stat=(k,v)=>'<div class="stat"><small>'+k+'</small><strong>'+cash(v,currency)+'</strong></div>';
 const rows=s.rows.map(x=>'<div class="row"><button class="rowtext edit-row" data-act="edit-money" data-id="'+safe(x.id)+'"><strong>'+safe(x.note||x.cat)+'</strong><small>'+fmt(x.date,{day:"numeric",month:"short"})+' · '+safe(x.cat)+'</small></button><span class="moneyval '+(x.type==="in"?"pos":"neg")+'">'+(x.type==="in"?"+":"−")+cash(x.amount,x.currency)+'</span></div>').join("");
 const cats=s.cats.map(([k,v])=>'<div><div class="barhead"><span>'+safe(k)+'</span><strong>'+cash(v,currency)+' · '+Math.round(v/s.expense*100)+'%</strong></div><div class="track" aria-hidden="true"><div class="bar" style="--ratio:'+v/s.expense+'"></div></div></div>').join("");
 return hero("ЛИЧНЫЕ ФИНАНСЫ","Деньги","Доходы, расходы и разница за месяц.")+'<section class="card stack"><div class="period"><label>Месяц<input type="month" id="period" value="'+safe(period)+'"></label><label>Валюта<select id="currency">'+M.currencies.map(c=>option(c,c,currency)).join("")+'</select></label>'+btn('income','+ Доход','secondary')+btn('expense','+ Расход','primary')+'</div><div class="stats">'+stat("Доходы",s.income)+stat("Расходы",s.expense)+stat("Разница",s.balance)+'</div></section><div class="grid"><section class="card"><div class="head"><h2>Расходы по категориям</h2></div><div class="bars">'+(cats||'<p class="empty">Нет расходов за этот месяц в выбранной валюте.</p>')+'</div></section><section class="card"><div class="head"><h2>Операции</h2></div>'+(rows||'<p class="empty">Нет операций за выбранный период.</p>')+'</section></div>';
}
function foodView(){
 const fdate=foodDate, list=state.food.filter(x=>x.date===fdate);
 const known=list.filter(x=>x.density!==null), total=known.reduce((n,x)=>n+M.calories(x.grams,x.density),0);
 const rows=list.map(x=>'<div class="row">'+(x.photo?'<img class="thumb" src="'+safe(x.photo)+'" alt="">':'')+'<button class="rowtext edit-row" data-act="edit-food" data-id="'+safe(x.id)+'"><strong>'+safe(x.title)+'</strong><small>'+x.grams+' г'+(x.density===null?' · калории не указаны':' · ≈ '+M.calories(x.grams,x.density)+' ккал')+'</small></button></div>').join("");
 return hero("ДНЕВНИК И ИДЕИ","Питание","Запиши блюдо или найди простую идею из того, что есть дома.")+'<div class="grid"><section class="card stack"><div class="head"><h2>Что ела</h2>'+btn('food','+ Блюдо','primary')+'</div><label>Дата<input type="date" id="food-date" value="'+safe(fdate)+'"></label><div>'+(rows||'<p class="empty">Пока нет записей.</p>')+'</div><p class="muted">'+(known.length?'≈ '+total+' ккал по записям с указанной калорийностью.':'Калории считаются только по записям с указанной калорийностью.')+(list.length!==known.length?' Записей без подсчёта: '+(list.length-known.length)+'.':'')+'</p></section><section class="card stack"><h2>Что приготовить</h2><form id="ideas-form" class="stack"><label>Что есть дома?<input id="ingredients" maxlength="160" placeholder="Например: яйца, помидоры"></label><div class="toolbar"><button class="primary" type="submit">Подобрать идею</button>'+btn('voice','🎙 Продиктовать','secondary','data-target="ingredients"')+'</div></form><div id="recipe" role="status">'+recipeText+'</div><p class="muted">Идеи из встроенного списка. Фото не распознаётся, а расчёт строится на весе и ккал на 100 г, которые ты вводишь сама.</p></section></div>';
}
let foodDate=today();
function render(animate=false,pop=false){
 const main=$("#main");main.className="stack"+(animate?" panel-in":"");
 const warn=fatal?'<p role="alert" class="empty">Не удалось открыть хранилище браузера. Приложение не перезаписывает данные.</p>':'';
 main.innerHTML=warn+(tab==="day"?dayView(pop):tab==="money"?moneyView():tab==="food"?foodView():hero("ЛОКАЛЬНОЕ ХРАНЕНИЕ","Копия данных","Сохрани файл, чтобы перенести записи в другой браузер.")+'<section class="card"><h2>Резервная копия</h2><div class="backup-actions">'+btn('export','Скачать копию','primary')+btn('import','Добавить записи из копии')+'<input type="file" accept=".json,application/json" id="in-file" class="sr" tabindex="-1" aria-label="Файл копии"></div><p class="muted">Импорт добавляет только отсутствующие записи. Файл может содержать личные данные и фотографии, поэтому храни его приватно.</p></section>');
 document.querySelectorAll("[data-tab]").forEach(b=>b.getAttribute("data-tab")===tab?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
}
const inp=(name,label,attrs="",v="")=>'<label>'+label+'<input name="'+name+'" '+attrs+' value="'+safe(v)+'"></label>';
const selects=(name,label,options)=>'<label>'+label+'<select name="'+name+'">'+options+'</select></label>';
function edit(k,x=null,type="out"){
 editor={k,original:x,photo:x?.photo||""};photoNonce++;
 const f=$("#fields");$("#error").textContent="";$("#remove").hidden=!x;
 $("#form-title").textContent=x?({tasks:"Изменить дело",money:"Изменить операцию",food:"Изменить блюдо"}[k]):({tasks:"Новое дело",money:"Новая операция",food:"Добавить блюдо"}[k]);
 const d=(d0)=>inp("date","Дата",'type="date" required',x?.date||d0);
 if(k==="tasks"){
 f.innerHTML=inp("title","Дело",'required maxlength="140" autocomplete="off"',x?.title)+d(date)+inp("time","Время (необязательно)",'type="time"',x?.time)+selects("group","Раздел",["Личное","Работа","Дом","Семья","Учёба"].map(v=>option(v,v,x?.group)).join(""));
 }else if(k==="money"){
 const td=period===today().slice(0,7)||!period?today():period+"-01";
 f.innerHTML=selects("type","Операция",option("out","Расход",x?.type||type)+option("in","Доход",x?.type||type))+inp("amount","Сумма",'required inputmode="decimal" maxlength="11" placeholder="Например, 12,50"',x?String(x.amount/100).replace(".",","):"")+selects("currency","Валюта",M.currencies.map(v=>option(v,v,x?.currency||currency)).join(""))+d(td)+inp("cat","Категория",'required maxlength="50" list="cats"',x?.cat)+
 '<datalist id="cats">'+["Продукты","Дом","Транспорт","Здоровье","Покупки","Работа","Зарплата","Другое"].map(v=>option(v,v)).join("")+'</datalist>'+inp("note","Заметка (необязательно)",'maxlength="140"',x?.note);
 }else{
 f.innerHTML=inp("title","Название блюда",'required maxlength="140"',x?.title)+btn("voice","🎙 Продиктовать название","secondary",'data-target="food-title"')+d(foodDate)+inp("grams","Порция, г",'required type="number" min="1" max="5000" step="1"',x?.grams)+inp("density","Ккал на 100 г (по этикетке или рецепту)",'type="number" min="0" max="1000" step="1"',x?.density)+
 '<label>Фото (необязательно)<input id="photo" type="file" accept="image/jpeg,image/png,image/webp,image/avif"></label><p class="muted" id="photo-info">'+(editor.photo?'Фото прикреплено.':'Фото хранится только здесь и не распознаётся.')+'</p>'+btn('photo-remove','Убрать фото','secondary','id="photo-remove"'+(editor.photo?'':' hidden'));
 f.querySelector('[name="title"]').id="food-title";
 }
 $("#dialog").showModal(); f.querySelector('input,select')?.focus();
}
function editId(k,b){const x=state[k].find(r=>r.id===b.dataset.id);if(x)edit(k,x)}
function close(){photoNonce++;$("#dialog").close();editor=null}
$("#close").onclick=close;$("#dialog").addEventListener("cancel",()=>{photoNonce++;editor=null});
$("#remove").onclick=()=>{
 if(!editor?.original||!confirm("Удалить эту запись?"))return;
 try{const {k,original}=editor;persist({...state,[k]:state[k].filter(x=>x.id!==original.id)});close();render();toast("Запись удалена")}
 catch(e){$("#error").textContent=e.message}
};
$("#edit").addEventListener("submit",e=>{
 e.preventDefault();if(!editor)return;if(editor.pending){$("#error").textContent="Подожди, пока подготовится фото.";return}
 const {k,original,photo}=editor,a=Object.fromEntries(new FormData(e.target)); const rec={id:original?.id||uid(),date:a.date};
 if(k==="tasks")Object.assign(rec,{title:a.title.trim(),group:a.group,time:a.time,done:original?.done||false});
 if(k==="money")Object.assign(rec,{type:a.type,amount:M.minor(a.amount),currency:a.currency,cat:a.cat.trim(),note:a.note.trim()});
 if(k==="food")Object.assign(rec,{title:a.title.trim(),grams:Number(a.grams),density:a.density===""?null:Number(a.density),photo});
 const checked=M.row(k,rec);if(!checked){$("#error").textContent=k==="money"?"Проверь сумму (например, 12,50), дату и категорию.":"Проверь название, дату и заполненные числа.";return}
 try{update(k,checked);if(k==="tasks"){date=rec.date;month=date.slice(0,7)}if(k==="money"){period=rec.date.slice(0,7);currency=rec.currency}if(k==="food")foodDate=rec.date;close();render();toast("Запись сохранена")}catch(err){$("#error").textContent=err.message}
});
async function makePhoto(file){
 if(!file||file.size>8*1024*1024||!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw Error("Выбери JPG, PNG, WebP или AVIF до 8 МБ.");
 const url=URL.createObjectURL(file);
 try{const im=new Image();im.src=url;await im.decode();const w=im.naturalWidth,h=im.naturalHeight;if(!w||!h||w*h>36000000)throw Error("Выбери фото меньшего размера.");
 const c=document.createElement("canvas"),scale=Math.min(1,600/Math.max(w,h));c.width=Math.max(1,Math.round(w*scale));c.height=Math.max(1,Math.round(h*scale));const ctx=c.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height); const p=c.toDataURL("image/jpeg",.65); if(p.length>250000)throw Error("Фото получилось слишком большим.");return p
 }finally{URL.revokeObjectURL(url)}
}
const ideas=[
 {keys:[/яйц|яиц/,/помидор|томат/],title:"Яйца с помидорами",text:"Прогрей нарезанные помидоры на сковороде, добавь яйца и доведи до готовности под крышкой."},
 {keys:[/овсян|хлопь/,/яблок/],title:"Овсянка с яблоком",text:"Приготовь овсянку по инструкции и добавь кусочки яблока. Корица по желанию."},
 {keys:[/творог/,/ягод|малин|черник/],title:"Творог с ягодами",text:"Добавь ягоды к творогу. Если хочется мягче, вмешай ложку натурального йогурта, если он есть."},
 {keys:[/рис/,/овощ|морков|перец/],title:"Рис с овощами",text:"Приготовь рис и смешай с овощами, тушёнными до мягкости."},
 {keys:[/нут|фасол/,/огур|помидор|томат/],title:"Салат из бобовых и овощей",text:"Смешай готовый нут или фасоль с нарезанными овощами. Заправь по вкусу."}
];
document.addEventListener("submit",e=>{if(e.target.id!=="ideas-form")return;e.preventDefault();const text=$("#ingredients").value.toLowerCase();const found=ideas.find(i=>i.keys.every(k=>k.test(text)));recipeText=found?'<div class="empty"><strong>'+found.title+'</strong><p>'+found.text+'</p></div>':'<p class="empty">Точного совпадения нет. Попробуй указать два продукта, например «яйца и помидоры» или «рис и овощи».</p>';$("#recipe").innerHTML=recipeText});
let activeVoice=null;
async function voice(id,b){
 const R=window.SpeechRecognition;if(!R||typeof R.available!=="function"){toast("Офлайн-распознавание недоступно. Введи текст.");return}
 if(activeVoice){activeVoice.abort();return}
 b.disabled=true;
 try{
  const availability=await R.available({langs:["ru-RU"],processLocally:true});
  if(availability!=="available")throw Error("Нет доступного русского офлайн-пакета. Введи текст.");
  const r=new R(),field=document.getElementById(id);
  if(!("processLocally" in r)||!field)throw Error("Офлайн-распознавание недоступно. Введи текст.");
  r.lang="ru-RU";r.processLocally=true;r.continuous=false;r.interimResults=false;r.maxAlternatives=1;
  r.onresult=e=>{field.value=e.results[0][0].transcript.slice(0,field.maxLength>0?field.maxLength:140);field.focus();toast("Текст готов. Проверь его перед сохранением.")};
  r.onerror=()=>toast("Не удалось распознать речь. Можно ввести текст.");
  r.onend=()=>{activeVoice=null;b.disabled=false};
  activeVoice=r;r.start();toast("Говори. Распознавание на устройстве.");
 }catch(e){b.disabled=false;activeVoice=null;toast(e.message||"Микрофон недоступен.")}
}
document.addEventListener("click",e=>{
 const nav=e.target.closest("[data-tab]");
 if(nav){tab=nav.dataset.tab;render(true);return}
 const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act;
 try{
  if(a==="voice")voice(b.dataset.target,b);
  if(a==="task")edit("tasks");
  if(a==="edit-task")editId("tasks",b);
  if(a==="income"||a==="expense")edit("money",null,a==="income"?"in":"out");
  if(a==="edit-money")editId("money",b);
  if(a==="food")edit("food");
  if(a==="edit-food")editId("food",b);
  if(a==="photo-remove"&&editor){photoNonce++;editor.photo="";editor.pending=false;$("#photo").value="";$("#photo-info").textContent="Фото убрано.";b.hidden=true}
  if(a==="date"){date=b.dataset.date;render();$('[data-date="'+date+'"]')?.focus()}
  if(a==="today"){date=today();month=date.slice(0,7);render();$('[data-act="today"]')?.focus()}
  if(a==="next"||a==="prev"){
   const d=new Date(month+"-01T12:00:00");d.setMonth(d.getMonth()+(a==="next"?1:-1));date=M.day(d);month=date.slice(0,7);render();$('[data-act="'+a+'"]')?.focus();
  }
  if(a==="check"){const r=state.tasks.find(x=>x.id===b.dataset.id);if(r){update("tasks",{...r,done:!r.done});render(false,!r.done);Array.from(document.querySelectorAll('[data-act="check"]')).find(el=>el.dataset.id===r.id)?.focus()}}
  if(a==="refresh"){
   if(fatal)throw Error("Хранилище недоступно.");
   const raw=localStorage.getItem(KEY);state=raw?M.validate(JSON.parse(raw)):M.empty();render();toast("Данные на устройстве обновлены")
  }
  if(a==="export"){
   if(fatal)throw Error("Хранилище недоступно.");
   const url=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"})), link=document.createElement("a");link.href=url;link.download="ENS-backup-"+today()+".json";link.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
  }
  if(a==="import")$("#in-file").click();
 }catch(err){toast(err.message)}
});
document.addEventListener("change",async e=>{
 const t=e.target;
 if(t.id==="period"){period=t.value;render();$("#period")?.focus()}
 if(t.id==="currency"){currency=t.value;render();$("#currency")?.focus()}
 if(t.id==="food-date"){if(M.validDate(t.value))foodDate=t.value;render();$("#food-date")?.focus()}
 if(t.id==="photo"&&editor&&t.files.length){
  const n=++photoNonce;editor.pending=true;$("#photo-info").textContent="Готовлю уменьшенную копию…";
  try{const p=await makePhoto(t.files[0]);if(n!==photoNonce||!editor)return;editor.photo=p;$("#photo-info").textContent="Фото прикреплено.";$("#photo-remove").hidden=false}
  catch(err){if(n===photoNonce&&editor)$("#photo-info").textContent=(err.message||"Не удалось открыть фото.")+(editor.photo?" Предыдущее фото осталось.":"")}
  finally{if(n===photoNonce&&editor)editor.pending=false}
 }
 if(t.id==="in-file"&&t.files.length){
  try{const f=t.files[0];if(f.size>8000000)throw Error("Файл слишком большой.");const next=M.merge(state,JSON.parse(await f.text()));persist(next);toast("Копия добавлена. Текущие записи сохранены.");render()}
  catch(err){toast(err.message||"Не удалось прочитать файл.")}finally{t.value=""}
 }
});
$(".brand").addEventListener("click",e=>{e.preventDefault();tab="day";render(true)});
render();
