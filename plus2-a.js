/* ManabiFly plus2-a.js — extra frontend features (loads AFTER the main script).
   Routes: #aichat (AI speaking chat), #kanjiwrite (kanji writing practice),
           #report (student progress report), #refer2 (invite friends).
   Also injects entry cards into the #plus page.
   Uses main-script globals: view, A, esc, toast, api, S, saveS, addXP, ME,
   isAdmin, say (TTS), ls. Optional if present: canDL, topBanners, plusCard,
   errMsg, lvOf. All learning content here is original. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const banners=()=>{try{return typeof topBanners==='function'?topBanners():''}catch(e){return ''}};
const err2=e=>{try{if(typeof errMsg==='function')return errMsg(e)}catch(_){}return '⚠️ '+A('সমস্যা হয়েছে, আবার চেষ্টা করুন','Something went wrong, please try again','エラーが発生しました')};
const canDL2=()=>{try{if(typeof canDL==='function')return !!canDL()}catch(e){}return !!ME&&(isAdmin()||!!ME.dl_ok)};
const lv2=xp=>{try{if(typeof lvOf==='function')return lvOf(xp)}catch(e){}return Math.floor(Math.sqrt((xp||0)/120))+1};
const head=(ic,bn,en,ja,sub)=>banners()+'<h1>'+ic+' '+esc(A(bn,en,ja))+'</h1>'
  +(sub?'<p class="sub">'+esc(sub)+'</p>':'')
  +'<p style="margin:2px 0 0"><a href="#plus" class="mut">‹ '+esc(A('নতুন সুবিধা','New features','新機能'))+'</a></p>';
const jpOnly=s=>String(s||'').split('\n').filter(l=>!/^\s*🇧🇩/.test(l)).join(' ')
  .replace(/✏️/g,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim().slice(0,300);
const mdLite=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/\n/g,'<br>');

/* print rules for #report (only reachable with download permission) */
if(!$('p2style')){const st=document.createElement('style');st.id='p2style';
  st.textContent='@media print{.tab,.p2-noprint{display:none!important}body{background:#fff!important}}';
  document.head.appendChild(st)}

/* ================================================================
   #aichat — AI speaking conversation (POST /api/tutor via api())
   ================================================================ */
const SCEN=[
 {id:'daily',ic:'☕',bn:'রোজকার আড্ডা',en:'Daily chat',ja:'日常会話',
  open:'こんにちは！今日はどんな一日でしたか。',
  role:'a friendly Japanese friend chatting about everyday life'},
 {id:'konbini',ic:'🏪',bn:'কনবিনিতে কেনাকাটা',en:'At the convenience store',ja:'コンビニ',
  open:'いらっしゃいませ！何をお探しですか。',
  role:'a convenience-store clerk in Japan helping a customer'},
 {id:'work',ic:'🏭',bn:'কর্মক্ষেত্রে বসের সাথে',en:'Talking with your boss',ja:'職場の上司',
  open:'おはようございます。今日の仕事はどうですか。',
  role:'a kind Japanese workplace supervisor talking with a trainee employee'},
 {id:'hospital',ic:'🏥',bn:'হাসপাতালে ডাক্তারকে',en:'At the hospital',ja:'病院',
  open:'こんにちは。今日はどうしましたか。',
  role:'a doctor at a clinic in Japan asking about symptoms'},
 {id:'interview',ic:'💼',bn:'চাকরির ইন্টারভিউ',en:'Job interview',ja:'面接',
  open:'はじめまして。まず、自己紹介をお願いします。',
  role:'a Japanese job interviewer interviewing a foreign applicant'},
 {id:'kaigo',ic:'🧑‍⚕️',bn:'কাইগো: প্রবীণের সাথে',en:'Kaigo: with an elderly resident',ja:'介護の会話',
  open:'おはようございます。よく眠れましたか。',
  role:'an elderly care-home resident in Japan; the student is the caregiver'}
];
function vAiChat(){
  let st=ls.get('ng_aichat2',null);
  if(!st||!SCEN.some(s=>s.id===st.sc))st={sc:'daily',hist:[],bn:true,say:true};
  const scen=()=>SCEN.find(s=>s.id===st.sc)||SCEN[0];
  const save=()=>ls.set('ng_aichat2',{sc:st.sc,hist:st.hist.slice(-40),bn:st.bn,say:st.say});
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  view.innerHTML=head('🗣️','AI-এর সাথে জাপানি বলুন','Speak Japanese with AI','AI会話練習',
    A('দৃশ্য বেছে নিন, মুখে বা লিখে জাপানি বলুন — AI উত্তর দেবে, ভুল থাকলে শুধরে দেবে',
      'Pick a scene and speak or type in Japanese — the AI replies and corrects your mistakes',
      '場面を選んで日本語で話そう。AIが返事と訂正をします'))
   +'<div class="row" style="flex-wrap:wrap;margin-top:10px">'
   +SCEN.map(s=>'<button class="sm'+(s.id===st.sc?' b-p':'')+'" data-sc="'+s.id+'">'+s.ic+' '+esc(A(s.bn,s.en,s.ja))+'</button>').join('')
   +'</div>'
   +'<div class="card"><div id="aclog" style="max-height:50vh;overflow:auto;padding:2px"></div>'
   +'<div class="row" style="margin-top:10px;flex-wrap:nowrap;align-items:flex-end">'
   +(SR?'<button id="acmic" title="🎤" style="min-height:52px;min-width:54px;font-size:20px">🎤</button>':'')
   +'<textarea id="acin" rows="2" style="min-height:52px" placeholder="'+esc(A('জাপানিতে লিখুন… অথবা 🎤 চাপ দিয়ে বলুন','Type in Japanese… or tap 🎤 and speak','日本語で入力…'))+'"></textarea>'
   +'<button class="b-p" id="acgo" style="min-height:52px">'+esc(A('পাঠান','Send','送信'))+'</button></div>'
   +'<div class="row" style="margin-top:10px;flex-wrap:wrap">'
   +'<button class="sm" id="acbn">'+(st.bn?'🇧🇩 '+esc(A('বাংলা সাহায্য: চালু','Bengali help: ON','ベンガル語ヘルプ: ON')):'🇧🇩 '+esc(A('বাংলা সাহায্য: বন্ধ','Bengali help: OFF','ベンガル語ヘルプ: OFF')))+'</button>'
   +'<button class="sm" id="acsay">'+(st.say?'🔊 '+esc(A('উত্তর শোনা: চালু','Auto-listen: ON','自動再生: ON')):'🔇 '+esc(A('উত্তর শোনা: বন্ধ','Auto-listen: OFF','自動再生: OFF')))+'</button>'
   +'<button class="sm" id="acclr">↻ '+esc(A('নতুন করে শুরু','Restart','最初から'))+'</button></div>'
   +(SR?'':'<p class="mut">⚠️ '+esc(A('এই ব্রাউজারে কথা চেনার সুবিধা নেই — Chrome/Safari-তে 🎤 দিয়ে বলতে পারবেন। লিখেও অনুশীলন করা যাবে।',
      'Voice input is not available in this browser — use Chrome/Safari for 🎤. Typing works everywhere.',
      'このブラウザでは音声入力が使えません'))+'</p>')
   +'</div>';
  const log=$('aclog');
  const bubble=m=>{
    const mine=m.role==='user';
    return '<div style="display:flex;justify-content:'+(mine?'flex-end':'flex-start')+';margin:8px 0">'
      +'<div style="max-width:88%;padding:10px 13px;border-radius:16px;line-height:1.75;font-size:16px;'
      +(mine?'background:var(--f2);color:#fff':'background:var(--sf2);border:1px solid var(--line)')
      +'">'+mdLite(m.content)
      +(!mine?'<div><button class="say" data-tts="'+esc(jpOnly(m.content))+'">🔊 '+esc(A('শুনুন','Listen','聞く'))+'</button></div>':'')
      +'</div></div>';
  };
  const draw=()=>{
    const msgs=[{role:'assistant',content:scen().open}].concat(st.hist);
    log.innerHTML=msgs.map(bubble).join('');
    log.scrollTop=log.scrollHeight;
    log.querySelectorAll('[data-tts]').forEach(b=>b.onclick=()=>say(b.dataset.tts));
  };
  const instruction=()=>{
    const lv=((S.mock||[]).slice(-1)[0]||{}).lv||'N5';
    return 'You are a Japanese speaking-practice partner for a Bengali-speaking learner (about JLPT '+lv+' level). '
      +'Your role: '+scen().role+'. The conversation has already started with your opening line. Rules: '
      +'(1) Reply mainly in simple, natural Japanese with short sentences and easy words; stay in your role and end with one easy question so the student keeps talking. '
      +'(2) If the student\'s last Japanese sentence has a mistake, FIRST write one short correction line starting with ✏️ showing the correct Japanese sentence, then continue in role. If there is no mistake, do not add a correction line. '
      +(st.bn
        ?'(3) After your Japanese, add ONE short Bengali help line starting with 🇧🇩 that explains the meaning of your reply in Bengali. '
        :'(3) Use Japanese only — no Bengali, no English. ')
      +'Keep the whole reply under 120 words.';
  };
  let busy=false;
  const send=async q=>{
    q=(q||'').trim();if(!q||busy)return;busy=true;
    st.hist.push({role:'user',content:q});save();draw();
    $('acin').value='';
    const go=$('acgo');go.disabled=true;go.textContent='…';
    const payload=[{role:'user',content:instruction()},
                   {role:'assistant',content:scen().open}]
                   .concat(st.hist.slice(-14));
    try{
      const j=await api('/tutor',{method:'POST',body:{messages:payload,ctx:{
        lang:(typeof LANG!=='undefined'?LANG:'bn'),
        level:((S.mock||[]).slice(-1).map(m=>m.lv+' '+m.p+'%')[0]||''),
        weak:Object.entries(S.wrong||{}).sort((a,b)=>b[1]-a[1]).slice(0,10).map(x=>x[0]).join('、'),
        xp:S.xp||0,mode:'speaking',scenario:st.sc,instruction:instruction()}}});
      const ans=(j&&j.reply)||'';
      if(!ans)throw new Error('empty');
      st.hist.push({role:'assistant',content:ans});save();draw();
      addXP(3);saveS();
      if(st.say)say(jpOnly(ans));
    }catch(e){
      st.hist.push({role:'assistant',content:err2(e)});save();draw();
    }
    busy=false;const g2=$('acgo');if(g2){g2.disabled=false;g2.textContent=A('পাঠান','Send','送信')}
  };
  view.querySelectorAll('[data-sc]').forEach(b=>b.onclick=()=>{
    if(st.sc!==b.dataset.sc){st.sc=b.dataset.sc;st.hist=[];save()}
    vAiChat();
  });
  $('acgo').onclick=()=>send($('acin').value);
  $('acin').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send($('acin').value)}};
  $('acbn').onclick=()=>{st.bn=!st.bn;save();vAiChat()};
  $('acsay').onclick=()=>{st.say=!st.say;save();vAiChat()};
  $('acclr').onclick=()=>{st.hist=[];save();draw();toast('↻')};
  const mic=$('acmic');
  if(mic&&SR)mic.onclick=()=>{
    const r=new SR();r.lang='ja-JP';r.interimResults=true;r.maxAlternatives=1;
    mic.textContent='🔴';mic.disabled=true;
    let finalTxt='';
    r.onresult=e=>{
      let interim='';
      for(const res of e.results){if(res.isFinal)finalTxt+=res[0].transcript;else interim+=res[0].transcript}
      $('acin').value=finalTxt||interim;
    };
    r.onerror=e=>{toast('⚠️ '+(e.error||'mic'))};
    r.onend=()=>{
      const m=$('acmic');if(m){m.textContent='🎤';m.disabled=false}
      if(finalTxt.trim())send(finalTxt);
    };
    try{r.start()}catch(e){mic.textContent='🎤';mic.disabled=false;toast('⚠️ 🎤')}
  };
  draw();
}

/* ================================================================
   #kanjiwrite — draw N5 kanji on canvas, stroke-order hints,
   coverage-heuristic check, progress in localStorage (ng_kw)
   ================================================================ */
const KANJI=[
 ['日','ニチ・ジツ','ひ','সূর্য / দিন','sun / day',4,'① বাম খাড়া দাগ ② ওপরের আড়াআড়ি + ডান খাড়া ③ মাঝের আড়াআড়ি ④ নিচের আড়াআড়ি','① left vertical ② top horizontal + right vertical ③ middle horizontal ④ bottom horizontal'],
 ['月','ゲツ・ガツ','つき','চাঁদ / মাস','moon / month',4,'① বাম খাড়া বাঁকানো দাগ ② ওপর + ডান বাঁকানো খাড়া ③ মাঝের আড়াআড়ি ④ নিচের আড়াআড়ি','① left curved vertical ② top + right curved vertical ③ middle horizontal ④ bottom horizontal'],
 ['火','カ','ひ','আগুন','fire',4,'① বাম ছোট দাগ ② ডান ছোট দাগ ③ বাম বাঁকানো বড় দাগ ④ ডান বাঁকানো দাগ','① left dot ② right dot ③ left sweep ④ right sweep'],
 ['水','スイ','みず','পানি','water',4,'① মাঝের খাড়া বাঁকানো দাগ ② বাম ওপরের ছোট বাঁক ③ বাম নিচের বাঁক ④ ডান বাঁকানো দাগ','① centre vertical hook ② upper-left short sweep ③ lower-left sweep ④ right sweep'],
 ['木','モク・ボク','き','গাছ / কাঠ','tree / wood',4,'① আড়াআড়ি দাগ ② মাঝের খাড়া দাগ ③ বাম বাঁকানো দাগ ④ ডান বাঁকানো দাগ','① horizontal ② centre vertical ③ left sweep ④ right sweep'],
 ['金','キン・コン','かね','সোনা / টাকা','gold / money',8,'① বাম বাঁক ② ডান বাঁক ③ আড়াআড়ি ④ মাঝ খাড়া ⑤ বাম ছোট দাগ ⑥ ডান ছোট দাগ ⑦ আড়াআড়ি ⑧ নিচের আড়াআড়ি','① left sweep ② right sweep ③ horizontal ④ centre vertical ⑤ left dot ⑥ right dot ⑦ horizontal ⑧ bottom horizontal'],
 ['土','ド・ト','つち','মাটি','earth / soil',3,'① ওপরের আড়াআড়ি ② মাঝের খাড়া ③ নিচের লম্বা আড়াআড়ি','① top horizontal ② centre vertical ③ long bottom horizontal'],
 ['山','サン','やま','পাহাড়','mountain',3,'① মাঝের খাড়া ② বাম খাড়া + নিচের আড়াআড়ি ③ ডান খাড়া','① centre vertical ② left vertical + bottom horizontal ③ right vertical'],
 ['川','セン','かわ','নদী','river',3,'① বাম খাড়া বাঁকানো ② মাঝের খাড়া ③ ডান খাড়া','① left curved vertical ② middle vertical ③ right vertical'],
 ['田','デン','た','ধানক্ষেত','rice field',5,'① বাম খাড়া ② ওপর + ডান খাড়া ③ মাঝের আড়াআড়ি ④ মাঝের খাড়া ⑤ নিচের আড়াআড়ি','① left vertical ② top + right vertical ③ middle horizontal ④ centre vertical ⑤ bottom horizontal'],
 ['人','ジン・ニン','ひと','মানুষ','person',2,'① বাম বাঁকানো দাগ ② ডান বাঁকানো দাগ','① left sweep ② right sweep'],
 ['口','コウ・ク','くち','মুখ','mouth',3,'① বাম খাড়া ② ওপর + ডান খাড়া ③ নিচের আড়াআড়ি','① left vertical ② top + right vertical ③ bottom horizontal'],
 ['大','ダイ・タイ','おお(きい)','বড়','big',3,'① আড়াআড়ি দাগ ② বাম বাঁকানো দাগ ③ ডান বাঁকানো দাগ','① horizontal ② left sweep ③ right sweep'],
 ['中','チュウ','なか','মাঝখান / ভিতর','middle / inside',4,'① বাম খাড়া ② ওপর + ডান খাড়া ③ নিচের আড়াআড়ি ④ মাঝের লম্বা খাড়া','① left vertical ② top + right vertical ③ bottom horizontal ④ long centre vertical'],
 ['小','ショウ','ちい(さい)','ছোট','small',3,'① মাঝের খাড়া বাঁকানো ② বাম ছোট দাগ ③ ডান ছোট দাগ','① centre vertical hook ② left dot ③ right dot'],
 ['上','ジョウ','うえ','ওপরে','up / above',3,'① ছোট আড়াআড়ি ② মাঝের খাড়া ③ নিচের লম্বা আড়াআড়ি','① short horizontal ② centre vertical ③ long bottom horizontal'],
 ['下','カ・ゲ','した','নিচে','down / below',3,'① লম্বা আড়াআড়ি ② মাঝের খাড়া ③ ডান নিচের ছোট দাগ','① long horizontal ② centre vertical ③ small dot lower-right'],
 ['左','サ','ひだり','বাম','left',5,'① আড়াআড়ি ② বাম বাঁকানো দাগ ③ খাড়া দাগ ④ আড়াআড়ি ⑤ নিচের আড়াআড়ি','① horizontal ② left sweep ③ vertical ④ horizontal ⑤ bottom horizontal'],
 ['右','ウ・ユウ','みぎ','ডান','right',5,'① বাম বাঁকানো দাগ ② আড়াআড়ি ③ বাম খাড়া ④ ওপর + ডান খাড়া ⑤ নিচের আড়াআড়ি','① left sweep ② horizontal ③ left vertical ④ top + right vertical ⑤ bottom horizontal'],
 ['今','コン・キン','いま','এখন','now',4,'① বাম বাঁকানো দাগ ② ডান বাঁকানো দাগ ③ আড়াআড়ি ④ খাড়া বাঁকানো দাগ','① left sweep ② right sweep ③ horizontal ④ vertical hook'],
 ['何','カ','なに・なん','কী','what',7,'① বাম বাঁক ② খাড়া ③ আড়াআড়ি ④ খাড়া ⑤ ওপর + ডান বাঁক ⑥ আড়াআড়ি ⑦ নিচের বাঁকানো দাগ','① left sweep ② vertical ③ horizontal ④ vertical ⑤ top + right bend ⑥ horizontal ⑦ bottom hook'],
 ['年','ネン','とし','বছর','year',6,'① বাম ছোট বাঁক ② আড়াআড়ি ③ আড়াআড়ি ④ আড়াআড়ি ⑤ মাঝের খাড়া ⑥ নিচের আড়াআড়ি','① short left sweep ② horizontal ③ horizontal ④ horizontal ⑤ centre vertical ⑥ bottom horizontal'],
 ['時','ジ','とき','সময় / ঘণ্টা','time / hour',10,'①–④ প্রথমে 日 অংশ ⑤ আড়াআড়ি ⑥ আড়াআড়ি ⑦ খাড়া বাঁকানো ⑧ ছোট আড়াআড়ি ⑨ মাঝ খাড়া ⑩ ডান ছোট দাগ','①–④ the 日 part first ⑤ horizontal ⑥ horizontal ⑦ vertical hook ⑧ short horizontal ⑨ centre vertical ⑩ right dot'],
 ['分','ブン・フン','わ(かる)','মিনিট / ভাগ','minute / part',4,'① বাম বাঁকানো দাগ ② ডান বাঁকানো দাগ ③ বাম খাড়া বাঁকানো ④ ডান বাঁকানো দাগ','① left sweep ② right sweep ③ left vertical hook ④ right sweep']
];
function vKanjiWrite(){
  let prog=ls.get('ng_kw',null);
  if(!prog||typeof prog!=='object')prog={done:{},idx:0};
  prog.done=prog.done||{};
  let idx=Math.min(Math.max(0,prog.idx|0),KANJI.length-1);
  let guide=true,strokes=[],cur=null;
  const save=()=>ls.set('ng_kw',{done:prog.done,idx});
  const doneN=()=>Object.keys(prog.done).length;

  view.innerHTML=head('✍️','কাঞ্জি লেখা অনুশীলন','Kanji writing practice','漢字を書く練習',
    A('হালকা ছাপের ওপর আঙুল বা মাউস দিয়ে লিখুন, তারপর যাচাই করুন',
      'Trace over the faint guide with your finger or mouse, then check',
      'うすい文字をなぞって、チェックしよう'))
   +'<div class="card"><div class="row sb" style="margin:0"><b id="kwprog">✅ '+doneN()+' / '+KANJI.length+'</b>'
   +'<span class="mut">'+esc(A('৬০%+ পেলেই সম্পন্ন','60%+ counts as done','60%以上で完了'))+'</span></div>'
   +'<div class="bar2"><i id="kwbar" style="width:'+Math.round(doneN()*100/KANJI.length)+'%"></i></div>'
   +'<div class="row" style="flex-wrap:wrap;margin-top:12px">'
   +KANJI.map((k,i)=>'<button class="sm" data-kw="'+i+'" style="min-width:46px;font-size:19px;'
      +(i===idx?'border:2px solid var(--ac);font-weight:900;':'')
      +(prog.done[k[0]]?'background:#E7F6EE;':'')+'">'+k[0]+(prog.done[k[0]]?'✓':'')+'</button>').join('')
   +'</div></div>'
   +'<div id="kwbox"></div>';

  const box=$('kwbox');
  const drawPage=()=>{
    const k=KANJI[idx];
    strokes=[];cur=null;
    box.innerHTML='<div class="card" style="text-align:center">'
     +'<div class="row sb" style="margin:0"><button id="kwprev">‹ '+esc(A('আগের','Prev','前'))+'</button>'
     +'<span class="chip">'+(idx+1)+' / '+KANJI.length+'</span>'
     +'<button id="kwnext">'+esc(A('পরের','Next','次'))+' ›</button></div>'
     +'<div style="font-size:54px;font-weight:900;line-height:1.25;margin-top:6px">'+k[0]+'</div>'
     +'<div style="font-size:17px"><b>'+esc(A(k[3],k[4]))+'</b> · '+esc(k[1])+' · '+esc(k[2])
     +' <button class="say" id="kwsay">🔊</button></div>'
     +'<p class="mut" style="margin:6px 0">'+k[5]+' '+esc(A('টা দাগ (stroke)','strokes','画'))+' · '
     +esc(A(k[6],k[7],k[7]))+'</p>'
     +'<div id="kwwrap" style="position:relative;margin:10px auto;background:#fff;border:2px solid var(--line);border-radius:16px;overflow:hidden">'
     +'<canvas id="kwguide" style="position:absolute;inset:0;width:100%;height:100%"></canvas>'
     +'<canvas id="kwink" style="position:absolute;inset:0;width:100%;height:100%;touch-action:none;cursor:crosshair"></canvas>'
     +'</div>'
     +'<div class="row" style="justify-content:center;flex-wrap:wrap">'
     +'<button id="kwguideb">'+(guide?'👁️ '+esc(A('ছাপ লুকান','Hide guide','見本を隠す')):'👁️ '+esc(A('ছাপ দেখান','Show guide','見本を見る')))+'</button>'
     +'<button id="kwundo">↩ '+esc(A('শেষ দাগ মুছুন','Undo stroke','1画戻す'))+'</button>'
     +'<button id="kwclear">🗑 '+esc(A('সব মুছুন','Clear','消す'))+'</button>'
     +'<button class="b-p" id="kwcheck" style="min-height:50px;padding:0 26px">✓ '+esc(A('যাচাই করুন','Check','チェック'))+'</button>'
     +'</div><div id="kwres" style="margin-top:12px"></div></div>';

    const wrap=$('kwwrap'),gc=$('kwguide'),ic=$('kwink');
    const size=Math.max(240,Math.min(340,Math.floor((view.clientWidth||360)*0.86)));
    wrap.style.width=size+'px';wrap.style.height=size+'px';
    const dpr=Math.min(2,window.devicePixelRatio||1);
    [gc,ic].forEach(c=>{c.width=size*dpr;c.height=size*dpr});
    const FONT=s=>'900 '+Math.round(s*0.78)+'px "Hiragino Kaku Gothic ProN","Noto Sans JP","Yu Gothic",sans-serif';
    const drawGuide=()=>{
      const g=gc.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
      g.clearRect(0,0,size,size);
      g.strokeStyle='rgba(36,56,122,.16)';g.lineWidth=1;g.setLineDash([5,5]);
      g.beginPath();
      g.moveTo(size/2,0);g.lineTo(size/2,size);
      g.moveTo(0,size/2);g.lineTo(size,size/2);
      g.stroke();g.setLineDash([]);
      if(guide){
        g.font=FONT(size);g.textAlign='center';g.textBaseline='middle';
        g.fillStyle='rgba(194,71,122,.18)';
        g.fillText(k[0],size/2,size/2+size*0.02);
      }
    };
    const redrawInk=()=>{
      const g=ic.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);
      g.clearRect(0,0,size,size);
      g.strokeStyle='#1C2E5E';g.lineCap='round';g.lineJoin='round';
      g.lineWidth=Math.max(7,size*0.045);
      strokes.forEach(pts=>{
        if(!pts.length)return;
        g.beginPath();g.moveTo(pts[0][0]*size,pts[0][1]*size);
        if(pts.length===1)g.lineTo(pts[0][0]*size+0.1,pts[0][1]*size+0.1);
        pts.forEach(p=>g.lineTo(p[0]*size,p[1]*size));
        g.stroke();
      });
    };
    drawGuide();redrawInk();
    const pos=e=>{const r=ic.getBoundingClientRect();
      return [Math.min(1,Math.max(0,(e.clientX-r.left)/r.width)),
              Math.min(1,Math.max(0,(e.clientY-r.top)/r.height))]};
    ic.addEventListener('pointerdown',e=>{e.preventDefault();
      try{ic.setPointerCapture(e.pointerId)}catch(_){}
      cur=[pos(e)];strokes.push(cur);redrawInk()});
    ic.addEventListener('pointermove',e=>{if(!cur)return;e.preventDefault();
      cur.push(pos(e));redrawInk()});
    const end=()=>{cur=null};
    ic.addEventListener('pointerup',end);
    ic.addEventListener('pointercancel',end);

    $('kwsay').onclick=()=>say(k[0]);
    $('kwprev').onclick=()=>{idx=(idx-1+KANJI.length)%KANJI.length;save();vKanjiWrite()};
    $('kwnext').onclick=()=>{idx=(idx+1)%KANJI.length;save();vKanjiWrite()};
    $('kwguideb').onclick=()=>{guide=!guide;drawPageKeep()};
    $('kwundo').onclick=()=>{strokes.pop();redrawInk()};
    $('kwclear').onclick=()=>{strokes=[];redrawInk();$('kwres').innerHTML=''};
    const drawPageKeep=()=>{const keep=strokes;drawPage();strokes=keep;
      const c2=$('kwink');if(c2){/* repaint kept strokes on the fresh canvas */
        const g=c2.getContext('2d');const s2=c2.width/dpr;
        g.setTransform(dpr,0,0,dpr,0,0);g.strokeStyle='#1C2E5E';
        g.lineCap='round';g.lineJoin='round';g.lineWidth=Math.max(7,s2*0.045);
        keep.forEach(pts=>{if(!pts.length)return;g.beginPath();
          g.moveTo(pts[0][0]*s2,pts[0][1]*s2);
          pts.forEach(p=>g.lineTo(p[0]*s2,p[1]*s2));g.stroke()})}};
    $('kwcheck').onclick=()=>{
      if(!strokes.length){toast('✍️ '+A('আগে লিখুন','Draw first','まず書いてね'));return}
      /* coverage heuristic: compare user ink vs reference glyph on a grid */
      const N=120,CELLS=30,cell=N/CELLS;
      const ref=document.createElement('canvas');ref.width=N;ref.height=N;
      const rg=ref.getContext('2d');rg.font=FONT(N);rg.textAlign='center';rg.textBaseline='middle';
      rg.fillStyle='#000';rg.fillText(k[0],N/2,N/2+N*0.02);
      const usr=document.createElement('canvas');usr.width=N;usr.height=N;
      const ug=usr.getContext('2d');ug.strokeStyle='#000';ug.lineCap='round';ug.lineJoin='round';
      ug.lineWidth=Math.max(5,N*0.05);
      strokes.forEach(pts=>{if(!pts.length)return;ug.beginPath();
        ug.moveTo(pts[0][0]*N,pts[0][1]*N);
        if(pts.length===1)ug.lineTo(pts[0][0]*N+0.1,pts[0][1]*N+0.1);
        pts.forEach(p=>ug.lineTo(p[0]*N,p[1]*N));ug.stroke()});
      const grid=cv=>{
        const d=cv.getContext('2d').getImageData(0,0,N,N).data;
        const out=new Array(CELLS*CELLS).fill(0);
        for(let y=0;y<N;y++)for(let x=0;x<N;x++){
          if(d[(y*N+x)*4+3]>40)out[Math.floor(y/cell)*CELLS+Math.floor(x/cell)]=1;
        }
        return out;
      };
      const R=grid(ref),U=grid(usr);
      let refN=0,hit=0,userN=0,near=0;
      for(let y=0;y<CELLS;y++)for(let x=0;x<CELLS;x++){
        const i=y*CELLS+x;
        if(R[i]){refN++;if(U[i])hit++}
        if(U[i]){userN++;let ok=false;
          for(let dy=-1;dy<=1&&!ok;dy++)for(let dx=-1;dx<=1;dx++){
            const xx=x+dx,yy=y+dy;
            if(xx>=0&&yy>=0&&xx<CELLS&&yy<CELLS&&R[yy*CELLS+xx]){ok=true;break}
          }
          if(ok)near++}
      }
      const coverage=refN?hit/refN:0,precision=userN?near/userN:0;
      let score=Math.round(100*(0.62*coverage+0.38*precision));
      const strokeDiff=Math.abs(strokes.length-k[5]);
      if(strokeDiff>=3)score=Math.max(0,score-8);
      score=Math.min(100,score);
      const passed=score>=60,first=passed&&!prog.done[k[0]];
      if(passed){prog.done[k[0]]=Math.max(prog.done[k[0]]||0,score);save()}
      if(first){addXP(5);saveS()}
      const msg=score>=85?A('অসাধারণ! একদম ঠিকঠাক লিখেছেন 🏆','Excellent! Beautifully written 🏆','すばらしい！')
        :score>=60?A('ভালো হয়েছে! সম্পন্ন হিসেবে ধরা হলো ✅','Good job! Counted as done ✅','よくできました！')
        :score>=40?A('কাছাকাছি! ছাপের ওপর ধীরে ধীরে আবার লিখুন 💪','Close! Trace slowly over the guide once more 💪','もう少し！')
        :A('আরেকবার চেষ্টা করুন — দাগের ক্রম দেখে ধীরে লিখুন 🌱','Try again — follow the stroke order slowly 🌱','もう一度やってみよう');
      const strokeNote=strokes.length===k[5]
        ?A('দাগের সংখ্যা একদম ঠিক ('+k[5]+')','Stroke count is exactly right ('+k[5]+')','画数ぴったり')
        :A('আপনি দিয়েছেন '+strokes.length+'টা দাগ, হওয়ার কথা '+k[5]+'টা',
           'You used '+strokes.length+' strokes, it should be '+k[5],
           strokes.length+'画でした（正しくは'+k[5]+'画）');
      $('kwres').innerHTML='<div class="banner '+(passed?'g':'y')+'" style="flex-direction:column;align-items:center;text-align:center">'
        +'<b style="font-size:30px">'+score+'%</b><span>'+esc(msg)+'</span>'
        +'<span class="mut">'+esc(strokeNote)+(first?' · +5 XP 🎉':'')+'</span></div>'
        +(passed?'<button class="b-p" id="kwgo" style="margin-top:10px;min-height:50px;padding:0 26px">'
          +esc(A('পরের কাঞ্জি','Next kanji','次の漢字'))+' ›</button>':'');
      const go=$('kwgo');
      if(go)go.onclick=()=>{idx=(idx+1)%KANJI.length;save();vKanjiWrite()};
      if(passed){ /* update header progress + picker in place, keep result visible */
        const p=$('kwprog'),bar=$('kwbar');
        if(p)p.textContent='✅ '+doneN()+' / '+KANJI.length;
        if(bar)bar.style.width=Math.round(doneN()*100/KANJI.length)+'%';
        const btn=view.querySelector('[data-kw="'+idx+'"]');
        if(btn){btn.style.background='#E7F6EE';btn.textContent=k[0]+'✓'}
      }
    };
  };
  view.querySelectorAll('[data-kw]').forEach(b=>b.onclick=()=>{
    idx=+b.dataset.kw;save();vKanjiWrite();
  });
  drawPage();
}

/* ================================================================
   #report — student progress report (printable; print only with
   download permission: canDL() = admin or ME.dl_ok)
   ================================================================ */
function vReport(){
  const xp=S.xp||0,lv=lv2(xp);
  const mocks=(S.mock||[]).slice().reverse();
  const best=mocks.reduce((a,m)=>Math.max(a,m.p||0),0);
  const avg=mocks.length?Math.round(mocks.reduce((a,m)=>a+(m.p||0),0)/mocks.length):0;
  const xplog=ls.get('ng_xplog',{})||{};
  const studyDays=Object.keys(xplog).length;
  const todayKey=new Date().toLocaleDateString('sv');
  const lifeDone=Object.keys(S.life||{}).length;
  let bookCh=0;Object.values(S.book||{}).forEach(b=>{
    if(b&&typeof b==='object')bookCh+=Object.values(b).filter(c=>c&&c.done).length});
  const srsN=Object.keys(S.srs||{}).length;
  const streak=Math.max((S.daily||{}).run||0,(S.st||{}).run||0);
  const plan=ME.plan||ME.access||'';
  const dateStr=new Date().toLocaleDateString('ja-JP',{year:'numeric',month:'long',day:'numeric'});
  const stat=(v,label)=>'<div><b>'+esc(String(v))+'</b><span>'+esc(label)+'</span></div>';
  const row=(a,b)=>'<tr><td>'+esc(a)+'</td><td style="text-align:end"><b>'+esc(String(b))+'</b></td></tr>';

  view.innerHTML=head('📋','আমার অগ্রগতি রিপোর্ট','My progress report','学習レポート',
    A('শিক্ষক বা কোম্পানিকে দেখানোর মতো এক পেজে আপনার পড়ার হিসাব',
      'Your study record on one page — handy to show a teacher or your company',
      '先生や会社に見せられる1ページの記録'))
   +'<div class="card" id="rpsheet" style="padding:0;overflow:hidden">'
   +'<div style="background:linear-gradient(135deg,#121C44,#24387A);color:#fff;padding:20px">'
   +'<div style="font-size:13px;letter-spacing:.14em;opacity:.85">ManabiFly · 学習レポート</div>'
   +'<div style="font-size:26px;font-weight:900;margin-top:4px">'+esc(ME.name||'—')+'</div>'
   +'<div style="opacity:.9;font-size:14px">'+esc(dateStr)
   +(plan?' · '+esc(String(plan)):'')+' · Lv.'+lv+'</div></div>'
   +'<div style="padding:18px">'
   +'<div class="stat">'
   +stat(xp.toLocaleString()+' XP',A('মোট XP','Total XP','合計XP'))
   +stat('🔥 '+streak,A('দিনের streak','Day streak','連続日数'))
   +stat(studyDays,A('পড়ার দিন','Study days','学習日数'))
   +stat((S.wxp||0).toLocaleString()+' XP',A('এই সপ্তাহে','This week','今週'))
   +'</div>'
   +'<h2 style="margin:20px 0 6px">📚 '+esc(A('পাঠ ও অনুশীলন','Lessons & practice','レッスンと練習'))+'</h2>'
   +'<table class="tb">'
   +row(A('জীবন-গাইড অধ্যায় শেষ','Life-guide chapters finished','生活ガイド完了'),lifeDone)
   +row(A('বইয়ের অধ্যায় শেষ','Book chapters finished','本の章完了'),bookCh)
   +row(A('মুখস্থের তালিকায় শব্দ (SRS)','Words in review list (SRS)','復習リストの単語'),srsN)
   +row(A('বলার অনুশীলন','Speaking practice sessions','スピーキング練習'),S.spk||0)
   +row(A('কানা (হিরাগানা/কাতাকানা) সেরা স্কোর','Kana best score','かな最高スコア'),(S.kana||0)+'%')
   +row(A('আজকের XP','XP today','今日のXP'),xplog[todayKey]||0)
   +row(A('ভুলের খাতায় বাকি','Mistakes still to review','復習待ちの間違い'),Object.keys(S.wrong||{}).length)
   +'</table>'
   +'<h2 style="margin:20px 0 6px">⏱️ '+esc(A('মক পরীক্ষার ফল','Mock exam results','模試の結果'))+'</h2>'
   +(mocks.length
     ?'<div class="stat" style="margin-bottom:10px">'
      +stat(mocks.length,A('মক দিয়েছেন','Mocks taken','模試回数'))
      +stat(best+'%','🏆 '+A('সেরা','Best','最高'))
      +stat(avg+'%',A('গড়','Average','平均'))+'</div>'
      +'<table class="tb"><tr><th>'+esc(A('পরীক্ষা','Exam','試験'))+'</th><th>'+esc(A('তারিখ','Date','日付'))
      +'</th><th style="text-align:end">'+esc(A('ফল','Score','結果'))+'</th></tr>'
      +mocks.slice(0,10).map(m=>'<tr><td><b>'+esc(m.lv||'')+'</b></td><td class="mut">'
        +(m.at?esc(new Date(m.at).toLocaleDateString('ja-JP')):'—')
        +'</td><td style="text-align:end"><b>'+(m.p||0)+'%</b></td></tr>').join('')
      +'</table>'
     :'<p class="mut">'+esc(A('এখনো মক পরীক্ষা দেননি — একটা মক দিলেই ফল এখানে দেখা যাবে।',
        'No mock exam yet — take one and the result will appear here.','模試はまだです'))+'</p>')
   +'<p class="mut" style="margin-top:16px">ManabiFly · manabifly.com</p>'
   +'</div></div>'
   +'<div class="row p2-noprint" style="margin-top:14px;flex-wrap:wrap">'
   +'<button class="b-p grow" id="rpshare" style="min-height:52px">📤 '+esc(A('রিপোর্ট শেয়ার করুন','Share report','レポートを共有'))+'</button>'
   +(canDL2()
     ?'<button class="grow" id="rpprint" style="min-height:52px">🖨️ '+esc(A('প্রিন্ট করুন','Print','印刷'))+'</button>'
     :'')
   +'</div>'
   +(canDL2()?''
     :'<p class="mut p2-noprint">🔒 '+esc(A('প্রিন্ট শুধু অ্যাডমিনের অনুমতিতে — তবে শেয়ার করে শিক্ষক বা কোম্পানিকে পাঠাতে পারবেন।',
        'Printing needs admin permission — but you can share this report with your teacher or company.',
        '印刷は管理者の許可制です。共有はできます'))+'</p>');

  const summary='📋 ManabiFly '+A('অগ্রগতি রিপোর্ট','Progress report','学習レポート')+' — '+(ME.name||'')+'\n'
    +'⭐ '+xp.toLocaleString()+' XP · Lv.'+lv+' · 🔥 '+streak+' '+A('দিন streak','day streak','日連続')+'\n'
    +'📚 '+A('অধ্যায় শেষ','Chapters finished','完了した章')+': '+(lifeDone+bookCh)
    +' · 🧠 SRS: '+srsN+'\n'
    +(mocks.length?'⏱️ '+A('মক সেরা','Best mock','模試最高')+': '+best+'% ('+mocks.length+' '+A('বার','times','回')+')\n':'')
    +'manabifly.com';
  $('rpshare').onclick=async()=>{
    try{
      if(navigator.share)await navigator.share({title:'ManabiFly',text:summary});
      else{await navigator.clipboard.writeText(summary);
        toast('✅ '+A('কপি হয়েছে','Copied','コピーしました'))}
    }catch(e){}
  };
  const pb=$('rpprint');
  if(pb)pb.onclick=()=>window.print();
}

/* ================================================================
   #refer2 — invite friends (same link source as vRewards:
   GET /referral -> {code,joined,rewarded,pending,days_earned},
   fallback GET /rewards -> ref_code / ref_count / ref_pts)
   ================================================================ */
async function vRefer2(){
  view.innerHTML=head('🎁','বন্ধুকে আমন্ত্রণ — দুজনেই ফ্রি দিন পান','Invite friends — you both get free days','友達招待',
    A('আপনার লিংকে বন্ধু যোগ দিলে দুজনেরই লাভ','When a friend joins with your link, you both win','友達が参加すると2人とも特典'))
   +'<div id="rfbox"><div class="card"><p class="mut">'+esc(A('লোড হচ্ছে…','Loading…','読み込み中…'))+'</p></div></div>';
  const box=$('rfbox');
  let RF=null,R=null;
  try{RF=await api('/referral')}catch(e){}
  if(!RF||!RF.code){try{R=await api('/rewards')}catch(e){}}
  if(location.hash!=='#refer2'||!document.body.contains(box))return;
  const code=(RF&&RF.code)||(R&&R.ref_code)||'';
  if(!code){
    box.innerHTML='<div class="card" style="text-align:center"><div style="font-size:48px">⚠️</div>'
      +'<p>'+esc(A('আমন্ত্রণের লিংক এখন আনা যাচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।',
        'Could not load your invite link right now. Check your connection and try again.',
        '招待リンクを取得できませんでした'))+'</p>'
      +'<button class="b-p" id="rfretry">↻ '+esc(A('আবার চেষ্টা করুন','Try again','再試行'))+'</button></div>';
    $('rfretry').onclick=vRefer2;
    return;
  }
  const link=location.href.split('#')[0].split('?')[0]+'?ref='+code;
  const pts=(R&&R.ref_pts)||'';
  const stat=(v,label)=>'<div><b>'+esc(String(v))+'</b><span>'+esc(label)+'</span></div>';
  box.innerHTML=
    '<div class="card" style="border:2px solid var(--ac);text-align:center">'
   +'<div style="font-size:52px">🎁</div>'
   +'<h2 style="margin:4px 0">'+esc(A('দুজনেই +৭ দিন ফ্রি!','You both get +7 free days!','2人とも+7日無料！'))+'</h2>'
   +'<p class="sub" style="text-align:center">'+esc(A(
      'বন্ধু আপনার লিংকে যোগ দিলেই সঙ্গে সঙ্গে +৭ দিন ফ্রি ট্রায়াল পাবেন। বন্ধু প্রথম পেইড প্ল্যান নিলে অথবা ৩০০ XP পৌঁছালে আপনিও +৭ দিন প্রিমিয়াম ফ্রি পাবেন'+(pts?' (সাথে 💎 '+pts+' পয়েন্টও)':'')+'।',
      'Your friend gets +7 free trial days right away when they join with your link. When they take their first paid plan or reach 300 XP, you get +7 Premium days free'+(pts?' (plus 💎 '+pts+' points)':'')+'.',
      '友達は参加ですぐ+7日無料。友達が初回有料プラン購入または300XP到達で、あなたも+7日無料。'))+'</p>'
   +'<div class="stat" style="margin:12px 0;text-align:start">'
   +stat(RF?RF.joined:(R?R.ref_count||0:0),'👥 '+A('যোগ দিয়েছেন','Joined','参加'))
   +stat(RF?RF.rewarded:0,'✅ '+A('পুরস্কার পেয়েছেন','Rewarded','特典済み'))
   +stat(RF?RF.pending:0,'⏳ '+A('অপেক্ষায়','Pending','待ち'))
   +stat('+'+(RF?RF.days_earned:0),'📅 '+A('ফ্রি দিন পেয়েছেন','Free days earned','獲得日数'))
   +'</div>'
   +'<input id="rflink" readonly value="'+esc(link)+'" style="text-align:center;font-weight:700">'
   +'<div class="row" style="margin-top:12px;flex-wrap:wrap;justify-content:center">'
   +'<button class="b-p" id="rfshare" style="min-height:52px;padding:0 24px">📤 '+esc(A('শেয়ার করুন','Share','共有'))+'</button>'
   +'<button id="rfcopy" style="min-height:52px">📋 '+esc(A('লিংক কপি','Copy link','リンクをコピー'))+'</button>'
   +'</div>'
   +'<div class="row" style="margin-top:10px;flex-wrap:wrap;justify-content:center">'
   +'<button id="rfwa" style="background:#25D366;color:#fff;border:0;min-height:50px">💬 WhatsApp</button>'
   +'<button id="rffb" style="background:#1877F2;color:#fff;border:0;min-height:50px">📘 Facebook</button>'
   +'<button id="rftg" style="background:#229ED9;color:#fff;border:0;min-height:50px">✈️ Telegram</button>'
   +'</div></div>'
   +'<div class="card"><h2>🤔 '+esc(A('কীভাবে কাজ করে?','How does it work?','仕組み'))+'</h2>'
   +'<table class="tb">'
   +'<tr><td>1️⃣</td><td>'+esc(A('উপরের লিংকটা বন্ধুকে পাঠান (WhatsApp, Facebook, যেকোনোভাবে)','Send the link above to your friend (WhatsApp, Facebook, anywhere)','リンクを友達に送る'))+'</td></tr>'
   +'<tr><td>2️⃣</td><td>'+esc(A('বন্ধু লিংক খুলে অ্যাকাউন্ট খুললেই +৭ দিন ফ্রি ট্রায়াল পাবেন','Your friend opens the link, signs up, and instantly gets +7 free trial days','友達が登録すると+7日無料'))+'</td></tr>'
   +'<tr><td>3️⃣</td><td>'+esc(A('বন্ধু পেইড প্ল্যান নিলে বা ৩০০ XP পৌঁছালে আপনার অ্যাকাউন্টে +৭ দিন প্রিমিয়াম যোগ হবে','When your friend pays or reaches 300 XP, +7 Premium days are added to your account','友達の購入または300XPで、あなたに+7日'))+'</td></tr>'
   +'</table>'
   +'<p class="mut" style="margin-top:10px">'+esc(A('যত বেশি বন্ধু, তত বেশি ফ্রি দিন — কোনো সীমা নেই! 🎉',
      'The more friends, the more free days — no limit! 🎉','友達が増えるほど無料日数も増えます'))+'</p></div>';

  const txt=()=>A('🎌 ManabiFly-তে আমার লিংকে যোগ দিলে +৭ দিন ফ্রি ট্রায়াল! জাপানি শিখুন আপনার ভাষায়।',
    '🎌 Join ManabiFly with my link and get +7 free trial days! Learn Japanese in your language.',
    '🎌 私のリンクからManabiFlyに参加すると+7日無料！');
  const copy=async()=>{
    try{await navigator.clipboard.writeText(link);toast('📋 ✓')}
    catch(e){const i=$('rflink');if(i){i.select();try{document.execCommand('copy');toast('📋 ✓')}catch(_){}}}
  };
  $('rfcopy').onclick=copy;
  $('rfshare').onclick=()=>{
    if(navigator.share)navigator.share({title:'ManabiFly',text:txt(),url:link}).catch(()=>{});
    else copy();
  };
  const open=u=>window.open(u,'_blank','noopener');
  $('rfwa').onclick=()=>open('https://wa.me/?text='+encodeURIComponent(txt()+' '+link));
  $('rffb').onclick=()=>open('https://www.facebook.com/sharer/sharer.php?u='+encodeURIComponent(link));
  $('rftg').onclick=()=>open('https://t.me/share/url?url='+encodeURIComponent(link)+'&text='+encodeURIComponent(txt()));
}

/* ================================================================
   Routing + #plus cards injection
   ================================================================ */
const ROUTES={aichat:vAiChat,kanjiwrite:vKanjiWrite,report:vReport,refer2:vRefer2};
function p2route(){
  const h=(location.hash||'').slice(1).split('-')[0];
  if(ROUTES[h]){
    if(!ME||typeof view==='undefined'||!view)return; /* landing/login handles it */
    ROUTES[h]();
    try{window.scrollTo(0,0)}catch(e){}
  }else if(h==='plus'){
    setTimeout(injectPlus,30);
    setTimeout(injectPlus,350);
  }
}
function injectPlus(){
  if(location.hash!=='#plus')return;
  if(typeof view==='undefined'||!view||!document.body.contains(view))return;
  if($('p2cards'))return;
  const card=(typeof plusCard==='function')?plusCard
    :(href,ic,title,sub)=>'<a class="card cont" href="'+href+'"><span style="font-size:34px">'+ic
      +'</span><span class="grow"><b style="display:block;font-size:17px">'+esc(title)
      +'</b><span class="mut">'+esc(sub)+'</span></span><span class="chip">▶</span></a>';
  const wrap=document.createElement('div');
  wrap.id='p2cards';
  wrap.innerHTML=
    card('#aichat','🗣️',A('AI-এর সাথে জাপানি বলুন','Speak Japanese with AI','AI会話練習'),
      A('দৃশ্য বেছে মুখে বলুন — ভুল শুধরে দেবে, বাংলা সাহায্যও আছে',
        'Pick a scene and speak — mistakes corrected, Bengali help included','場面を選んで話そう'))
   +card('#kanjiwrite','✍️',A('কাঞ্জি লেখা অনুশীলন','Kanji writing practice','漢字を書く練習'),
      A('আঙুলে লিখুন, stroke order শিখুন, যাচাই করুন',
        'Draw with your finger, learn stroke order, get checked','なぞって書いてチェック'))
   +card('#report','📋',A('আমার অগ্রগতি রিপোর্ট','My progress report','学習レポート'),
      A('XP, streak, মক ফল — এক পেজে, শেয়ার করা যায়',
        'XP, streak, mock results — one page, easy to share','XP・連続・模試結果を1ページに'))
   +card('#refer2','🎁',A('বন্ধুকে আমন্ত্রণ','Invite friends','友達招待'),
      A('দুজনেই +৭ দিন ফ্রি — লিংক পাঠান',
        'You both get +7 free days — send your link','2人とも+7日無料'));
  view.appendChild(wrap);
}
window.addEventListener('hashchange',p2route);
try{
  new MutationObserver(()=>{if(location.hash==='#plus')injectPlus()})
    .observe(document.body,{childList:true,subtree:true});
}catch(e){}
setTimeout(p2route,0);
setTimeout(p2route,400);
})();
