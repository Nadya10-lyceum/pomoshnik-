(() => {
"use strict";
const db = window.supabaseClient;
if (!db) { console.error("Supabase не подключён."); return; }
const css = document.createElement("style");
css.textContent = `.account-card{margin:28px auto;padding:26px;max-width:980px;border:1px solid #dce3d6;border-radius:22px;background:#fffdf8;box-shadow:0 12px 32px #31432d12}.account-card h2{margin:0 0 8px;color:#2f4734;font-family:Georgia,serif}.account-card p{color:#687365}.account-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px}.account-grid label{display:block;font-weight:700;color:#435343}.account-grid input{display:block;width:100%;margin-top:5px;min-height:48px;padding:10px 12px;border:1px solid #d5ddcf;border-radius:12px;background:#fffefa}.account-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:15px}.account-actions button{min-height:46px;padding:10px 17px;border:0;border-radius:12px;background:#405b43;color:white;font:inherit;font-weight:700;cursor:pointer}.account-actions .secondary{background:#edf2e8;color:#2f4734;border:1px solid #d2ddca}.account-status{min-height:1.5em;margin:12px 0 0;color:#405b43!important;font-weight:600}@media(max-width:600px){.account-grid{grid-template-columns:1fr}.account-card{margin:20px 12px;padding:20px}}`;
document.head.appendChild(css);
const main=document.querySelector("main"); if(!main)return;
const card=document.createElement("section"); card.className="account-card"; card.innerHTML=`
<h2>Личный кабинет</h2><p>Создайте аккаунт или войдите по электронной почте.</p>
<div id="accOut"><div class="account-grid">
<label>Электронная почта<input id="accEmail" type="email" autocomplete="email" placeholder="name@example.com"></label>
<label>Пароль<input id="accPass" type="password" autocomplete="current-password" minlength="8" placeholder="Не менее 8 символов"></label></div>
<div class="account-actions"><button id="accRegister" type="button">Зарегистрироваться</button><button class="secondary" id="accLogin" type="button">Войти</button><button class="secondary" id="accReset" type="button">Забыли пароль?</button></div></div>
<div id="accIn" hidden><p><strong>Вы вошли:</strong> <span id="accUser"></span></p><div class="account-actions"><button class="secondary" id="accLogout" type="button">Выйти</button></div></div>
<p class="account-status" id="accStatus" role="status" aria-live="polite"></p>
<p class="fine-print">Не используйте пароль от других сайтов. Пока личные записи хранятся в браузере — облачную синхронизацию подключим отдельно.</p>`;
main.prepend(card);
const $=id=>document.getElementById(id), say=t=>$("accStatus").textContent=t;
function show(session){const u=session?.user;$("accOut").hidden=!!u;$("accIn").hidden=!u;$("accUser").textContent=u?.email||"";}
async function act(type){
 const email=$("accEmail").value.trim(),password=$("accPass").value;
 if(!email)return say("Введите электронную почту.");
 if(type!=="reset"&&password.length<8)return say("Пароль должен содержать не менее 8 символов.");
 say("Подождите…");
 try{
  if(type==="register"){
   const {data,error}=await db.auth.signUp({email,password,options:{emailRedirectTo:location.origin+location.pathname}});
   if(error)throw error;
   if(data.session){show(data.session);say("Регистрация завершена. Вы вошли.");}
   else say("Письмо для подтверждения отправлено. Перейдите по ссылке из письма.");
  }else if(type==="login"){
   const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;show(data.session);say("Вход выполнен.");
  }else{
   const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});if(error)throw error;say("Если адрес зарегистрирован, письмо для сброса пароля отправлено.");
  }
 }catch(e){
  const m=String(e?.message||"");
  say(/already registered/i.test(m)?"Этот адрес уже зарегистрирован. Попробуйте войти.":/invalid login credentials/i.test(m)?"Неверная почта или пароль.":/email not confirmed/i.test(m)?"Сначала подтвердите почту по ссылке из письма.":"Не удалось выполнить действие. Проверьте настройки Supabase и подключение.");
  console.error(e);
 }
}
$("accRegister").onclick=()=>act("register");$("accLogin").onclick=()=>act("login");$("accReset").onclick=()=>act("reset");
$("accLogout").onclick=async()=>{const {error}=await db.auth.signOut();if(error)say("Не удалось выйти.");else{show(null);say("Вы вышли из аккаунта.");}};
db.auth.getSession().then(({data,error})=>{show(data?.session||null);if(error)say("Не удалось проверить вход. Обновите страницу.");});
db.auth.onAuthStateChange((_event,session)=>show(session));
})();
