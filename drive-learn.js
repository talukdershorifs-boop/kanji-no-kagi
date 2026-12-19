/* Original ManabiFly content inspired only by general study structure (weekly kanji,
   opposite pairs, look-alike kanji, sign/recipe reading). All wording/examples original. */
(function(){'use strict';
const DAYS=[
 {t:'通う・通る',r:'かよう・とおる',bn:'যাতায়াত করা / পার হওয়া',ex:'毎日、電車で会社に通います。',exbn:'প্রতিদিন ট্রেনে কোম্পানিতে যাই।'},
 {t:'同・何・回',r:'どう・なに・かい',bn:'একই / কী / বার',ex:'同じ電車に何回も乗りました。',exbn:'একই ট্রেনে অনেকবার উঠেছি।'},
 {t:'長い ↔ 短い',r:'ながい ↔ みじかい',bn:'লম্বা ↔ খাটো',ex:'この道は長いですが、あの道は短いです。',exbn:'এই রাস্তা লম্বা, ওই রাস্তা খাটো।'},
 {t:'旅行・有名',r:'りょこう・ゆうめい',bn:'ভ্রমণ / বিখ্যাত',ex:'有名な町へ旅行に行きたいです。',exbn:'বিখ্যাত শহরে ভ্রমণে যেতে চাই।'},
 {t:'医者・歌手',r:'いしゃ・かしゅ',bn:'ডাক্তার / গায়ক',ex:'医者も歌手も人を助ける仕事です。',exbn:'ডাক্তার ও গায়ক দুজনেই মানুষকে সাহায্য করেন।'},
 {t:'東・西・南・北',r:'ひがし・にし・みなみ・きた',bn:'পূর্ব / পশ্চিম / দক্ষিণ / উত্তর',ex:'駅は町の北にあります。',exbn:'স্টেশন শহরের উত্তরে।'},
 {t:'映画・計画',r:'えいが・けいかく',bn:'সিনেমা / পরিকল্পনা',ex:'週末に映画を見る計画です。',exbn:'সপ্তাহান্তে সিনেমা দেখার পরিকল্পনা।'}];
const SIM=[['大','おおきい','বড়'],['犬','いぬ','কুকুর'],['太','ふとい','মোটা'],['天','てん','আকাশ'],['夫','おっと','স্বামী']];
const SIGNS=[['入口','いりぐち','ঢোকার পথ'],['出口','でぐち','বের হওয়ার পথ'],['非常口','ひじょうぐち','জরুরি বের হওয়ার পথ'],['立入禁止','たちいりきんし','ঢোকা নিষেধ'],['営業中','えいぎょうちゅう','খোলা আছে'],['準備中','じゅんびちゅう','প্রস্তুতি চলছে']];
const QUIZ=[{q:'「短い」の反対は？',o:['長い','高い','早い'],a:0},{q:'「出口」はどこですか。',o:['ঢোকার পথ','বের হওয়ার পথ','টিকিট ঘর'],a:1},{q:'犬 の読み方は？',o:['おお','いぬ','ふと'],a:1},{q:'「有名」の意味は？',o:['বিখ্যাত','অসুস্থ','ব্যস্ত'],a:0}];
function esc(s){return String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
function render(){
 const v=document.querySelector('#view')||document.querySelector('main'); if(!v)return;
 v.innerHTML='<div id="kc-root"></div><h1>🗓️ 漢字チャレンジ N4</h1><p class="sub">'+esc(typeof A==='function'?A('সপ্তাহে ৭ দিনের কানজি পরিকল্পনা · বিপরীত জোড়া · মিল-কানজি · সাইন পড়া · কুইজ','7-day kanji plan · opposite pairs · look-alike kanji · reading signs · quiz','7日間の漢字プラン・反対語・似ている漢字・標識を読む・クイズ'):'')+'</p>'
 +DAYS.map((d,i)=>`<div class="card"><b>Day ${i+1}: ${esc(d.t)}</b> <span class="mut">${esc(d.r)} — ${esc(d.bn)}</span><p>${esc(d.ex)}<br><span class="mut">${esc(d.exbn)}</span></p><button class="btn" onclick="say&&say('${d.ex}')">🔊 শুনুন</button></div>`).join('')
 +'<h2>👀 মিল-কানজি সাবধান</h2><div class="card">'+SIM.map(s=>`<p><b style="font-size:28px">${s[0]}</b> ${s[1]} — ${s[2]}</p>`).join('')+'</div>'
 +'<h2>🚪 ভবনের সাইন পড়ুন</h2><div class="card">'+SIGNS.map(s=>`<p><b>${s[0]}</b>（${s[1]}）— ${s[2]}</p>`).join('')+'</div>'
 +'<h2>🍳 ছোট রেসিপি পড়া</h2><div class="card"><p>卵を二つ割って、塩を少し入れます。フライパンを温めて、弱い火で焼きます。</p><p class="mut">দুটি ডিম ফেটিয়ে অল্প লবণ দিন। প্যান গরম করে হালকা আঁচে ভাজুন।</p></div>'
 +'<h2>✅ সাপ্তাহিক কুইজ</h2>'+QUIZ.map((q,i)=>`<div class="card"><b>${esc(q.q)}</b><p>${q.o.map((o,j)=>`<button class="btn" onclick="this.textContent+=${j===q.a}?' ✅':' ❌'">${esc(o)}</button>`).join(' ')}</p></div>`).join('');
}
const at=r=>location.hash?location.hash==='#'+r:location.pathname==='/'+r; /* hash wins: clean-URL rewrite lags 900ms */
function route(){if(at('kanjichallenge')&&!document.getElementById('kc-root'))setTimeout(()=>{if(at('kanjichallenge')&&!document.getElementById('kc-root'))render()},50);
 if(at('plus')&&!document.getElementById('kc-card')){
  const v=document.querySelector('#view')||document.querySelector('main'); if(v){const a=document.createElement('a');a.id='kc-card';a.className='card cont';a.href='#kanjichallenge';a.innerHTML='<span style="font-size:34px">🗓️</span><span class="grow"><b style="display:block">漢字チャレンジ N4</b><span class="mut">সাপ্তাহিক কানজি · সাইন পড়া · কুইজ</span></span><span class="chip">▶</span>';v.appendChild(a);}}}
addEventListener('hashchange',route);new MutationObserver(()=>route()).observe(document.documentElement,{childList:true,subtree:true});route();
})();
