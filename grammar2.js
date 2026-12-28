/* ManabiFly grammar2: N5-N1 grammar hub + lessons + practice.
   N5 lessons stay in plus2-b (#grammar-1..24); N4-N1 data in grammar-n*-data.js.
   Routes: #grammar (hub) #grammar-N4 (list) #grammar-N4-3 (lesson)
           #gpractice (choose) #gpractice-N4 / #gpractice-mix / #gpractice-order
   Progress: S.grammar.done (N5), S.grammar2.done {N4:{i:score}}, .fav, .best */
(function(){
'use strict';if(window.__mfG2)return;window.__mfG2=1;
const E=s=>typeof esc==='function'?esc(s):String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const T=(bn,en,ja)=>typeof A==='function'?A(bn,en,ja):bn;
const pl=s=>typeof plain==='function'?plain(s):String(s).replace(/\[[^\]]*\]/g,'');
const ruby=s=>typeof rb==='function'?rb(s):E(pl(s));
const bnN=n=>(typeof LANG!=='undefined'&&LANG==='bn')?String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]):String(n);
const viewEl=()=>document.getElementById('view')||(typeof view!=='undefined'?view:null);
const banners=()=>{try{return topBanners()}catch(e){return ''}};
const sh=a=>a.slice().sort(()=>Math.random()-.5);
const LV=['N5','N4','N3','N2','N1'];
const DATA=()=>({N4:window.MF_GRAMMAR_N4||[],N3:window.MF_GRAMMAR_N3||[],N2:window.MF_GRAMMAR_N2||[],N1:window.MF_GRAMMAR_N1||[]});
const total=lv=>lv==='N5'?24:(DATA()[lv]||[]).length;
function st(){if(typeof S==='undefined'||!S)return{grammar:{done:{}},grammar2:{done:{},fav:{},best:{}}};
 S.grammar=S.grammar||{};S.grammar.done=S.grammar.done||{};
 S.grammar2=S.grammar2||{};S.grammar2.done=S.grammar2.done||{};S.grammar2.fav=S.grammar2.fav||{};S.grammar2.best=S.grammar2.best||{};
 return S}
const save=()=>{try{saveS()}catch(e){}};
const doneCount=lv=>lv==='N5'?Object.keys(st().grammar.done).filter(k=>+k<24).length
 :Object.keys(st().grammar2.done[lv]||{}).length;
const isFav=(lv,i)=>!!st().grammar2.fav[lv+'-'+i];
function style(){if(document.getElementById('g2-style'))return;const s=document.createElement('style');s.id='g2-style';
 s.textContent=`.g2 h1{color:#1C2E5E}html.dark .g2 h1{color:#F1F3FA}
 .g2-card{background:var(--sf,#fff);border:1px solid var(--line,#ECE2E4);border-radius:20px;padding:16px;margin-top:14px;box-shadow:var(--sh,0 8px 24px rgba(28,46,94,.10))}
 .g2-card h2{margin:0 0 6px;color:#1C2E5E;font-size:19px}html.dark .g2-card h2{color:#F1F3FA}
 .g2-row{display:flex;gap:12px;align-items:center;background:var(--sf,#fff);border:1px solid var(--line,#ECE2E4);border-radius:16px;padding:12px 14px;margin-top:10px;color:var(--ink,#1A1D2E)}
 .g2-row.done{border-color:#10B981;background:linear-gradient(0deg,rgba(16,185,129,.07),rgba(16,185,129,.07)),var(--sf,#fff)}
 .g2-row a{flex:1;min-width:0;text-decoration:none;color:inherit;display:flex;gap:12px;align-items:center}
 .g2-num{flex:none;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;font-weight:900;background:#EEF1FA;color:#1C2E5E}
 .g2-row.done .g2-num{background:#D5F7E6;color:#065F46}
 .g2-pat{font-size:21px;font-weight:900;color:#C2477A;line-height:1.9}
 .g2-ex{font-size:19px;line-height:2.1;font-weight:700}
 .g2-rd{font-size:14px;color:#3A5A9F;font-weight:700}html.dark .g2-rd{color:#9DB8E8}
 .g2-bar{height:10px;border-radius:99px;background:#EEF1FA;overflow:hidden;margin-top:8px}
 .g2-bar i{display:block;height:100%;background:linear-gradient(90deg,#1C2E5E,#C2477A)}
 .g2-lv{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
 .g2-lv a{flex:1;min-width:58px;text-align:center;text-decoration:none;font-weight:900;padding:12px 4px;border-radius:14px;border:2px solid var(--line,#ECE2E4);background:var(--sf,#fff);color:#1C2E5E}
 .g2-lv a.on{background:#1C2E5E;color:#fff;border-color:#1C2E5E}
 .g2-lv small{display:block;font-weight:700;font-size:11px;opacity:.8}
 .g2-fb{margin-top:12px;border-radius:14px;padding:12px 14px;font-weight:700;line-height:1.7}
 .g2-fb.ok{background:#D5F7E6;color:#064E3B}.g2-fb.no{background:#FDE6E6;color:#7A1A1C}
 .g2-search{width:100%;box-sizing:border-box;min-height:52px;font-size:16px;border-radius:14px;border:1.5px solid var(--line,#ECE2E4);padding:0 14px;background:var(--sf,#fff);color:var(--ink,#1A1D2E);margin-top:14px}
 .g2-fav{flex:none;background:none;border:none;font-size:24px;cursor:pointer;padding:4px}`;
 document.head.appendChild(s)}
const lvTabs=cur=>`<div class="g2-lv">${LV.map(l=>`<a href="#grammar-${l}" class="${l===cur?'on':''}">${l}<small>${bnN(doneCount(l))}/${bnN(total(l))}</small></a>`).join('')}</div>`;
const practiceBtns=`<div class="g2-card"><h2>✏️ ${E(T('ব্যাকরণ অনুশীলন','Grammar practice','文法練習'))}</h2>
 <p class="mut" style="margin:0">${E(T('লেভেল বেছে ১০ প্রশ্নের সেট দিন — সঙ্গে সঙ্গে বাংলা ব্যাখ্যাসহ ফল।','Pick a level, 10 questions, instant feedback.','レベルを選んで10問'))}</p>
 <div class="g2-lv">${LV.map(l=>`<a href="#gpractice-${l}">${l}</a>`).join('')}<a href="#gpractice-mix">🔀 ${E(T('মিশ্র','Mix','ミックス'))}</a><a href="#gpractice-order">🧩 ${E(T('বাক্য সাজান','Order','並べ替え'))}</a></div></div>`;

function vHub(){const v=viewEl();if(!v)return;style();
 const tot=LV.reduce((a,l)=>a+total(l),0),done=LV.reduce((a,l)=>a+doneCount(l),0);
 v.innerHTML=banners()+`<div class="g2 mf2" id="mf2-root"><p style="margin:14px 0 0"><a href="#jlpt-hub" class="mut" style="font-weight:800;text-decoration:none">‹ JLPT</a></p>
 <h1>📘 ${E(T('ব্যাকরণ N5 → N1','Grammar N5 → N1','文法 N5→N1'))}</h1>
 <p class="sub">${E(T('ধাপে ধাপে সব লেভেল: নিয়ম, গঠন, উদাহরণ, সাধারণ ভুল, তারপর কুইজ।','Step by step, every level.','段階的に全レベル'))}</p>
 <div class="g2-card"><div class="row sb"><h2 style="margin:0">✅ ${bnN(done)} / ${bnN(tot)} ${E(T('পাঠ শেষ','lessons done','完了'))}</h2><span class="chip">${bnN(Math.round(done*100/tot))}%</span></div>
 <div class="g2-bar"><i style="width:${Math.round(done*100/tot)}%"></i></div></div>
 ${lvTabs('')}
 ${LV.map(l=>{const d=doneCount(l),t=total(l);return `<div class="g2-row ${d>=t?'done':''}"><a href="#grammar-${l}">
  <span class="g2-num">${l}</span><span class="grow"><b style="display:block;font-size:16.5px">${l} ${E(T('ব্যাকরণ','grammar','文法'))}</b>
  <span class="mut">${bnN(t)} ${E(T('পাঠ','lessons','レッスン'))} · ✅ ${bnN(d)} ${E(T('শেষ','done','完了'))}</span>
  <span class="g2-bar" style="display:block"><i style="width:${t?Math.round(d*100/t):0}%"></i></span></span><span class="chip">▶</span></a></div>`}).join('')}
 ${practiceBtns}
 <p class="mut" style="margin-top:16px">🎓 <a href="#course" style="font-weight:900;color:#C2477A">${E(T('শব্দ+কাঞ্জিসহ কোর্স','Course with words+kanji','コース'))}</a> · ✨ <a href="#plus" style="font-weight:900;color:#C2477A">${E(T('নতুন সুবিধা','New features','新機能'))}</a></p></div>`;
 window.scrollTo(0,0)}

function lessonRow(lv,l,i){const done=lv==='N5'?st().grammar.done[i]!=null:(st().grammar2.done[lv]||{})[i]!=null;
 const href=lv==='N5'?'#grammar-'+(i+1):`#grammar-${lv}-${i+1}`;
 const pat=lv==='N5'?l:l[0],sub=lv==='N5'?'':l[1];
 return `<div class="g2-row ${done?'done':''}" data-search="${E((pat+' '+sub).toLowerCase())}"><a href="${href}">
 <span class="g2-num">${done?'✓':bnN(i+1)}</span><span class="grow"><b style="display:block;font-size:16.5px">${E(pat)}</b>
 ${sub?`<span class="mut">${E(sub)}</span>`:''}</span><span class="chip">▶</span></a>
 ${lv!=='N5'?`<button class="g2-fav" data-fav="${lv}-${i}" aria-label="bookmark">${isFav(lv,i)?'⭐':'☆'}</button>`:''}</div>`}

const allPts=lv=>`<a class="g2-row" href="#jlpt" onclick="try{JL.lv='${lv}';JL.tab='grammar';JL.page=0}catch(e){}" style="text-decoration:none;color:inherit">📋 ${E(T(lv+'-এর সব ব্যাকরণ পয়েন্ট এক তালিকায় (উদাহরণসহ)','All '+lv+' grammar points in one list',lv+'の文法一覧'))} ›</a>`;
function vList(lv){const v=viewEl();if(!v)return;style();try{JL.lv=lv}catch(e){}
 if(lv==='N5'){ /* titles only; lessons rendered by plus2-b */
  const names=['〜は 〜です','〜か / 〜も','〜の','これ・それ・あれ','あります / います','〜を 〜ます','〜へ / 〜に','〜で','〜から 〜まで','〜と / 〜や','い形容詞','な形容詞','〜ました / 〜ません','〜たいです','〜てください','〜てもいいです','〜てはいけません','〜ています','〜たことがあります','〜より / 〜のほうが','〜がいちばん','〜つもりです','〜ましょうか','〜から / 〜けど'];
  v.innerHTML=banners()+`<div class="g2 mf2" id="mf2-root"><p style="margin:14px 0 0"><a href="#jlpt-hub" class="mut" style="font-weight:800;text-decoration:none">‹ JLPT ${lv}</a></p>
  <h1>📘 N5 ${E(T('ব্যাকরণ','grammar','文法'))}</h1>
  <input class="g2-search" id="g2q" placeholder="🔍 ${E(T('ব্যাকরণ খুঁজুন…','Search grammar…','文法を検索'))}">
  <div id="g2list">${names.map((n,i)=>lessonRow('N5',n,i)).join('')}</div>${allPts('N5')}${practiceBtns}</div>`;
 }else{const d=DATA()[lv]||[];
  v.innerHTML=banners()+`<div class="g2 mf2" id="mf2-root"><p style="margin:14px 0 0"><a href="#jlpt-hub" class="mut" style="font-weight:800;text-decoration:none">‹ JLPT ${lv}</a></p>
  <h1>📘 ${lv} ${E(T('ব্যাকরণ','grammar','文法'))}</h1>
  <p class="sub">${bnN(doneCount(lv))} / ${bnN(d.length)} ${E(T('পাঠ শেষ','lessons done','完了'))} · ⭐ ${E(T('বুকমার্ক করতে তারায় চাপুন','tap star to bookmark','星でブックマーク'))}</p>
  <input class="g2-search" id="g2q" placeholder="🔍 ${E(T('ব্যাকরণ খুঁজুন…','Search grammar…','文法を検索'))}">
  <div id="g2list">${d.map((l,i)=>lessonRow(lv,l,i)).join('')}</div>${allPts(lv)}${practiceBtns}</div>`;}
 const q=v.querySelector('#g2q');
 if(q)q.oninput=()=>{const s=q.value.trim().toLowerCase();
  v.querySelectorAll('#g2list .g2-row').forEach(r=>r.style.display=!s||r.dataset.search.includes(s)?'':'none')};
 v.querySelectorAll('[data-fav]').forEach(b=>b.onclick=()=>{const k=b.dataset.fav;
  if(st().grammar2.fav[k])delete st().grammar2.fav[k];else st().grammar2.fav[k]=1;save();vList(lv)});
 window.scrollTo(0,0)}

function quizEngine(box,qs,onDone,keyOf){let i=0,ok=0;const wrong=[];
 const draw=()=>{if(i>=qs.length){const p=Math.round(ok*100/qs.length);
   box.innerHTML=`<div class="g2-card" style="text-align:center"><div style="font-size:52px">${p>=80?'🏆':p>=50?'👍':'💪'}</div>
   <h2>${E(T('ফলাফল','Result','結果'))}: ${bnN(ok)} / ${bnN(qs.length)} (${bnN(p)}%)</h2>
   ${wrong.length?`<p class="mut">🩹 ${E(T('ভুলগুলো ভুলের খাতায় যোগ হয়েছে','Mistakes added to your notebook','まちがいノートに追加'))} · <a href="#review" style="font-weight:900;color:#C2477A">${E(T('দেখুন','Review','復習'))}</a></p>`:''}
   <button class="b-p" id="g2-retry" style="min-height:50px;padding:0 26px">↻ ${E(T('আবার','Retry','もう一度'))}</button></div>`;
   box.querySelector('#g2-retry').onclick=()=>quizEngine(box,sh(qs),onDone,keyOf);
   if(onDone)onDone(ok,qs.length,p);return}
  const q=qs[i];
  box.innerHTML=`<div class="g2-card"><div class="mut">${E(T('প্রশ্ন','Question','問題'))} ${bnN(i+1)} / ${bnN(qs.length)} · ✅ ${bnN(ok)}${q.tag?' · '+E(q.tag):''}</div>
  <div class="g2-bar"><i style="width:${Math.round(i*100/qs.length)}%"></i></div>
  <p style="font-size:19px;font-weight:800;line-height:1.9;margin:14px 0 2px">${E(q.q)}</p>
  <div class="opts">${q.opts.map((o,k)=>`<button data-k="${k}">${E(o)}</button>`).join('')}</div><div id="g2fb"></div></div>`;
  box.querySelectorAll('.opts button').forEach(b=>b.onclick=()=>{if(box.querySelector('.opts .ok'))return;
   const good=+b.dataset.k===q.ans;b.classList.add(good?'ok':'no');
   box.querySelectorAll('.opts button')[q.ans].classList.add('ok');if(good)ok++;else wrong.push(q);
   try{if(typeof tick==='function')tick(good,keyOf?keyOf(q):null);else if(typeof addXP==='function'){addXP(good?10:2);save()}}catch(e){}
   box.querySelector('#g2fb').innerHTML=`<div class="g2-fb ${good?'ok':'no'}">${good?'✅ '+E(T('ঠিক!','Correct!','正解！')):'❌ '+E(T('ভুল। সঠিক: ','Wrong. Correct: ','不正解。正解は '))+E(q.opts[q.ans])}
   ${q.why?`<div style="font-weight:600;margin-top:4px">${E(q.why)}</div>`:''}
   <button type="button" class="say" data-say="${E(q.opts[q.ans])}" aria-label="Listen" style="margin-top:6px">🔊</button></div>
   <button class="b-p w100" id="g2next" style="margin-top:12px;min-height:52px">${i+1>=qs.length?'🏁 '+E(T('ফল দেখুন','See result','結果')):E(T('পরের প্রশ্ন','Next','次へ'))+' ›'}</button>`;
   box.querySelector('#g2next').onclick=()=>{i++;draw()}})};
 draw()}

function vLesson(lv,n){const v=viewEl();if(!v)return;style();const d=DATA()[lv]||[];const l=d[n-1];
 if(!l){location.hash='#grammar-'+lv;return}
 const best=(st().grammar2.done[lv]||{})[n-1];
 v.innerHTML=banners()+`<div class="g2 mf2" id="mf2-root">
 <p style="margin:14px 0 0"><a href="#grammar-${lv}" class="mut" style="font-weight:800;text-decoration:none">‹ ${lv} ${E(T('সব পাঠ','All lessons','一覧'))}</a></p>
 <h1>📘 ${lv} · ${E(T('পাঠ','Lesson','レッスン'))} ${bnN(n)} / ${bnN(d.length)}${best!=null?' ✅':''}
 <button class="g2-fav" id="g2fav">${isFav(lv,n-1)?'⭐':'☆'}</button></h1>
 <div class="g2-bar"><i style="width:${Math.round(n*100/d.length)}%"></i></div>
 <div class="g2-card"><div class="g2-pat">${E(l[0])}</div><h2>${E(l[1])}</h2>
 <p style="line-height:1.85;margin:6px 0 0">${E(l[2])}</p>
 <p style="margin:12px 0 0"><b>🧩 ${E(T('গঠন','Formation','作り方'))}:</b> <span style="font-weight:700">${E(l[3])}</span></p></div>
 <h3 style="margin:22px 4px 8px;color:#1C2E5E">💬 ${E(T('উদাহরণ','Examples','例文'))}</h3>
 ${l[4].map(ex=>`<div class="g2-card"><div class="row" style="align-items:flex-start"><div class="grow">
  <div class="g2-ex">${ruby(ex[0])}</div><div class="g2-rd">${E(ex[1])}</div>
  <div style="font-weight:700;margin-top:4px">${E(ex[2])}</div></div>
  <button class="say" data-say="${E(pl(ex[0]))}">🔊</button></div></div>`).join('')}
 ${l[6]?`<div class="g2-card" style="border-color:#F59E0B"><b>⚠️ ${E(T('সাধারণ ভুল','Common mistake','よくある間違い'))}</b>
  <p style="line-height:1.8;margin:6px 0 0">${E(l[6])}</p></div>`:''}
 <h3 style="margin:22px 4px 8px;color:#1C2E5E">✏️ ${E(T('কুইজ','Quiz','クイズ'))}${best!=null?' <small class="mut">· 🎯 '+bnN(best)+'%</small>':''}</h3>
 <div id="g2quiz"></div>
 <div class="row" style="justify-content:center;margin-top:16px">
 ${n>1?`<a href="#grammar-${lv}-${n-1}"><button>‹ ${E(T('আগের','Previous','前へ'))}</button></a>`:''}
 <a href="#grammar-${lv}"><button>${E(T('তালিকা','List','一覧'))}</button></a>
 ${n<d.length?`<a href="#grammar-${lv}-${n+1}"><button class="b-p">${E(T('পরের পাঠ','Next lesson','次へ'))} ›</button></a>`
  :`<a href="#gpractice-${lv}"><button class="b-p">✏️ ${E(T('এবার অনুশীলন','Practice now','練習へ'))} ›</button></a>`}
 </div></div>`;
 v.querySelector('#g2fav').onclick=()=>{const k=lv+'-'+(n-1);
  if(st().grammar2.fav[k])delete st().grammar2.fav[k];else st().grammar2.fav[k]=1;save();vLesson(lv,n)};
 const qs=l[5].map(q=>({q:q[0],opts:q[1],ans:q[2],why:q[3],tag:lv+' '+l[0]}));
 quizEngine(document.getElementById('g2quiz'),qs,(ok,tot,p)=>{
  st().grammar2.done[lv]=st().grammar2.done[lv]||{};
  const prev=st().grammar2.done[lv][n-1];
  if(prev==null||p>prev)st().grammar2.done[lv][n-1]=p;save();
  try{toast('🎉 '+T('পাঠ শেষ!','Lesson complete!','完了！'))}catch(e){}
 },q=>lv+' '+l[0]);
 window.scrollTo(0,0)}

function poolFor(lv){const out=[];
 const add=(l,tag)=>l[5].forEach(q=>out.push({q:q[0],opts:q[1],ans:q[2],why:q[3],tag}));
 const addN5=()=>(window.MF_GRAMMAR_N5_QUIZ||[]).forEach(q=>out.push({q:q[0],opts:q[1],ans:q[2],why:q[3],tag:'N5 '+(q[4]||'')}));
 if(lv==='mix'){addN5();LV.slice(1).forEach(x=>(DATA()[x]||[]).forEach(l=>add(l,x+' '+l[0])))}
 else if(lv==='N5')addN5();
 else (DATA()[lv]||[]).forEach(l=>add(l,lv+' '+l[0]));
 return out}
function orderPool(){const out=[];
 LV.slice(1).forEach(x=>(DATA()[x]||[]).forEach(l=>l[4].forEach(ex=>{
  const jp=pl(ex[0]).replace(/。$/,'');const parts=jp.split(/(?<=[はがをにへでとものからまでより])/).filter(Boolean);
  if(parts.length>=3&&parts.length<=6){const correct=parts.join('');const opts=sh([correct,...sh(parts).join('')===correct?[]:[sh(parts).join('')],parts.slice().reverse().join(''),sh(parts).join('')].filter((v,i,a)=>a.indexOf(v)===i));
   if(opts.length>=3)out.push({q:'🧩 '+T('সঠিক ক্রমে সাজানো বাক্য কোনটি?','Which sentence is in correct order?','正しい順番は？')+'\n'+sh(parts).join(' / '),
    opts,ans:opts.indexOf(correct),why:ex[2],tag:x+' '+l[0]})}})));
 return out}
function vPractice(kind){const v=viewEl();if(!v)return;style();
 const title=kind==='mix'?T('মিশ্র অনুশীলন (N4–N1)','Mixed practice','ミックス練習')
  :kind==='order'?T('বাক্য সাজানো অনুশীলন','Sentence ordering','並べ替え練習'):kind+' '+T('অনুশীলন','practice','練習');
 const pool=kind==='order'?orderPool():poolFor(kind);
 const qs=sh(pool).slice(0,10);
 v.innerHTML=banners()+`<div class="g2 mf2" id="mf2-root">
 <p style="margin:14px 0 0"><a href="#grammar" class="mut" style="font-weight:800;text-decoration:none">‹ ${E(T('ব্যাকরণ','Grammar','文法'))}</a></p>
 <h1>✏️ ${E(title)}</h1>
 <p class="sub">${bnN(pool.length)} ${E(T('প্রশ্ন থেকে ১০টি · XP ও টানা দিন যোগ হবে','questions in pool, 10 per set · XP + streak','問から10問'))}${st().grammar2.best[kind]!=null?' · 🎯 '+E(T('সেরা','Best','最高'))+' '+bnN(st().grammar2.best[kind])+'%':''}</p>
 ${practiceBtns}<div id="g2pq" style="margin-top:14px"></div></div>`;
 if(qs.length)quizEngine(document.getElementById('g2pq'),qs,(ok,tot,p)=>{
  const prev=st().grammar2.best[kind];if(prev==null||p>prev)st().grammar2.best[kind]=p;save()},q=>q.tag);
 window.scrollTo(0,0)}

function route(){const h=__mfH();let m;
 if(typeof ME!=='undefined'&&!ME)return;
 if(h==='#grammar')vHub();
 else if(m=h.match(/^#grammar-(N5|N4|N3|N2|N1)$/))vList(m[1]);
 else if(m=h.match(/^#grammar-(N4|N3|N2|N1)-(\d+)$/))vLesson(m[1],+m[2]);
 else if(m=h.match(/^#gpractice-(N5|N4|N3|N2|N1|mix|order)$/))vPractice(m[1]);
 else if(h==='#gpractice')vPractice('mix');
 else if(h==='#plus')injectPlus();
 else if(h==='#course')injectCourse()}
function injectPlus(){const v=viewEl();if(!v||document.getElementById('g2-plus'))return;
 if(!v.querySelector('h1'))return;style();
 const wrap=document.createElement('div');wrap.id='g2-plus';
 wrap.innerHTML=`<a class="card cont" href="#grammar" style="border:2px solid #C2477A"><span style="font-size:34px">📘</span>
 <span class="grow"><b style="display:block;font-size:17px">${E(T('ব্যাকরণ N5 → N1 + অনুশীলন','Grammar N5 → N1 + practice','文法 N5→N1＋練習'))}</b>
 <span class="mut">${E(T('সব লেভেলের পাঠ, কুইজ, বাক্য সাজানো, বুকমার্ক','All levels, quizzes, ordering, bookmarks','全レベル・クイズ・並べ替え'))}</span></span><span class="chip">▶</span></a>`;
 v.appendChild(wrap)}
function injectCourse(){const v=viewEl();if(!v||document.getElementById('g2-course'))return;
 const root=document.getElementById('mf2-root');if(!root)return;style();
 const d=document.createElement('div');d.id='g2-course';d.innerHTML=practiceBtns+
 `<p class="mut" style="margin-top:12px">📘 <a href="#grammar" style="font-weight:900;color:#C2477A">${E(T('ব্যাকরণ N5 → N1 সব পাঠ','All grammar N5 → N1','文法 N5→N1'))}</a></p>`;
 root.appendChild(d)}
window.addEventListener('hashchange',()=>{setTimeout(route,0);setTimeout(route,300)});
[0,400,1000,2000].forEach(ms=>setTimeout(()=>{const h=__mfH();
 if(/^#(grammar|gpractice)(-|$)/.test(h)&&viewEl())route()},ms));
let tick2=false;
new MutationObserver(()=>{if(tick2)return;tick2=true;requestAnimationFrame(()=>{tick2=false;
 const h=__mfH();
 if(h==='#plus')injectPlus();else if(h==='#course')injectCourse();
 else if(/^#(grammar|gpractice)(-|$)/.test(h)&&viewEl()&&!document.getElementById('mf2-root')&&viewEl().querySelector('h1'))route()})})
 .observe(document.documentElement,{childList:true,subtree:true});
})();
