/* ManabiFly plus2-b: JLPT N5/N4 structured course (#course) + N5 grammar
   step-by-step lessons (#grammar). Loads AFTER the main script and uses its
   globals: view, A(bn,en,ja), esc, toast, S, saveS(), addXP, load(name),
   G(), wlHTML, rb, plain, shuffle, seg, topBanners.
   All lesson text below is original, written for ManabiFly (Bengali-first).
   Progress: S.course.done / S.course.quiz, S.grammar.done (best score). */
(function(){
'use strict';
if(window.__mf2b)return;window.__mf2b=1;

/* ---------- small helpers (guard optional main-script globals) ---------- */
const E=s=>typeof esc==='function'?esc(s):String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const T=(bn,en,ja)=>typeof A==='function'?A(bn,en,ja):bn;
const gloss=()=>{try{return G()}catch(e){return 0}}; /* 0 bn, 1 en, 2 id */
const sh=a=>typeof shuffle==='function'?shuffle(a):a.slice().sort(()=>Math.random()-.5);
const pl=s=>typeof plain==='function'?plain(s):String(s).replace(/\[[^\]]*\]/g,'');
const ruby=s=>typeof rb==='function'?rb(s):E(pl(s));
const banners=()=>{try{return topBanners()}catch(e){return ''}};
const sayBtn=txt=>`<button class="say" data-say="${E(pl(txt))}" aria-label="Listen">🔊</button>`;
const bnN=n=>String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]);
const viewEl=()=>document.getElementById('view')||(typeof view!=='undefined'?view:null);
function st(){ /* progress buckets, re-read S every time (login reassigns S) */
  if(typeof S==='undefined'||!S)return{course:{done:{},quiz:{}},grammar:{done:{}}};
  S.course=S.course||{};S.course.done=S.course.done||{};S.course.quiz=S.course.quiz||{};
  S.grammar=S.grammar||{};S.grammar.done=S.grammar.done||{};
  return S;
}
const save=()=>{try{saveS()}catch(e){}};
const xp=n=>{try{addXP(n)}catch(e){}};
const note=m=>{try{toast(m)}catch(e){}};

function injectStyle(){
  if(document.getElementById('mf2-style'))return;
  const s=document.createElement('style');s.id='mf2-style';
  s.textContent=`
  .mf2 h1{color:#1C2E5E}html.dark .mf2 h1{color:#F1F3FA}
  .mf2-card{background:var(--sf,#fff);border:1px solid var(--line,#ECE2E4);border-radius:20px;padding:16px;margin-top:14px;box-shadow:var(--sh,0 8px 24px rgba(28,46,94,.10))}
  .mf2-card h2{margin:0 0 6px;color:#1C2E5E;font-size:19px}html.dark .mf2-card h2{color:#F1F3FA}
  .mf2-unit{margin:22px 4px 8px;font-size:17px;color:#1C2E5E;border-inline-start:5px solid #C2477A;padding-inline-start:10px}
  html.dark .mf2-unit{color:#F1F3FA}
  .mf2-row{display:flex;gap:12px;align-items:center;background:var(--sf,#fff);border:1px solid var(--line,#ECE2E4);
    border-radius:16px;padding:12px 14px;margin-top:10px;text-decoration:none;color:var(--ink,#1A1D2E)}
  .mf2-row.done{border-color:#10B981;background:linear-gradient(0deg,rgba(16,185,129,.07),rgba(16,185,129,.07)),var(--sf,#fff)}
  .mf2-row input[type=checkbox]{width:27px;height:27px;flex:none;accent-color:#C2477A;cursor:pointer}
  .mf2-row a{flex:1;min-width:0;text-decoration:none;color:inherit;display:flex;gap:12px;align-items:center}
  .mf2-num{flex:none;width:42px;height:42px;border-radius:14px;display:grid;place-items:center;font-weight:900;
    background:#EEF1FA;color:#1C2E5E;font-size:16px}
  .mf2-row.done .mf2-num{background:#D5F7E6;color:#065F46}
  .mf2-pat{font-size:21px;font-weight:900;color:#C2477A;line-height:1.9}
  .mf2-ex{font-size:19px;line-height:2.1;font-weight:700;color:var(--ink,#1A1D2E)}
  .mf2-rd{font-size:14px;color:#3A5A9F;font-weight:700}html.dark .mf2-rd{color:#9DB8E8}
  .mf2-bar{height:10px;border-radius:99px;background:#EEF1FA;overflow:hidden;margin-top:8px}
  .mf2-bar i{display:block;height:100%;background:linear-gradient(90deg,#1C2E5E,#C2477A);transition:width .3s}
  .mf2-kj{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
  .mf2-kj span{min-width:52px;text-align:center;border:1.5px solid var(--line,#ECE2E4);border-radius:14px;
    padding:7px 8px;background:var(--sf2,#FFFBFB)}
  .mf2-kj b{display:block;font-size:27px;color:#1C2E5E}html.dark .mf2-kj b{color:#F1F3FA}
  .mf2-kj small{font-size:11.5px;color:var(--ink2,#4A4E63);font-weight:700}
  .mf2-fb{margin-top:12px;border-radius:14px;padding:12px 14px;font-weight:700;line-height:1.7}
  .mf2-fb.ok{background:#D5F7E6;color:#064E3B}.mf2-fb.no{background:#FDE6E6;color:#7A1A1C}
  .mf2-tabs{display:flex;gap:8px;margin:14px 0 4px}
  .mf2-tabs button{flex:1;min-height:54px;font-size:17px;border-radius:16px}
  .mf2-tabs button.on{background:#1C2E5E;border-color:#1C2E5E;color:#fff}
  .mf2-tabs button.on .mut{color:#FCE1EA}`;
  document.head.appendChild(s);
}

/* ---------- generic mini-quiz engine ----------
   questions: [{q, sub?, opts:[..], ans:index, why}] -> onDone(correct,total) */
function runQuiz(box,questions,onDone){
  let i=0,ok=0;
  const draw=()=>{
    if(i>=questions.length){
      const p=Math.round(ok*100/questions.length);
      box.innerHTML=`<div class="mf2-card" style="text-align:center">
        <div style="font-size:52px">${p>=80?'🏆':p>=50?'👍':'💪'}</div>
        <h2>${E(T('ফলাফল','Result','結果'))}: ${bnN(ok)} / ${bnN(questions.length)} (${bnN(p)}%)</h2>
        <p class="mut">${E(p>=80?T('খুব ভালো! পরের পাঠে যান।','Great! Move to the next lesson.','よくできました！')
          :T('আরেকবার পড়ে আবার চেষ্টা করুন।','Read once more and try again.','もう一度読んで挑戦しましょう。'))}</p>
        <button class="b-p" id="mf2-retry" style="min-height:50px;padding:0 26px">↻ ${E(T('আবার কুইজ','Retry quiz','もう一度'))}</button></div>`;
      box.querySelector('#mf2-retry').onclick=()=>runQuiz(box,questions,onDone);
      if(onDone)onDone(ok,questions.length);
      return;
    }
    const q=questions[i];
    box.innerHTML=`<div class="mf2-card q">
      <div class="mut">${E(T('প্রশ্ন','Question','問題'))} ${bnN(i+1)} / ${bnN(questions.length)} · ✅ ${bnN(ok)}</div>
      <div class="mf2-bar"><i style="width:${Math.round(i*100/questions.length)}%"></i></div>
      <p style="font-size:19px;font-weight:800;line-height:1.9;margin:14px 0 2px">${q.q}</p>
      ${q.sub?`<p class="mut" style="margin:0">${E(q.sub)}</p>`:''}
      <div class="opts">${q.opts.map((o,k)=>`<button data-k="${k}">${E(o)}</button>`).join('')}</div>
      <div id="mf2-fb"></div></div>`;
    box.querySelectorAll('.opts button').forEach(b=>b.onclick=()=>{
      if(box.querySelector('.opts .ok'))return;
      const good=+b.dataset.k===q.ans;
      b.classList.add(good?'ok':'no');
      box.querySelectorAll('.opts button')[q.ans].classList.add('ok');
      if(good)ok++;
      box.querySelector('#mf2-fb').innerHTML=
        `<div class="mf2-fb ${good?'ok':'no'}">${good?'✅ '+E(T('ঠিক হয়েছে!','Correct!','正解！'))
          :'❌ '+E(T('ভুল হয়েছে। সঠিক উত্তর: ','Wrong. Correct answer: ','不正解。正解は '))+E(q.opts[q.ans])}
         ${q.why?`<div style="font-weight:600;margin-top:4px">${E(q.why)}</div>`:''}</div>
         <button class="b-p w100" id="mf2-next" style="margin-top:12px;min-height:52px">
           ${i+1>=questions.length?'🏁 '+E(T('ফল দেখুন','See result','結果を見る'))
             :E(T('পরের প্রশ্ন','Next question','次の問題'))+' ›'}</button>`;
      box.querySelector('#mf2-next').onclick=()=>{i++;draw()};
    });
  };
  draw();
}

/* ================================================================
   #course — JLPT N5/N4 structured course
   vocab from load('vocab'): V[lv] = [[word, reading, en, bn, id], ...]
   grammar from load('grammar'): GR[lv] = [[pattern, bn, en, example, exBn, exEn], ...]
   kanji from load('jlpt') K[lv].k + load('all') (same derivation as lvData)
   ================================================================ */
const WORDS_PER_LESSON=20,LESSONS_PER_UNIT=5;
let courseLv='N5',courseCache={};

/* tiny original fallback so the course never renders blank offline */
const FALLBACK_WORDS={
 N5:[['私','わたし','I','আমি'],['学生','がくせい','student','ছাত্র'],['先生','せんせい','teacher','শিক্ষক'],['友達','ともだち','friend','বন্ধু'],['家族','かぞく','family','পরিবার'],['学校','がっこう','school','স্কুল'],['会社','かいしゃ','company','কোম্পানি'],['家','いえ','house','বাড়ি'],['水','みず','water','পানি'],['ご飯','ごはん','rice / meal','ভাত / খাবার'],['本','ほん','book','বই'],['車','くるま','car','গাড়ি'],['電車','でんしゃ','train','ট্রেন'],['今日','きょう','today','আজ'],['明日','あした','tomorrow','আগামীকাল'],['朝','あさ','morning','সকাল'],['夜','よる','night','রাত'],['大きい','おおきい','big','বড়'],['小さい','ちいさい','small','ছোট'],['新しい','あたらしい','new','নতুন']],
 N4:[['仕事','しごと','work','কাজ'],['病院','びょういん','hospital','হাসপাতাল'],['天気','てんき','weather','আবহাওয়া'],['旅行','りょこう','travel','ভ্রমণ'],['料理','りょうり','cooking','রান্না'],['音楽','おんがく','music','গান-বাজনা'],['映画','えいが','movie','সিনেমা'],['写真','しゃしん','photo','ছবি'],['部屋','へや','room','ঘর'],['駅','えき','station','স্টেশন'],['店','みせ','shop','দোকান'],['お金','おかね','money','টাকা'],['時間','じかん','time','সময়'],['質問','しつもん','question','প্রশ্ন'],['答え','こたえ','answer','উত্তর'],['言葉','ことば','word / language','শব্দ / ভাষা'],['問題','もんだい','problem','সমস্যা'],['便利','べんり','convenient','সুবিধাজনক'],['有名','ゆうめい','famous','বিখ্যাত'],['簡単','かんたん','easy','সহজ']]};

async function courseData(lv){
  if(courseCache[lv])return courseCache[lv];
  const g=gloss();
  const [V,GR,K,ALL]=await Promise.all([
    load('vocab').catch(()=>null),load('grammar').catch(()=>null),
    load('jlpt').catch(()=>null),load('all').catch(()=>null)]);
  let words=((V&&V[lv])||[]).map(w=>[w[0],w[1],(g===0?w[3]:g===2?w[4]:'')||w[2]||w[3]||''])
    .filter(w=>w[0]&&w[2]);
  if(words.length<WORDS_PER_LESSON)
    words=FALLBACK_WORDS[lv].map(w=>[w[0],w[1],g===0?w[3]:w[2]]);
  const gram=((GR&&GR[lv])||[]).filter(x=>x&&x[0]);
  let kanji=[];
  try{ /* same derivation as main lvData(): jlpt meanings + all readings */
    const cur={};((K&&K[lv]&&K[lv].k)||[]).forEach(k=>cur[k[0]]=k);
    const lvNum=lv==='N5'?1:2;
    kanji=(ALL||[]).filter(r=>r[1]===lvNum).map(r=>{const c=cur[r[0]];
      return[r[0],(r[4]||r[5]||'').split('・')[0].replace(/[.\\-]/g,''),
             (c&&[c[3],c[4],c[5]][g])||r[3]||'']});
  }catch(e){kanji=[]}
  if(!kanji.length){ /* fallback: kanji characters inside the vocab itself */
    const seen=new Set();
    words.forEach(w=>{[...String(w[0])].forEach(ch=>{
      if(/[一-鿿]/.test(ch)&&!seen.has(ch)){seen.add(ch);kanji.push([ch,w[1],w[2]])}})});
  }
  const lessons=[];
  for(let i=0;i<words.length;i+=WORDS_PER_LESSON){
    const n=lessons.length;
    lessons.push({n,words:words.slice(i,i+WORDS_PER_LESSON),
      gram:gram.length?gram[n%gram.length]:null,
      kanji:kanji.length?Array.from({length:5},(_,k)=>kanji[(n*5+k)%kanji.length]):[]});
  }
  return courseCache[lv]={lv,words,gram,kanji,lessons};
}
const courseKey=(lv,n)=>lv+'-'+n;
function courseProgress(lv,total){
  const done=st().course.done;
  let c=0;for(let i=0;i<total;i++)if(done[courseKey(lv,i)])c++;
  return c;
}

async function vCourse(){
  const v=viewEl();if(!v)return;
  injectStyle();
  v.innerHTML=banners()+`<div class="mf2" id="mf2-root">
    <h1>🎓 ${E(T('JLPT কোর্স','JLPT course','JLPTコース'))}</h1>
    <p class="sub">${E(T('ধাপে ধাপে সাজানো পাঠ: শব্দ + ব্যাকরণ + কাঞ্জি + কুইজ। শেষ হলে টিক দিন।',
      'Step-by-step lessons: words + grammar + kanji + quiz. Tick each lesson when done.',
      '単語＋文法＋漢字＋クイズ。終わったらチェックしましょう。'))}</p>
    <div class="mf2-tabs">${['N5','N4'].map(l=>
      `<button data-clv="${l}" class="${courseLv===l?'on':''}"><b>${l}</b>
       <span class="mut" style="display:block;font-size:12.5px">${E(l==='N5'
         ?T('একদম শুরু থেকে','From zero','入門'):T('পরের ধাপ','Next step','初級'))}</span></button>`).join('')}</div>
    <div id="mf2-course"><p class="mut">${E(T('লোড হচ্ছে…','Loading…','読み込み中…'))}</p></div></div>`;
  v.querySelectorAll('[data-clv]').forEach(b=>b.onclick=()=>{courseLv=b.dataset.clv;vCourse()});
  const d=await courseData(courseLv);
  if(location.hash!=='#course')return;
  const box=document.getElementById('mf2-course');if(!box)return;
  const total=d.lessons.length,doneN=courseProgress(courseLv,total);
  const pct=total?Math.round(doneN*100/total):0;
  let h=`<div class="mf2-card"><div class="row sb"><h2 style="margin:0">${courseLv} · ${bnN(doneN)} / ${bnN(total)} ${E(T('পাঠ শেষ','lessons done','レッスン完了'))}</h2><span class="chip">${bnN(pct)}%</span></div>
    <div class="mf2-bar"><i style="width:${pct}%"></i></div>
    <p class="mut" style="margin:8px 0 0">🔤 ${bnN(d.words.length)} ${E(T('শব্দ','words','単語'))} · 📘 ${bnN(d.gram.length)} ${E(T('ব্যাকরণ পয়েন্ট','grammar points','文法'))} · 漢 ${bnN(d.kanji.length)} ${E(T('কাঞ্জি','kanji','漢字'))}</p></div>`;
  for(let u=0;u*LESSONS_PER_UNIT<total;u++){
    const unit=d.lessons.slice(u*LESSONS_PER_UNIT,(u+1)*LESSONS_PER_UNIT);
    const uDone=unit.filter(l=>st().course.done[courseKey(courseLv,l.n)]).length;
    h+=`<h3 class="mf2-unit">${E(T('ইউনিট','Unit','ユニット'))} ${bnN(u+1)}
      <small class="mut">· ${E(T('পাঠ','Lessons','レッスン'))} ${bnN(unit[0].n+1)}–${bnN(unit[unit.length-1].n+1)} · ✅ ${bnN(uDone)}/${bnN(unit.length)}</small></h3>`;
    h+=unit.map(l=>{
      const key=courseKey(courseLv,l.n),done=!!st().course.done[key];
      const preview=l.words.slice(0,4).map(w=>w[0]).join(' · ');
      return `<div class="mf2-row ${done?'done':''}">
        <input type="checkbox" data-cdone="${l.n}" ${done?'checked':''}
          aria-label="${E(T('পাঠ শেষ','Lesson done','完了'))} ${l.n+1}">
        <a href="#course-${courseLv}-${l.n}">
          <span class="mf2-num">${done?'✓':bnN(l.n+1)}</span>
          <span class="grow"><b style="display:block;font-size:16.5px">${E(T('পাঠ','Lesson','レッスン'))} ${bnN(l.n+1)}
            <span class="mut" style="font-weight:700">· ${bnN(l.words.length)} ${E(T('শব্দ','words','単語'))}</span></b>
          <span class="mut">${E(preview)}${l.gram?' · 📘 '+E(pl(l.gram[0])):''}</span></span>
          <span class="chip">▶</span></a></div>`;
    }).join('');
  }
  box.innerHTML=h;
  box.querySelectorAll('[data-cdone]').forEach(cb=>cb.onchange=()=>{
    const key=courseKey(courseLv,+cb.dataset.cdone);
    if(cb.checked){if(!st().course.done[key])xp(10);st().course.done[key]=1;
      note('✅ '+T('পাঠ শেষ! +10 XP','Lesson done! +10 XP','完了！+10 XP'))}
    else delete st().course.done[key];
    save();vCourse();
  });
  window.scrollTo(0,0);
}

async function vCourseLesson(lv,n){
  const v=viewEl();if(!v)return;
  injectStyle();courseLv=lv;
  const d=await courseData(lv);
  if(location.hash!=='#course-'+lv+'-'+n)return;
  const l=d.lessons[n];if(!l){location.hash='#course';return}
  const g=gloss(),key=courseKey(lv,n),done=!!st().course.done[key];
  const wordsHTML=typeof wlHTML==='function'?wlHTML(l.words)
    :`<div class="mf2-card">${l.words.map(w=>`<p><b>${E(w[0])}</b> <span class="mf2-rd">${E(w[1])}</span> — ${E(w[2])}</p>`).join('')}</div>`;
  const gramHTML=l.gram?`<div class="mf2-card"><h2>📘 ${E(T('ব্যাকরণ পয়েন্ট','Grammar point','文法ポイント'))}</h2>
      <div class="mf2-pat">${ruby(l.gram[0])}</div>
      <p style="margin:4px 0;font-weight:700">${E(g===0?l.gram[1]:l.gram[2]||l.gram[1])}</p>
      <div class="row" style="align-items:flex-start"><div class="grow">
        <div class="mf2-ex">${ruby(l.gram[3]||'')}</div>
        <div class="mut">${E(g===0?l.gram[4]:l.gram[5]||l.gram[4]||'')}</div></div>
        ${sayBtn(l.gram[3]||'')}</div></div>`:'';
  const kanjiHTML=l.kanji.length?`<div class="mf2-card"><h2>漢 ${E(T('এই পাঠের কাঞ্জি','Kanji in this lesson','このレッスンの漢字'))}</h2>
      <div class="mf2-kj">${l.kanji.map(k=>`<span><b>${E(k[0])}</b><small>${E(k[1]||'')}${k[2]?' · '+E(String(k[2]).split(/[,;]/)[0]):''}</small></span>`).join('')}</div></div>`:'';
  v.innerHTML=banners()+`<div class="mf2" id="mf2-root">
    <p style="margin:14px 0 0"><a href="#course" class="mut" style="font-weight:800;text-decoration:none">‹ ${E(T('কোর্সে ফিরুন','Back to course','コースに戻る'))}</a></p>
    <h1>${lv} · ${E(T('পাঠ','Lesson','レッスン'))} ${bnN(n+1)} ${done?'✅':''}</h1>
    <p class="sub">${bnN(l.words.length)} ${E(T('টা নতুন শব্দ শিখুন, উদাহরণ পড়ুন, তারপর ছোট কুইজ দিন।',
      'Learn the new words, read the example, then take the mini quiz.','単語と例文を学んで、ミニクイズに挑戦しましょう。'))}</p>
    <h3 class="mf2-unit">🔤 ${E(T('শব্দ','Words','単語'))}</h3>${wordsHTML}
    ${gramHTML}${kanjiHTML}
    <h3 class="mf2-unit">✏️ ${E(T('ছোট কুইজ','Mini quiz','ミニクイズ'))}</h3>
    <div id="mf2-cquiz"></div>
    <div class="mf2-card" style="text-align:center">
      <button class="b-p w100" id="mf2-cdone" style="min-height:54px;font-size:16.5px">
        ${done?'✅ '+E(T('পাঠ শেষ করা আছে','Lesson completed','完了済み'))
               :'✓ '+E(T('পাঠ শেষ করুন (+20 XP)','Mark lesson done (+20 XP)','レッスン完了（+20 XP）'))}</button>
      <div class="row" style="justify-content:center;margin-top:12px">
        ${n>0?`<a href="#course-${lv}-${n-1}"><button>‹ ${E(T('আগের পাঠ','Previous','前へ'))}</button></a>`:''}
        ${n+1<d.lessons.length?`<a href="#course-${lv}-${n+1}"><button class="b-p">${E(T('পরের পাঠ','Next lesson','次のレッスン'))} ›</button></a>`
          :`<a href="#course"><button class="b-p">🎓 ${E(T('কোর্স শেষ!','Course complete!','コース完了！'))}</button></a>`}
      </div></div></div>`;
  /* mini quiz: 5 questions from this lesson's words */
  const pool=d.words.filter(w=>w[2]);
  const qs=sh(l.words).slice(0,5).map((w,i)=>{
    const distract=sh(pool.filter(x=>x[0]!==w[0]&&x[2]!==w[2])).slice(0,3);
    if(i%3===1){ /* meaning -> word */
      const opts=sh([w[0],...distract.map(x=>x[0])]);
      return{q:`「${E(w[2])}」 ${E(T('জাপানিতে কোনটি?','in Japanese is?','は日本語で？'))}`,
        opts,ans:opts.indexOf(w[0]),why:`${w[0]}（${w[1]}）= ${w[2]}`};
    }
    if(i%3===2&&w[1]&&w[1]!==w[0]){ /* reading */
      const opts=sh([w[1],...sh(pool.filter(x=>x[1]&&x[1]!==w[1])).slice(0,3).map(x=>x[1])]);
      return{q:`「${E(w[0])}」 ${E(T('এর উচ্চারণ কোনটি?','— how is it read?','の読み方は？'))}`,
        opts,ans:opts.indexOf(w[1]),why:`${w[0]} = ${w[1]}（${w[2]}）`};
    }
    const opts=sh([w[2],...distract.map(x=>x[2])]);
    return{q:`「${E(w[0])}」${w[1]&&w[1]!==w[0]?'（'+E(w[1])+'）':''} ${E(T('মানে কী?','means what?','の意味は？'))}`,
      opts,ans:opts.indexOf(w[2]),why:`${w[0]}（${w[1]}）= ${w[2]}`};
  });
  runQuiz(document.getElementById('mf2-cquiz'),qs,(ok,total)=>{
    const p=Math.round(ok*100/total);
    st().course.quiz[key]=Math.max(st().course.quiz[key]||0,p);
    if(p>=60&&!st().course.done[key]){st().course.done[key]=1;xp(20);
      note('🎉 '+T('পাঠ শেষ! +20 XP','Lesson complete! +20 XP','レッスン完了！+20 XP'));
      const b=document.getElementById('mf2-cdone');
      if(b)b.innerHTML='✅ '+E(T('পাঠ শেষ করা আছে','Lesson completed','完了済み'));}
    save();
  });
  document.getElementById('mf2-cdone').onclick=()=>{
    if(!st().course.done[key]){st().course.done[key]=1;xp(20);
      note('🎉 +20 XP');save();vCourseLesson(lv,n);}
    else note('✅ '+T('আগেই শেষ করা আছে','Already completed','完了済みです'));
  };
  window.scrollTo(0,0);
}

/* ================================================================
   #grammar — N5 grammar step-by-step (24 original lessons)
   [pattern, titleBn, titleEn, explainBn, explainEn,
    examples:[[jpWithFuriganaBrackets, reading, bn, en] x2],
    quiz:[[question, [options], answerIndex, whyBn] x3]]
   ================================================================ */
const GRAMMAR_LESSONS=[
['〜は 〜です','পরিচয়: X হলো Y','X is Y',
 'বাক্যের বিষয় বোঝাতে নামের পরে は (উচ্চারণ “ওয়া”) বসে, আর বাক্য শেষ হয় です দিয়ে। বাংলায় যেমন “আমি ছাত্র”, জাপানিতে 私は学生です।',
 'は (read “wa”) marks the topic, and です ends the sentence politely: 私は学生です = I am a student.',
 [['私[わたし]は学生[がくせい]です。','わたしは がくせいです','আমি একজন ছাত্র।','I am a student.'],
  ['田中[たなか]さんは先生[せんせい]です。','たなかさんは せんせいです','তানাকা স্যার একজন শিক্ষক।','Mr. Tanaka is a teacher.']],
 [['わたし ___ がくせいです।',['は','を','に','で'],0,'বিষয় বোঝাতে は বসে।'],
  ['「彼は医者です」 মানে কী?',['তিনি ডাক্তার','তিনি ছাত্র','তিনি শিক্ষক','তিনি কৃষক'],0,'医者（いしゃ）= ডাক্তার, です = হয়/হলেন।'],
  ['“আমি বাংলাদেশি” জাপানিতে?',['私はバングラデシュ人です','私をバングラデシュ人です','私にバングラデシュ人です','私でバングラデシュ人です'],0,'বিষয়ের পরে は, শেষে です।']]],

['〜か / 〜も','প্রশ্ন ও “ও/ও-ও”','Questions with か, “also” with も',
 'বাক্যের শেষে か যোগ করলেই প্রশ্ন হয়। আর “আমিও” বলতে は-এর বদলে も বসে: 私も学生です = আমিও ছাত্র।',
 'Add か at the end to ask a question. Replace は with も to say “also/too”.',
 [['あなたは学生[がくせい]ですか。','あなたは がくせいですか','আপনি কি ছাত্র?','Are you a student?'],
  ['私[わたし]も学生[がくせい]です。','わたしも がくせいです','আমিও ছাত্র।','I am a student too.']],
 [['これは本ですか ___ 。',['か','も','は','の'],0,'প্রশ্ন করতে শেষে か।'],
  ['“আমিও যাব” — শূন্যস্থানে? わたし ___ いきます।',['も','か','を','へ'],0,'“আমিও” বোঝাতে も।'],
  ['「先生ですか」 মানে?',['আপনি কি শিক্ষক?','আপনি শিক্ষক','শিক্ষকও','শিক্ষকের'],0,'শেষে か থাকায় এটি প্রশ্ন।']]],

['〜の','কার / কিসের (সম্বন্ধ)','Possession with の',
 'দুটি নামের মাঝে の বসালে “কার/কিসের” বোঝায়: 私の本 = আমার বই, 日本語の先生 = জাপানি ভাষার শিক্ষক। প্রথমটা মালিক/ধরন, পরেরটা মূল জিনিস।',
 'の between two nouns shows possession or type: 私の本 = my book.',
 [['これは私[わたし]の本[ほん]です。','これは わたしの ほんです','এটা আমার বই।','This is my book.'],
  ['あの人[ひと]は日本語[にほんご]の先生[せんせい]です。','あのひとは にほんごの せんせいです','ওই ব্যক্তি জাপানি ভাষার শিক্ষক।','That person is a Japanese teacher.']],
 [['わたし ___ かばんです।',['の','は','を','に'],0,'“আমার ব্যাগ” — সম্বন্ধে の।'],
  ['「会社の車」 মানে?',['কোম্পানির গাড়ি','গাড়ির কোম্পানি','কোম্পানি ও গাড়ি','গাড়িতে কোম্পানি'],0,'প্রথমে মালিক, পরে জিনিস।'],
  ['“বন্ধুর বাড়ি” কোনটি?',['友達の家','家友達の','友達は家','友達を家'],0,'友達（ともだち）+ の + 家（いえ）。']]],

['これ・それ・あれ / この〜','এটা, ওটা, সেটা','This / that / that over there',
 'কাছের জিনিস これ, শোনার জিনিসের কাছে থাকলে それ, দুজনের থেকেই দূরে হলে あれ। নামের ঠিক আগে বসালে この・その・あの হয়: この本 = এই বইটা।',
 'これ = this (near me), それ = that (near you), あれ = that over there. Before a noun: この・その・あの.',
 [['これは何[なん]ですか。','これは なんですか','এটা কী?','What is this?'],
  ['あの店[みせ]は安[やす]いです。','あのみせは やすいです','ওই দোকানটা সস্তা।','That shop over there is cheap.']],
 [['দূরের জিনিস দেখিয়ে: ___ は駅です।',['あれ','これ','この','ここ'],0,'দূরের জিনিস = あれ।'],
  ['“এই বইটা” কোনটি?',['この本','これ本','本この','ここ本'],0,'নামের আগে この বসে।'],
  ['「それは何ですか」 মানে?',['ওটা কী?','এটা কী?','কোথায়?','কার?'],0,'それ = তোমার কাছের ওটা।']]],

['〜に 〜があります / います','আছে: জিনিস ও প্রাণী','There is: あります / います',
 'জিনিস থাকলে あります, মানুষ/প্রাণী থাকলে います। জায়গার পরে に বসে: 部屋に机があります = ঘরে টেবিল আছে।',
 'あります for things, います for people and animals. Place + に + thing + が + あります.',
 [['部屋[へや]に机[つくえ]があります。','へやに つくえが あります','ঘরে একটা টেবিল আছে।','There is a desk in the room.'],
  ['公園[こうえん]に子供[こども]がいます。','こうえんに こどもが います','পার্কে বাচ্চারা আছে।','There are children in the park.']],
 [['ねこが ___ 。',['います','あります','です','します'],0,'প্রাণীর জন্য います।'],
  ['へや ___ テレビがあります।',['に','を','へ','と'],0,'জায়গার পরে に।'],
  ['「本があります」 মানে?',['বই আছে','বই পড়ি','বই কিনি','বইটা আমার'],0,'あります = আছে (জিনিস)।']]],

['〜を 〜ます','কাজের বস্তু: を','Object marker を',
 'যে জিনিসের ওপর কাজটা হয়, তার পরে を (উচ্চারণ “ও”) বসে: ご飯を食べます = ভাত খাই। ক্রিয়া সাধারণত বাক্যের একদম শেষে থাকে।',
 'を (read “o”) marks the object of the verb, and the verb comes at the end.',
 [['朝[あさ]、パンを食[た]べます。','あさ、パンを たべます','সকালে রুটি খাই।','I eat bread in the morning.'],
  ['毎日[まいにち]日本語[にほんご]を勉強[べんきょう]します。','まいにち にほんごを べんきょうします','প্রতিদিন জাপানি পড়ি।','I study Japanese every day.']],
 [['みず ___ のみます।',['を','は','に','の'],0,'পানির ওপর কাজ, তাই を।'],
  ['「本を読みます」 মানে?',['বই পড়ি','বই আছে','বইটা বড়','বই কিনেছি'],0,'読みます = পড়ি।'],
  ['“চা খাই/পান করি” কোনটি?',['お茶を飲みます','お茶に飲みます','お茶は飲みますか','お茶の飲みます'],0,'বস্তুর পরে を।']]],

['〜へ / 〜に 行きます','কোথায় যাই, কখন যাই','Direction へ, time/place に',
 'যাওয়ার দিক বোঝাতে জায়গার পরে へ (উচ্চারণ “এ”) বা に বসে। নির্দিষ্ট সময়ের (৭টা, সোমবার) পরেও に বসে: 7時に起きます = ৭টায় উঠি।',
 'へ (read “e”) or に marks direction; に also marks a specific time.',
 [['明日[あした]、東京[とうきょう]へ行[い]きます。','あした、とうきょうへ いきます','আগামীকাল টোকিও যাব।','I will go to Tokyo tomorrow.'],
  ['毎朝[まいあさ]6時[じ]に起[お]きます。','まいあさ ろくじに おきます','প্রতিদিন সকাল ৬টায় উঠি।','I get up at 6 every morning.']],
 [['がっこう ___ いきます।',['へ','を','の','も'],0,'যাওয়ার দিকে へ।'],
  ['9じ ___ ねます।',['に','へ','を','で'],0,'নির্দিষ্ট সময়ে に।'],
  ['「家に帰ります」 মানে?',['বাড়ি ফিরি','বাড়িতে আছি','বাড়ি কিনি','বাড়িটা বড়'],0,'帰ります = ফিরি, গন্তব্যে に।']]],

['〜で','কোথায় কাজ / কী দিয়ে','Place of action & means: で',
 'যে জায়গায় কাজটা হয় সেখানে で: 図書館で勉強します = লাইব্রেরিতে পড়ি। যানবাহন/উপায় বোঝাতেও で: バスで行きます = বাসে যাই।',
 'で marks where an action happens, and also the means (by bus, with chopsticks).',
 [['図書館[としょかん]で本[ほん]を借[か]ります。','としょかんで ほんを かります','লাইব্রেরি থেকে বই ধার নিই।','I borrow books at the library.'],
  ['電車[でんしゃ]で会社[かいしゃ]へ行[い]きます。','でんしゃで かいしゃへ いきます','ট্রেনে করে কোম্পানিতে যাই।','I go to the company by train.']],
 [['レストラン ___ ごはんを たべます।',['で','に','へ','を'],0,'কাজের জায়গায় で।'],
  ['バス ___ いきます।',['で','に','を','は'],0,'যানবাহনে で।'],
  ['「はしで食べます」 মানে?',['চপস্টিক দিয়ে খাই','চপস্টিক খাই','খেতে যাই','খাবারটা মজা'],0,'উপায় বোঝাতে で।']]],

['〜から 〜まで','থেকে … পর্যন্ত','From … to …',
 'শুরু বোঝাতে から (থেকে), শেষ বোঝাতে まで (পর্যন্ত)। সময় ও জায়গা দুটোতেই চলে: 9時から5時まで働きます = ৯টা থেকে ৫টা পর্যন্ত কাজ করি।',
 'から = from, まで = until/to. Works for both time and place.',
 [['仕事[しごと]は9時[じ]から5時[じ]までです。','しごとは くじから ごじまでです','কাজ ৯টা থেকে ৫টা পর্যন্ত।','Work is from 9 to 5.'],
  ['家[いえ]から駅[えき]まで歩[ある]きます。','いえから えきまで あるきます','বাড়ি থেকে স্টেশন পর্যন্ত হাঁটি।','I walk from home to the station.']],
 [['げつようび ___ きんようびまで はたらきます।',['から','まで','に','へ'],0,'শুরুতে から।'],
  ['「3時まで」 মানে?',['৩টা পর্যন্ত','৩টা থেকে','৩টায়','৩ ঘণ্টা'],0,'まで = পর্যন্ত।'],
  ['“ঢাকা থেকে টোকিও” কোনটি?',['ダッカから東京まで','ダッカまで東京から','ダッカに東京を','ダッカへ東京で'],0,'থেকে = から, পর্যন্ত = まで।']]],

['〜と / 〜や','এবং / আরো আছে','Listing: と and や',
 'সবগুলো গুনে বললে と দিয়ে জোড়া হয়: りんごとみかん = আপেল ও কমলা। উদাহরণ হিসেবে কয়েকটা বললে や: りんごやみかんなど = আপেল, কমলা ইত্যাদি। কারো সঙ্গে বোঝাতেও と: 友達と行きます।',
 'と lists everything (and/with); や gives examples (things like …).',
 [['りんごとみかんを買[か]いました。','りんごと みかんを かいました','আপেল ও কমলা কিনেছি।','I bought apples and oranges.'],
  ['週末[しゅうまつ]、友達[ともだち]と映画[えいが]を見[み]ます。','しゅうまつ、ともだちと えいがを みます','সাপ্তাহিক ছুটিতে বন্ধুর সঙ্গে সিনেমা দেখি।','On weekends I watch movies with a friend.']],
 [['パン ___ たまごを かいました।',['と','や','に','へ'],0,'দুটোই গুনে বলায় と।'],
  ['ともだち ___ あそびます।',['と','を','で','の'],0,'কারো সঙ্গে = と।'],
  ['「本やノートなど」 মানে?',['বই, খাতা ইত্যাদি','শুধু বই','বইয়ের খাতা','বই পড়ি'],0,'や…など = ইত্যাদি।']]],

['い形容詞: 〜いです / 〜くない','い-বিশেষণ','い-adjectives',
 'い দিয়ে শেষ হওয়া বিশেষণ সরাসরি です-এর আগে বসে: 大きいです = বড়। না-বাচক করতে い বদলে くない: 大きくないです = বড় নয়। অতীত: 大きかったです = বড় ছিল।',
 'い-adjectives go before です directly. Negative: い → くない. Past: い → かった.',
 [['この部屋[へや]は広[ひろ]いです。','このへやは ひろいです','এই ঘরটা বড়/প্রশস্ত।','This room is spacious.'],
  ['今日[きょう]は寒[さむ]くないです。','きょうは さむくないです','আজ ঠান্ডা নয়।','It is not cold today.']],
 [['この本は ___ です。(おもしろい)',['おもしろい','おもしろくない','おもしろかった','おもしろく'],0,'বর্তমান হ্যাঁ-বাচক: い + です।'],
  ['“দামি নয়” কোনটি? (高い)',['高くないです','高いじゃないです','高くです','高かったです'],0,'い → くない।'],
  ['「昨日は暑かったです」 মানে?',['গতকাল গরম ছিল','আজ গরম','গরম নয়','খুব গরম হবে'],0,'かった = অতীত।']]],

['な形容詞: 〜な / 〜じゃない','な-বিশেষণ','な-adjectives',
 'な-বিশেষণ নামের আগে な নিয়ে বসে: 静かな部屋 = শান্ত ঘর। বাক্য শেষে です: 静かです। না-বাচক: 静かじゃないです = শান্ত নয়।',
 'な-adjectives take な before a noun: 静かな部屋. Negative: じゃないです.',
 [['この町[まち]は静[しず]かです。','このまちは しずかです','এই শহরটা শান্ত।','This town is quiet.'],
  ['彼女[かのじょ]は親切[しんせつ]な人[ひと]です。','かのじょは しんせつな ひとです','তিনি একজন দয়ালু মানুষ।','She is a kind person.']],
 [['べんり ___ へやです।',['な','い','の','に'],0,'নামের আগে な।'],
  ['“সহজ নয়” কোনটি? (簡単)',['簡単じゃないです','簡単くないです','簡単なです','簡単かったです'],0,'な-বিশেষণের না-বাচক じゃない।'],
  ['「有名な店」 মানে?',['বিখ্যাত দোকান','দোকানটা বিখ্যাত নয়','দোকানে যাই','নতুন দোকান'],0,'有名な + 店 = বিখ্যাত দোকান।']]],

['〜ます / 〜ません / 〜ました','ক্রিয়ার ভদ্র রূপ','Polite verb forms',
 'ভদ্র বর্তমান/ভবিষ্যৎ ます, না-বাচক ません, অতীত ました, অতীত না-বাচক ませんでした। যেমন 行きます・行きません・行きました・行きませんでした।',
 'ます = polite present/future, ません = negative, ました = past, ませんでした = past negative.',
 [['昨日[きのう]、映画[えいが]を見[み]ました。','きのう、えいがを みました','গতকাল সিনেমা দেখেছি।','I watched a movie yesterday.'],
  ['今日[きょう]は酒[さけ]を飲[の]みません。','きょうは さけを のみません','আজ মদ খাব না।','I will not drink alcohol today.']],
 [['きのう、がっこうへ ___ 。',['行きました','行きます','行きません','行く'],0,'গতকাল = অতীত ました।'],
  ['“খাইনি” কোনটি?',['食べませんでした','食べます','食べません','食べました'],0,'অতীত না-বাচক ませんでした।'],
  ['「買いません」 মানে?',['কিনব না','কিনেছি','কিনি','কিনতে চাই'],0,'ません = না-বাচক।']]],

['〜たいです','করতে চাই','Want to do: たい',
 'ক্রিয়ার ます বাদ দিয়ে たい যোগ করলে “করতে চাই”: 食べたいです = খেতে চাই। বস্তুর পরে を-এর বদলে が-ও চলে: 水が飲みたいです।',
 'Drop ます and add たい to say “want to do”: 食べたいです = I want to eat.',
 [['日本[にほん]へ行[い]きたいです。','にほんへ いきたいです','জাপানে যেতে চাই।','I want to go to Japan.'],
  ['冷[つめ]たい水[みず]が飲[の]みたいです。','つめたい みずが のみたいです','ঠান্ডা পানি খেতে চাই।','I want to drink cold water.']],
 [['すしを たべ ___ です।',['たい','ます','ません','ました'],0,'“খেতে চাই” = 食べたい।'],
  ['“ঘুমাতে চাই” কোনটি?',['寝たいです','寝ますです','寝たいます','寝くないです'],0,'寝ます → 寝たいです।'],
  ['「買いたいです」 মানে?',['কিনতে চাই','কিনেছি','কিনব না','কিনতে পারি'],0,'たい = চাই।']]],

['〜てください','অনুরোধ: দয়া করে করুন','Please do: て + ください',
 'ক্রিয়ার て-রূপের পরে ください বসালে ভদ্র অনুরোধ হয়: 座ってください = বসুন। て-রূপ: 書きます→書いて, 飲みます→飲んで, 行きます→行って, します→して, 来ます→来て।',
 'て-form + ください makes a polite request: 座ってください = please sit down.',
 [['ここに名前[なまえ]を書[か]いてください。','ここに なまえを かいてください','এখানে নাম লিখুন।','Please write your name here.'],
  ['少[すこ]し待[ま]ってください。','すこし まってください','একটু অপেক্ষা করুন।','Please wait a moment.']],
 [['ドアを あけ ___ ください।',['て','ます','たい','ない'],0,'অনুরোধে て + ください।'],
  ['飲みます-এর て-রূপ?',['飲んで','飲いて','飲って','飲して'],0,'み・び・に → んで।'],
  ['「見てください」 মানে?',['দেখুন','দেখতে চাই','দেখেছি','দেখবেন না'],0,'て + ください = অনুরোধ।']]],

['〜ています','করছি / হয়ে আছে','Ongoing action / state: ています',
 'て-রূপ + います মানে কাজটা এখন চলছে: 雨が降っています = বৃষ্টি হচ্ছে। আবার অবস্থা বোঝাতেও: 結婚しています = বিবাহিত।',
 'て-form + います = action in progress, or a continuing state.',
 [['今[いま]、雨[あめ]が降[ふ]っています。','いま、あめが ふっています','এখন বৃষ্টি হচ্ছে।','It is raining now.'],
  ['兄[あに]は東京[とうきょう]に住[す]んでいます。','あには とうきょうに すんでいます','বড় ভাই টোকিওতে থাকে।','My older brother lives in Tokyo.']],
 [['いま、べんきょうし ___ います।',['て','ます','たい','ない'],0,'চলমান কাজে ています।'],
  ['“কাজ করছি” কোনটি?',['働いています','働きますです','働きたいです','働きません'],0,'働きます → 働いて + います।'],
  ['「知っています」 মানে?',['জানি','জানতে চাই','জানতাম না','জানাব'],0,'অবস্থা: জেনে আছি = জানি।']]],

['〜てもいいです / 〜てはいけません','অনুমতি ও নিষেধ','Permission & prohibition',
 'て-রূপ + もいいです = করলেও চলবে/অনুমতি আছে। てはいけません = করা যাবে না/নিষেধ। অনুমতি চাইতে: 写真を撮ってもいいですか = ছবি তুলতে পারি?',
 'てもいいです = may do; てはいけません = must not do.',
 [['ここで写真[しゃしん]を撮[と]ってもいいですか。','ここで しゃしんを とってもいいですか','এখানে ছবি তুলতে পারি?','May I take a photo here?'],
  ['ここでタバコを吸[す]ってはいけません。','ここで タバコを すってはいけません','এখানে সিগারেট খাওয়া যাবে না।','You must not smoke here.']],
 [['すわっ ___ もいいですか।',['て','ます','たい','ない'],0,'অনুমতি চাইতে てもいいですか।'],
  ['“ঢোকা যাবে না” কোনটি?',['入ってはいけません','入ってもいいです','入りたいです','入ります'],0,'নিষেধে てはいけません।'],
  ['「帰ってもいいです」 মানে?',['বাড়ি যেতে পারেন','বাড়ি যাবেন না','বাড়ি যেতে চাই','বাড়ি গেছি'],0,'てもいい = অনুমতি।']]],

['〜ないでください / 〜なければなりません','করবেন না / করতেই হবে','Please don’t / must do',
 'ない-রূপ + でください = করবেন না: 触らないでください = ছোঁবেন না। আর なければなりません = করতেই হবে: 薬を飲まなければなりません = ওষুধ খেতেই হবে।',
 'ないでください = please don’t; なければなりません = must do.',
 [['危[あぶ]ないですから、触[さわ]らないでください。','あぶないですから、さわらないでください','বিপজ্জনক, ছোঁবেন না।','It is dangerous, please do not touch it.'],
  ['明日[あした]早[はや]く起[お]きなければなりません。','あした はやく おきなければなりません','আগামীকাল তাড়াতাড়ি উঠতেই হবে।','I must get up early tomorrow.']],
 [['ここに くるまを とめ ___ でください।',['ない','て','ます','たい'],0,'“রাখবেন না” = 止めないでください।'],
  ['“যেতেই হবে” কোনটি?',['行かなければなりません','行ってもいいです','行きたいです','行かないでください'],0,'なければなりません = করতেই হবে।'],
  ['「忘れないでください」 মানে?',['ভুলবেন না','ভুলে গেছি','ভুলতে চাই','ভুল হলেও চলবে'],0,'ないでください = করবেন না।']]],

['〜ことができます','পারি / করা যায়','Can do: ことができる',
 'ক্রিয়ার অভিধান-রূপ (辞書形) + ことができます মানে “করতে পারি”: 日本語を話すことができます = জাপানি বলতে পারি। সংক্ষেপে সম্ভাব্য-রূপও হয়: 話せます।',
 'Dictionary form + ことができます = can do something.',
 [['私[わたし]は泳[およ]ぐことができます。','わたしは およぐことが できます','আমি সাঁতার কাটতে পারি।','I can swim.'],
  ['ここでカードを使[つか]うことができます。','ここで カードを つかうことが できます','এখানে কার্ড ব্যবহার করা যায়।','You can use a card here.']],
 [['にほんごを はなす ___ ができます।',['こと','もの','ため','とき'],0,'辞書形 + ことができます।'],
  ['“গাড়ি চালাতে পারি” কোনটি?',['車を運転することができます','車を運転したいです','車を運転してください','車を運転しています'],0,'できる = পারি।'],
  ['「読むことができません」 মানে?',['পড়তে পারি না','পড়তে চাই না','পড়বেন না','পড়েছি'],0,'できません = পারি না।']]],

['〜たことがあります','অভিজ্ঞতা: কখনো করেছি','Experience: たことがあります',
 'অতীত সাধারণ রূপ (た-রূপ) + ことがあります মানে জীবনে কখনো সেই অভিজ্ঞতা হয়েছে: 富士山に登ったことがあります = ফুজি পাহাড়ে উঠেছি (কখনো)।',
 'た-form + ことがあります = have done something before (experience).',
 [['日本[にほん]の寿司[すし]を食[た]べたことがあります。','にほんの すしを たべたことが あります','জাপানি সুশি কখনো খেয়েছি।','I have eaten Japanese sushi before.'],
  ['飛行機[ひこうき]に乗[の]ったことがありません。','ひこうきに のったことが ありません','কখনো বিমানে চড়িনি।','I have never been on a plane.']],
 [['うみに いっ ___ ことがあります।',['た','て','ます','ない'],0,'অভিজ্ঞতায় たことがあります।'],
  ['“কখনো দেখিনি” কোনটি?',['見たことがありません','見たいです','見ています','見てください'],0,'たことがありません = কখনো করিনি।'],
  ['「行ったことがあります」 মানে?',['কখনো গেছি','যেতে চাই','যাচ্ছি','যাবেন না'],0,'অভিজ্ঞতা বোঝায়।']]],

['〜より 〜のほうが','তুলনা: চেয়ে বেশি','Comparison: より / ほうが',
 'দুটো জিনিসের তুলনায়: AよりBのほうが〜 = A-এর চেয়ে B বেশি ~। যেমন バスより電車のほうが速いです = বাসের চেয়ে ট্রেন দ্রুত।',
 'AよりBのほうが… = B is more … than A.',
 [['夏[なつ]より冬[ふゆ]のほうが好[す]きです。','なつより ふゆのほうが すきです','গ্রীষ্মের চেয়ে শীত বেশি পছন্দ।','I like winter more than summer.'],
  ['この店[みせ]はあの店[みせ]より安[やす]いです。','このみせは あのみせより やすいです','এই দোকান ওই দোকানের চেয়ে সস্তা।','This shop is cheaper than that one.']],
 [['でんしゃは バス ___ はやいです।',['より','から','まで','ほど'],0,'তুলনায় より।'],
  ['“মাংসের চেয়ে মাছ পছন্দ” কোনটি?',['肉より魚のほうが好きです','魚より肉のほうが好きです','肉と魚が好きです','肉も魚も好きです'],0,'পছন্দেরটা ほうが-এর আগে।'],
  ['「兄より背が高いです」 মানে?',['ভাইয়ের চেয়ে লম্বা','ভাইয়ের মতো লম্বা','ভাই লম্বা নয়','সবচেয়ে লম্বা'],0,'より = চেয়ে।']]],

['〜でいちばん','সবচেয়ে বেশি','Superlative: いちばん',
 'একটা দলের মধ্যে সবচেয়ে বোঝাতে দলের পরে で, তারপর いちばん: クラスでいちばん背が高いです = ক্লাসে সবচেয়ে লম্বা। প্রশ্নে どれ/だれ/どこ + がいちばん〜ですか।',
 'Group + で + いちばん + adjective = the most … in the group.',
 [['果物[くだもの]でりんごがいちばん好[す]きです。','くだもので りんごが いちばん すきです','ফলের মধ্যে আপেল সবচেয়ে পছন্দ।','I like apples the most among fruits.'],
  ['この町[まち]でいちばん高[たか]い建物[たてもの]です。','このまちで いちばん たかい たてものです','এই শহরের সবচেয়ে উঁচু ভবন।','It is the tallest building in this town.']],
 [['クラス ___ いちばん はやいです।',['で','に','を','へ'],0,'দলের পরে で।'],
  ['“সবচেয়ে সস্তা” কোনটি?',['いちばん安いです','もっと安いです','安くないです','安かったです'],0,'いちばん = সবচেয়ে।'],
  ['「どれがいちばんおいしいですか」 মানে?',['কোনটা সবচেয়ে মজা?','কোনটা সস্তা?','কয়টা আছে?','কোথায় আছে?'],0,'どれ = কোনটা, いちばん = সবচেয়ে।']]],

['〜ましょう / 〜ませんか','চলুন করি / করবেন কি?','Let’s / shall we?',
 'ましょう = চলুন করি (নিজের প্রস্তাব): 休みましょう = চলুন বিশ্রাম নিই। ませんか = করবেন কি? (ভদ্র আমন্ত্রণ): 一緒に食べませんか = একসঙ্গে খাবেন?',
 'ましょう = let’s do; ませんか = won’t you / shall we (polite invitation).',
 [['疲[つか]れましたね。少[すこ]し休[やす]みましょう。','つかれましたね。すこし やすみましょう','ক্লান্ত হয়ে গেছেন। একটু বিশ্রাম নিই চলুন।','You look tired. Let’s rest a little.'],
  ['週末[しゅうまつ]、一緒[いっしょ]にサッカーをしませんか。','しゅうまつ、いっしょに サッカーを しませんか','সাপ্তাহিক ছুটিতে একসঙ্গে ফুটবল খেলবেন?','Shall we play soccer together this weekend?']],
 [['いっしょに いき ___ 。(চলুন যাই)',['ましょう','ませんか','たいです','てください'],0,'“চলুন” = ましょう।'],
  ['ভদ্র আমন্ত্রণ কোনটি?',['お茶を飲みませんか','お茶を飲みましょうか','お茶を飲みたいです','お茶を飲んでください'],0,'ませんか = করবেন কি?'],
  ['「始めましょう」 মানে?',['চলুন শুরু করি','শুরু করবেন না','শুরু করেছি','শুরু করতে চাই'],0,'ましょう = চলুন।']]],

['〜から (কারণ) / 〜けど','কারণ ও কিন্তু','Because から, but けど',
 'কারণ বলতে বাক্যের শেষে から: 忙しいですから、行きません = ব্যস্ত, তাই যাব না। আর “কিন্তু” বোঝাতে けど: 高いけど、おいしいです = দামি, কিন্তু মজা।',
 'から at the end of a clause gives the reason; けど means “but”.',
 [['雨[あめ]ですから、家[いえ]にいます。','あめですから、いえに います','বৃষ্টি হচ্ছে, তাই বাড়িতে আছি।','Because it is raining, I am at home.'],
  ['この部屋[へや]は狭[せま]いけど、きれいです。','このへやは せまいけど、きれいです','এই ঘরটা ছোট, কিন্তু পরিষ্কার।','This room is small but clean.']],
 [['あついです ___ 、まどを あけます।',['から','けど','まで','より'],0,'কারণে から।'],
  ['“দামি কিন্তু ভালো” কোনটি?',['高いけど、いいです','高いから、いいです','高いまで、いいです','高いより、いいです'],0,'“কিন্তু” = けど।'],
  ['「忙しいですから」 মানে?',['ব্যস্ত বলে/তাই','ব্যস্ত কিন্তু','ব্যস্ত ছিলাম','ব্যস্ত হতে চাই'],0,'から = কারণ।']]],
];

function grammarProgress(){
  const done=st().grammar.done;
  return GRAMMAR_LESSONS.filter((_,i)=>done[i]!=null).length;
}
function vGrammar(){
  const v=viewEl();if(!v)return;
  injectStyle();
  const total=GRAMMAR_LESSONS.length,doneN=grammarProgress();
  const pct=Math.round(doneN*100/total);
  const next=GRAMMAR_LESSONS.findIndex((_,i)=>st().grammar.done[i]==null);
  v.innerHTML=banners()+`<div class="mf2" id="mf2-root">
    <h1>📘 ${E(T('ব্যাকরণ ধাপে ধাপে','Grammar step by step','文法ステップ'))} <span class="chip">N5</span></h1>
    <p class="sub">${E(T('একটা একটা করে শিখুন: নিয়ম, বাংলা ব্যাখ্যা, উদাহরণ, তারপর ৩ প্রশ্নের কুইজ।',
      'Learn one by one: pattern, explanation, examples, then a 3-question quiz.',
      '文型・説明・例文・3問クイズの順に学びましょう。'))}</p>
    <div class="mf2-card"><div class="row sb"><h2 style="margin:0">✅ ${bnN(doneN)} / ${bnN(total)} ${E(T('পাঠ শেষ','lessons done','レッスン完了'))}</h2><span class="chip">${bnN(pct)}%</span></div>
      <div class="mf2-bar"><i style="width:${pct}%"></i></div>
      ${next>=0?`<a href="#grammar-${next+1}"><button class="b-p w100" style="margin-top:14px;min-height:54px;font-size:16.5px">▶ ${E(T('পরের পাঠ','Next lesson','次のレッスン'))} ${bnN(next+1)}: ${E(GRAMMAR_LESSONS[next][0])}</button></a>`
        :`<p style="text-align:center;font-weight:900;margin:14px 0 0">🏆 ${E(T('সব পাঠ শেষ! অভিনন্দন!','All lessons done! Congratulations!','全レッスン完了！'))}</p>`}
    </div>
    ${GRAMMAR_LESSONS.map((l,i)=>{
      const score=st().grammar.done[i],done=score!=null;
      return `<div class="mf2-row ${done?'done':''}">
        <input type="checkbox" data-gdone="${i}" ${done?'checked':''}
          aria-label="${E(T('পাঠ শেষ','Lesson done','完了'))} ${i+1}">
        <a href="#grammar-${i+1}">
          <span class="mf2-num">${done?'✓':bnN(i+1)}</span>
          <span class="grow"><b style="display:block;font-size:16.5px">${E(l[0])}</b>
          <span class="mut">${E(gloss()===0?l[1]:l[2])}${done?' · 🎯 '+bnN(score)+'%':''}</span></span>
          <span class="chip">▶</span></a></div>`;
    }).join('')}
    <p class="mut" style="margin-top:16px">🎓 ${E(T('শব্দ আর কাঞ্জিসহ পুরো কোর্স চাইলে','For the full course with words and kanji','単語・漢字つきコースは'))}
      <a href="#course" style="font-weight:900;color:#C2477A">#course</a></p></div>`;
  v.querySelectorAll('[data-gdone]').forEach(cb=>cb.onchange=()=>{
    const i=+cb.dataset.gdone;
    if(cb.checked){if(st().grammar.done[i]==null){st().grammar.done[i]=100;xp(10);
      note('✅ '+T('পাঠ শেষ! +10 XP','Lesson done! +10 XP','完了！+10 XP'))}}
    else delete st().grammar.done[i];
    save();vGrammar();
  });
  window.scrollTo(0,0);
}

function vGrammarLesson(n){ /* n is 1-based */
  const v=viewEl();if(!v)return;
  injectStyle();
  const l=GRAMMAR_LESSONS[n-1];if(!l){location.hash='#grammar';return}
  const g=gloss(),best=st().grammar.done[n-1];
  v.innerHTML=banners()+`<div class="mf2" id="mf2-root">
    <p style="margin:14px 0 0"><a href="#grammar" class="mut" style="font-weight:800;text-decoration:none">‹ ${E(T('সব ব্যাকরণ পাঠ','All grammar lessons','文法レッスン一覧'))}</a></p>
    <h1>📘 ${E(T('পাঠ','Lesson','レッスン'))} ${bnN(n)} / ${bnN(GRAMMAR_LESSONS.length)}${best!=null?' ✅':''}</h1>
    <div class="mf2-bar"><i style="width:${Math.round(n*100/GRAMMAR_LESSONS.length)}%"></i></div>
    <div class="mf2-card">
      <div class="mf2-pat">${E(l[0])}</div>
      <h2>${E(g===0?l[1]:l[2])}</h2>
      <p style="line-height:1.85;margin:6px 0 0">${E(g===0?l[3]:l[4])}</p>
      ${g===0?`<p class="mut" style="line-height:1.7;margin:8px 0 0">${E(l[4])}</p>`:''}
    </div>
    <h3 class="mf2-unit">💬 ${E(T('উদাহরণ','Examples','例文'))}</h3>
    ${l[5].map(ex=>`<div class="mf2-card"><div class="row" style="align-items:flex-start">
        <div class="grow"><div class="mf2-ex">${ruby(ex[0])}</div>
        <div class="mf2-rd">${E(ex[1])}</div>
        <div style="font-weight:700;margin-top:4px">${E(g===0?ex[2]:ex[3])}</div>
        ${g===0?`<div class="mut">${E(ex[3])}</div>`:''}</div>
        ${sayBtn(ex[0])}</div></div>`).join('')}
    <h3 class="mf2-unit">✏️ ${E(T('কুইজ — ৩টি প্রশ্ন','Quiz — 3 questions','クイズ（3問）'))}${best!=null?' <small class="mut">· 🎯 '+E(T('সেরা','Best','最高'))+' '+bnN(best)+'%</small>':''}</h3>
    <div id="mf2-gquiz"></div>
    <div class="row" style="justify-content:center;margin-top:16px">
      ${n>1?`<a href="#grammar-${n-1}"><button>‹ ${E(T('আগের পাঠ','Previous','前へ'))}</button></a>`:''}
      <a href="#grammar"><button>${E(T('তালিকা','List','一覧'))}</button></a>
      ${n<GRAMMAR_LESSONS.length?`<a href="#grammar-${n+1}"><button class="b-p">${E(T('পরের পাঠ','Next lesson','次のレッスン'))} ›</button></a>`
        :`<a href="#course"><button class="b-p">🎓 ${E(T('এবার কোর্স','Now the course','コースへ'))} ›</button></a>`}
    </div></div>`;
  const qs=l[6].map(q=>({q:E(q[0]),opts:q[1],ans:q[2],why:q[3]}));
  runQuiz(document.getElementById('mf2-gquiz'),qs,(ok,total)=>{
    const p=Math.round(ok*100/total),prev=st().grammar.done[n-1];
    if(prev==null){st().grammar.done[n-1]=p;xp(15);
      note('🎉 '+T('পাঠ শেষ! +15 XP','Lesson complete! +15 XP','レッスン完了！+15 XP'))}
    else if(p>prev){st().grammar.done[n-1]=p;xp(5);note('🎯 +5 XP')}
    save();
  });
  window.scrollTo(0,0);
}

/* ================================================================
   Routing: main route() sends unknown hashes home, so intercept
   after it (this script loads later; render on a 0ms timeout and
   re-check the hash). Also covers first load / login landing here.
   ================================================================ */
function mf2Route(){
  const h=location.hash||'';
  let m;
  if(h==='#course')vCourse();
  else if(m=h.match(/^#course-(N5|N4)-(\d+)$/))vCourseLesson(m[1],+m[2]);
  else if(h==='#grammar')vGrammar();
  else if(m=h.match(/^#grammar-(\d+)$/))vGrammarLesson(+m[1]);
  else if(h==='#plus')injectPlusCards();
}
const isOurs=()=>/^#(course|grammar)(-|$)/.test(location.hash||'');
window.addEventListener('hashchange',()=>{
  setTimeout(mf2Route,0);setTimeout(mf2Route,250);
});
/* first load: main render() finishes async after i18n fetch */
[0,300,800,1600,3000].forEach(ms=>setTimeout(()=>{
  if((isOurs()||location.hash==='#plus')&&viewEl()&&
     !document.getElementById('mf2-root')&&!document.getElementById('mf2-plus-cards'))
    mf2Route();
},ms));

/* ---------- #plus page cards (inject if absent) ---------- */
function injectPlusCards(){
  if(location.hash!=='#plus')return;
  const v=viewEl();if(!v||document.getElementById('mf2-plus-cards'))return;
  if(!v.querySelector('h1'))return; /* plus page not rendered yet */
  injectStyle();
  const wrap=document.createElement('div');wrap.id='mf2-plus-cards';
  const card=(href,ic,title,sub)=>`<a class="card cont" href="${href}" style="border:2px solid #C2477A">
    <span style="font-size:34px">${ic}</span>
    <span class="grow"><b style="display:block;font-size:17px">${E(title)}</b>
    <span class="mut">${E(sub)}</span></span><span class="chip">▶</span></a>`;
  wrap.innerHTML=
    card('#course','🎓',T('JLPT N5/N4 কোর্স','JLPT N5/N4 course','JLPT N5/N4コース'),
      T('ধাপে ধাপে পাঠ: শব্দ + ব্যাকরণ + কাঞ্জি + কুইজ','Step-by-step: words + grammar + kanji + quiz','単語＋文法＋漢字＋クイズ'))+
    card('#grammar','📘',T('ব্যাকরণ ধাপে ধাপে (N5)','Grammar step by step (N5)','文法ステップ（N5）'),
      bnN(GRAMMAR_LESSONS.length)+' '+T('টা পাঠ · বাংলা ব্যাখ্যা · উদাহরণ · কুইজ','lessons · explanations · examples · quiz','レッスン・例文・クイズ'));
  const sub=v.querySelector('p.sub');
  if(sub&&sub.parentNode===v)sub.after(wrap);else v.appendChild(wrap);
}
/* the plus page (and shell) re-render often: watch and re-inject */
let mf2Tick=false;
new MutationObserver(()=>{
  if(mf2Tick)return;mf2Tick=true;
  requestAnimationFrame(()=>{mf2Tick=false;
    if(location.hash==='#plus')injectPlusCards();
    else if(isOurs()&&viewEl()&&!document.getElementById('mf2-root')&&
            viewEl().querySelector('h1'))mf2Route();
  });
}).observe(document.documentElement,{childList:true,subtree:true});
})();
