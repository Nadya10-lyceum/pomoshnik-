(() => {
"use strict";

const KEYS = {
  medicines: "zabota_medicines_v1",
  contacts: "zabota_contacts_v1",
  pressure: "zabota_pressure_v1",
  largeText: "zabota_large_text_v1",
  events: "zabota_health_events_v1"
};
const TABLES = {
  medicines: "medicines",
  contacts: "contacts",
  pressure: "pressure_entries",
  events: "events"
};
const state = { user: null, cloud: false, medicines: [], contacts: [], pressure: [], events: [], busy: false };
const db = window.supabaseClient;

function loadLocal(name) {
  try {
    const value = JSON.parse(localStorage.getItem(KEYS[name]));
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
function saveLocal(name) {
  try { localStorage.setItem(KEYS[name], JSON.stringify(state[name])); return true; }
  catch { alert("Не удалось сохранить данные на этом устройстве."); return false; }
}
function makeId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  })[c]);
}
function emptyItem(message) { return `<li class="empty-state">${esc(message)}</li>`; }
function tell(message) { window.alert(message); }
function setStatus(message) {
  const node = document.getElementById("dataSyncStatus");
  if (node) node.textContent = message;
}
function renderAll() {
  renderMedicines(); renderContacts(); renderPressure(); renderEvents();
  setStatus(state.cloud ? "Личные записи синхронизируются с вашим аккаунтом." : "Записи пока хранятся только в этом браузере.");
}
function loadLocalState() {
  for (const name of Object.keys(TABLES)) state[name] = loadLocal(name);
}
function formatDate(value, options) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value || "") : date.toLocaleString("ru-RU", options);
}
async function cloudLoad() {
  if (!state.user || !db) return;
  setStatus("Загружаем ваши записи…");
  const queries = await Promise.all([
    db.from("medicines").select("*").order("time"),
    db.from("contacts").select("*").order("created_at"),
    db.from("pressure_entries").select("*").order("measured_at", {ascending:false}),
    db.from("events").select("*").order("event_at")
  ]);
  const failed = queries.find(q => q.error);
  if (failed) {
    console.error("Ошибка загрузки данных:", failed.error);
    setStatus("Не удалось загрузить данные. Проверьте подключение и политики доступа.");
    return;
  }
  state.medicines = queries[0].data.map(x => ({id:x.id,name:x.name,dose:x.dose||"",time:x.time}));
  state.contacts = queries[1].data.map(x => ({id:x.id,name:x.name,phone:x.phone}));
  state.pressure = queries[2].data.map(x => ({
    id:x.id,date:new Date(x.measured_at).toISOString().slice(0,16),
    systolic:x.systolic,diastolic:x.diastolic,pulse:x.pulse ?? "",note:x.note||""
  }));
  state.events = queries[3].data.map(x => ({
    id:x.id,title:x.title,date:new Date(x.event_at).toISOString().slice(0,16),
    place:x.place||"",note:x.note||""
  }));
  renderAll();
}
async function saveRecord(name, item) {
  if (state.cloud) {
    const user = state.user;
    let row;
    if (name === "medicines") row = {owner_id:user.id,name:item.name,dose:item.dose,time:item.time};
    if (name === "contacts") row = {owner_id:user.id,name:item.name,phone:item.phone};
    if (name === "pressure") row = {
      owner_id:user.id,measured_at:new Date(item.date).toISOString(),
      systolic:item.systolic,diastolic:item.diastolic,
      pulse:item.pulse === "" ? null : item.pulse,note:item.note||""
    };
    if (name === "events") row = {
      owner_id:user.id,title:item.title,event_at:new Date(item.date).toISOString(),
      place:item.place||"",note:item.note||""
    };
    const {error} = await db.from(TABLES[name]).insert(row);
    if (error) { console.error(error); tell("Не удалось сохранить запись в аккаунте. Проверьте интернет и настройки доступа."); return false; }
    await cloudLoad();
    return true;
  }
  state[name].push(item);
  if (!saveLocal(name)) return false;
  renderAll();
  return true;
}
async function deleteRecord(name, id) {
  if (state.cloud) {
    const {error} = await db.from(TABLES[name]).delete().eq("id",id);
    if (error) { console.error(error); tell("Не удалось удалить запись из аккаунта."); return; }
    await cloudLoad();
  } else {
    state[name] = state[name].filter(x => x.id !== id);
    saveLocal(name); renderAll();
  }
}
function renderMedicines() {
  const list=document.getElementById("medList"); if(!list)return;
  list.innerHTML="";
  const items=[...state.medicines].sort((a,b)=>(a.time||"").localeCompare(b.time||""));
  if(!items.length){list.innerHTML=emptyItem("Пока нет записей. Добавьте назначенные лекарства.");return;}
  items.forEach(m=>{
    const li=document.createElement("li");
    li.innerHTML=`<div class="item-info"><strong>${esc(m.name)}</strong><small>Время: ${esc(m.time)}${m.dose?" · "+esc(m.dose):""}</small></div><div class="item-actions"><button class="small-button delete-button" type="button" data-delete-med="${esc(m.id)}">Удалить</button></div>`;
    list.appendChild(li);
  });
}
function renderContacts() {
  const list=document.getElementById("contactList"); if(!list)return;
  list.innerHTML="";
  if(!state.contacts.length){list.innerHTML=emptyItem("Пока нет контактов. Добавьте близкого человека или врача.");return;}
  state.contacts.forEach(c=>{
    const li=document.createElement("li"), phone=String(c.phone||"").replace(/[^\d+*#]/g,"");
    li.innerHTML=`<div class="item-info"><strong>${esc(c.name)}</strong><small>${esc(c.phone)}</small></div><div class="item-actions"><a class="small-button" href="tel:${esc(phone)}">Позвонить</a><button class="small-button delete-button" type="button" data-delete-contact="${esc(c.id)}">Удалить</button></div>`;
    list.appendChild(li);
  });
}
function renderPressure() {
  const list=document.getElementById("pressureList"); if(!list)return;
  list.innerHTML="";
  const items=[...state.pressure].sort((a,b)=>(b.date||"").localeCompare(a.date||"")).slice(0,12);
  if(!items.length){list.innerHTML=emptyItem("Записей пока нет. Вы можете добавить первое измерение.");return;}
  items.forEach(x=>{
    const li=document.createElement("li");
    li.innerHTML=`<div class="item-info"><strong>${esc(x.systolic)} / ${esc(x.diastolic)} мм рт. ст.</strong><small>${esc(formatDate(x.date))}${x.pulse!==""&&x.pulse!=null?" · Пульс: "+esc(x.pulse):""}${x.note?" · "+esc(x.note):""}</small></div><div class="item-actions"><button class="small-button delete-button" type="button" data-delete-pressure="${esc(x.id)}">Удалить</button></div>`;
    list.appendChild(li);
  });
}
function renderEvents() {
  const list=document.getElementById("eventList"); if(!list)return;
  list.innerHTML="";
  const items=[...state.events].sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  if(!items.length){list.innerHTML=emptyItem("Пока нет запланированных событий. Добавьте важную дату.");return;}
  items.forEach(x=>{
    const li=document.createElement("li");
    li.innerHTML=`<div class="item-info"><strong>${esc(x.title)}</strong><small>🗓️ ${esc(formatDate(x.date,{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"}))}</small>${x.place?`<small>📍 ${esc(x.place)}</small>`:""}${x.note?`<small>👜 ${esc(x.note)}</small>`:""}</div><div class="item-actions"><button class="small-button delete-button" type="button" data-delete-event="${esc(x.id)}">Удалить</button></div>`;
    list.appendChild(li);
  });
}
function setDefaultDate() {
  const field=document.getElementById("pressureDate"); if(!field)return;
  const now=new Date(); now.setMinutes(now.getMinutes()-now.getTimezoneOffset());
  field.value=now.toISOString().slice(0,16);
}
function addForm(name, event) {
  event.preventDefault();
  let item={id:makeId()};
  if(name==="medicines"){
    item.name=document.getElementById("medName").value.trim();
    item.time=document.getElementById("medTime").value;
    item.dose=document.getElementById("medDose").value.trim();
    if(!item.name||!item.time)return;
  }
  if(name==="contacts"){
    item.name=document.getElementById("contactName").value.trim();
    item.phone=document.getElementById("contactPhone").value.trim();
    if(!item.name||!item.phone)return;
  }
  if(name==="pressure"){
    item.date=document.getElementById("pressureDate").value;
    item.systolic=Number(document.getElementById("systolic").value);
    item.diastolic=Number(document.getElementById("diastolic").value);
    const pulse=document.getElementById("pulse").value;
    item.pulse=pulse?Number(pulse):"";
    item.note=document.getElementById("pressureNote").value.trim();
    if(!item.date||!Number.isFinite(item.systolic)||!Number.isFinite(item.diastolic))return;
    if(item.systolic<50||item.systolic>300||item.diastolic<30||item.diastolic>200||(item.pulse!==""&&(!Number.isFinite(item.pulse)||item.pulse<20||item.pulse>250))){
      tell("Проверьте введённые числа. При резком ухудшении самочувствия звоните 112 или 103.");return;
    }
  }
  if(name==="events"){
    item.title=document.getElementById("eventTitle").value.trim();
    item.date=document.getElementById("eventDate").value;
    item.place=document.getElementById("eventPlace").value.trim();
    item.note=document.getElementById("eventNote").value.trim();
    if(!item.title||!item.date||Number.isNaN(new Date(item.date).getTime())){tell("Проверьте название, дату и время события.");return;}
  }
  saveRecord(name,item).then(ok=>{
    if(ok){event.target.reset();if(name==="pressure")setDefaultDate();}
  });
}
function callRelative(){
  if(!state.contacts.length){tell("Сначала добавьте близкого человека в разделе «Мои контакты».");document.getElementById("contacts")?.scrollIntoView({behavior:"smooth"});return;}
  const first=state.contacts[0],phone=String(first.phone||"").replace(/[^\d+*#]/g,"");
  if(confirm("Позвонить: "+first.name+"?"))location.href="tel:"+phone;
}
async function enableNotifications(){
  const status=document.getElementById("notifStatus");
  if(!("Notification" in window)){status.textContent="Этот браузер не поддерживает уведомления. Используйте будильник телефона.";return;}
  try{const p=await Notification.requestPermission();status.textContent=p==="granted"?"Уведомления разрешены. Напоминания проверяются, пока эта страница открыта.":"Уведомления не разрешены. Можно использовать будильник телефона.";}
  catch{status.textContent="Не удалось включить уведомления. Попробуйте будильник телефона.";}
}
function checkMedicineTimes(){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  const now=new Date(),time=String(now.getHours()).padStart(2,"0")+":"+String(now.getMinutes()).padStart(2,"0"),day=now.toLocaleDateString("ru-RU");
  state.medicines.filter(m=>m.time===time).forEach(m=>{
    const key="zabota_notified_"+m.id+"_"+day+"_"+time;
    if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,"1");new Notification("Напоминание из сайта «Забота рядом»",{body:"Проверьте расписание лекарств: "+m.name+(m.dose?" · "+m.dose:"")});}
  });
}
function toggleLargeText(){
  const enabled=document.body.classList.toggle("large-text");
  localStorage.setItem(KEYS.largeText,enabled?"1":"0");
  const b=document.getElementById("fontToggle");b.setAttribute("aria-pressed",String(enabled));b.textContent=enabled?"А− Обычный текст":"А+ Увеличить текст";
}
async function shareSite(){
  const status=document.getElementById("shareStatus");
  try{await navigator.clipboard.writeText(location.href);status.textContent="Ссылка скопирована. Теперь её можно отправить близким.";}
  catch{status.textContent="Скопируйте адрес сайта из адресной строки браузера.";}
}

function addMigrationControl(){
  const signedIn=document.getElementById("accIn");
  if(!signedIn||document.getElementById("migrateLocalData"))return;
  const box=document.createElement("div");
  box.style.marginTop="14px";
  box.innerHTML=`<p id="migrationInfo">Старые записи с этого устройства можно отдельно перенести в аккаунт.</p><div class="account-actions"><button type="button" class="secondary" id="migrateLocalData">Перенести записи с этого устройства</button></div>`;
  signedIn.appendChild(box);
  document.getElementById("migrateLocalData").addEventListener("click",migrateLocalData);
}
function uuidFor(userId,table,oldId,map){
  const key=table+":"+oldId;
  if(!map[key])map[key]=crypto.randomUUID();
  return map[key];
}
async function migrateLocalData(){
  if(!state.user||!state.cloud)return;
  const names=Object.keys(TABLES),local={};
  names.forEach(n=>local[n]=loadLocal(n));
  const total=names.reduce((s,n)=>s+local[n].length,0);
  if(!total){tell("На этом устройстве нет старых записей для переноса.");return;}
  const mapKey="zabota_migration_ids_"+state.user.id;
  let map={};try{map=JSON.parse(localStorage.getItem(mapKey)||"{}");}catch{}
  const summary=names.map(n=>`${n}: ${local[n].length}`).join("\n");
  if(!confirm(`Будут перенесены ${total} записей:\n${summary}\n\nСуществующие записи на устройстве останутся на месте. Продолжить?`))return;
  const button=document.getElementById("migrateLocalData");button.disabled=true;button.textContent="Переносим…";
  try{
    for(const n of names){
      for(const item of local[n]){
        const id=uuidFor(state.user.id,TABLES[n],item.id||JSON.stringify(item),map);
        localStorage.setItem(mapKey,JSON.stringify(map));
        let row={id,owner_id:state.user.id};
        if(n==="medicines")Object.assign(row,{name:item.name,dose:item.dose||"",time:item.time});
        if(n==="contacts")Object.assign(row,{name:item.name,phone:item.phone});
        if(n==="pressure")Object.assign(row,{measured_at:new Date(item.date).toISOString(),systolic:item.systolic,diastolic:item.diastolic,pulse:item.pulse===""?null:item.pulse,note:item.note||""});
        if(n==="events")Object.assign(row,{title:item.title,event_at:new Date(item.date).toISOString(),place:item.place||"",note:item.note||""});
        const {error}=await db.from(TABLES[n]).upsert(row,{onConflict:"id"});
        if(error)throw error;
      }
    }
    await cloudLoad();
    tell("Готово! Старые записи перенесены в аккаунт. Копии на этом устройстве сохранены.");
    button.textContent="Перенос завершён";
  }catch(error){
    console.error("Ошибка переноса:",error);
    tell("Не все записи удалось перенести. Ничего на устройстве не удалено. Можно повторить перенос после исправления ошибки.");
    button.disabled=false;button.textContent="Повторить перенос записей";
  }
}
async function handleSession(session){
  const nextUser=session?.user||null;
  if(state.user?.id===nextUser?.id)return;
  state.user=nextUser;state.cloud=!!nextUser;
  if(state.cloud){
    await cloudLoad();
    addMigrationControl();
  }else{
    loadLocalState();renderAll();
    const node=document.getElementById("migrateLocalData");node?.closest("div")?.remove();
  }
}

document.addEventListener("DOMContentLoaded",async()=>{
  loadLocalState();
  renderAll();
  setDefaultDate();
  const hour=new Date().getHours();
  const greeting=document.getElementById("todayGreeting");
  if(greeting)greeting.textContent=hour<11?"Желаем вам доброго утра.":hour<17?"Пусть день проходит спокойно.":"Желаем вам тёплого и спокойного вечера.";
  document.getElementById("medForm")?.addEventListener("submit",e=>addForm("medicines",e));
  document.getElementById("contactForm")?.addEventListener("submit",e=>addForm("contacts",e));
  document.getElementById("pressureForm")?.addEventListener("submit",e=>addForm("pressure",e));
  document.getElementById("eventForm")?.addEventListener("submit",e=>addForm("events",e));
  document.getElementById("callRelative")?.addEventListener("click",callRelative);
  document.getElementById("enableNotifications")?.addEventListener("click",enableNotifications);
  document.getElementById("fontToggle")?.addEventListener("click",toggleLargeText);
  document.getElementById("shareSite")?.addEventListener("click",shareSite);
  document.addEventListener("click",e=>{
    const t=e.target;
    if(t.dataset.deleteMed&&confirm("Удалить эту запись о лекарстве?"))deleteRecord("medicines",t.dataset.deleteMed);
    if(t.dataset.deleteContact&&confirm("Удалить этот контакт?"))deleteRecord("contacts",t.dataset.deleteContact);
    if(t.dataset.deletePressure&&confirm("Удалить эту запись измерения?"))deleteRecord("pressure",t.dataset.deletePressure);
    if(t.dataset.deleteEvent&&confirm("Удалить это событие из календаря?"))deleteRecord("events",t.dataset.deleteEvent);
  });
  if(db){
    db.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>handleSession(session),0);});
    const {data,error}=await db.auth.getSession();
    if(error)console.error(error);
    await handleSession(data?.session||null);
  }
  setInterval(checkMedicineTimes,30000);checkMedicineTimes();
});
})();
