/* 布克AI TV版 —— 遥控焦点导航 + 书单/学习/微信/拼音 */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
let BOOKS=[],GAMES=[],PINYIN={},TOOLS=[];
const CATS=['全部','学习','微信','故事','情商性格','成长启蒙','百科认知','绘本','拼音识字','国学经典'];
let state={cat:'全部',view:'books'};
// 二维焦点：focusRows[行][列]，fr/fc 定位。tabs 为第 0 行，支持上下跨区
let focusRows=[],fr=0,fc=0;
let curAudio=null;

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1500)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

// ---------- 数据加载 ----------
// file:// 下 fetch 被 WebView 拦截，优先用 <script src=data/appdata.js> 注入的全局变量
function loadData(){
  if(window.TV_BOOKS){
    BOOKS=window.TV_BOOKS||[];GAMES=window.TV_GAMES||[];PINYIN=window.TV_PINYIN||{};TOOLS=window.TV_TOOLS||[];
    return Promise.resolve();
  }
  return Promise.all([
    fetch('data/books.json').then(r=>r.json()),
    fetch('data/games.json').then(r=>r.json()),
    fetch('data/pinyin-audio.json').then(r=>r.json()),
    fetch('data/tools.json').then(r=>r.json()).catch(()=>[])
  ]).then(([b,g,p,t])=>{BOOKS=b;GAMES=g;PINYIN=p;TOOLS=t||[]}).catch(e=>{
    toast('数据加载失败，请检查data目录');console.error(e);
  });
}
function allBooks(){return [...TOOLS,...BOOKS]}

// ---------- 顶部导航 ----------
function renderTabs(){
  const tabs=[['books','书架'],['games','游戏'],['pinyin','拼音']];
  $('#tabs').innerHTML=tabs.map(([k,n])=>`<div class="tab ${k===state.view?'active':''}" data-tab="${k}">${n}</div>`).join('');
  $$('#tabs .tab').forEach(el=>el.onclick=()=>switchView(el.dataset.tab));
}
function switchView(v){
  state.view=v;
  $$('.view').forEach(x=>x.classList.toggle('active',x.id==='view-'+v));
  renderTabs();
  if(v==='books')renderCats();
  if(v==='games')renderGames();
  if(v==='pinyin')renderPinyin();
  buildFocus();
}

// ---------- 书架 ----------
function renderCats(){
  $('#cats').innerHTML=CATS.map(c=>`<div class="cat ${c===state.cat?'active':''}" data-cat="${c}">${c}</div>`).join('');
  $$('#cats .cat').forEach(el=>el.onclick=()=>{state.cat=el.dataset.cat;renderCats()});
  renderBooks();
}
function renderBooks(){
  const all=allBooks();
  const list=(state.cat==='全部')?all:all.filter(b=>b.cat===state.cat);
  const show=list.slice(0,120);
  $('#bookGrid').innerHTML=show.length?show.map((b,i)=>{
    const cov=b.coverUrl||b.cover?`<img src="${esc(b.coverUrl||b.cover)}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="ph" style="display:none">📖</span>`:'<span class="ph">📖</span>';
    const tag=b.wx?'<span class="wxdot">微</span>':'';
    return `<div class="card" data-i="${i}"><div class="cover">${cov}${tag}</div><div class="card-name">${esc(b.title)}</div></div>`;
  }).join(''):'<div style="color:var(--sub);font-size:22px">暂无内容</div>';
  $$('#bookGrid .card').forEach(el=>el.onclick=()=>openBook(list[+el.dataset.i]));
  buildFocus();
}

// ---------- 播放器 / 内容打开 ----------
function firstSrc(b){
  if(b.eps&&b.eps.length)return b.eps[0][1];
  if(b.tpl){const t=b.tpl[0],n=b.tpl[1][0];return t.replace(/\{N:0(\d+)d\}/,m=>String(n).padStart(+m.match(/\d+/)[0],'0'))}
  return '';
}
function eps(b){
  if(b.eps)return b.eps;
  if(b.tpl){const [t,nums,names]=b.tpl;return nums.map((n,i)=>[names?names[i]:('第'+(i+1)+'集'),t.replace(/\{N:0(\d+)d\}/,m=>String(n).padStart(+m.match(/\d+/)[0],'0'))])}
  return [];
}
function openBook(b){
  if(!b)return;
  // 工具书：本地 HTML 内嵌 / 原版链接 / 微信提示
  if(b.kind==='local'&&b.file){openTool(b,b.file);return}
  if(b.cat==='学习'&&b.url){openTool(b,b.url);return}
  if(b.wx){openWx(b);return}
  // 普通书：播放器
  $('#pTitle').textContent=b.title;
  const list=eps(b),src=firstSrc(b);
  $('#player').classList.add('show');
  const media=$('#pMedia');
  if(src&&/\.(mp4|m3u8)/i.test(src)){
    media.innerHTML=`<video id="tvVideo" controls autoplay src="${esc(src)}"></video>`;
  }else if(src&&/\.(mp3|wav|m4a)/i.test(src)){
    media.innerHTML=`<img src="${esc(b.coverUrl||b.cover||'')}" alt="" style="max-width:60%"><div class="audio-bar">🎵 ${esc(b.title)}</div>`;
  }else if(b.coverUrl||b.cover){
    media.innerHTML=`<img src="${esc(b.coverUrl||b.cover)}" alt="">`;
  }else{
    media.innerHTML='<div style="font-size:120px">📖</div>';
  }
  $('#pEps').innerHTML=list.length?list.map((e,i)=>`<div class="ep ${i===0?'active':''}" data-i="${i}">${i+1}. ${esc(e[0])}</div>`).join(''):'<div class="ep">此书为图文内容</div>';
  $$('#pEps .ep').forEach(el=>el.onclick=()=>playEp(list[+el.dataset.i]));
  buildFocus();
  if(list.length&&/\.mp3/i.test(list[0][1]))playEp(list[0]);
}
function openTool(b,url){
  $('#pTitle').textContent=b.title;
  $('#player').classList.add('show');
  $('#pMedia').innerHTML=`<iframe id="tvToolFrame" src="${esc(url)}" style="width:100%;height:100%;border:0;background:#fff" referrerpolicy="no-referrer"></iframe>`;
  $('#pEps').innerHTML=`<div class="ep">用方向键选中「返回」退出工具</div>`;
  buildFocus();
}
function openWx(b){
  $('#pTitle').textContent=b.title;
  $('#player').classList.add('show');
  const short=(b.url||'').slice(0,90);
  $('#pMedia').innerHTML=`<div style="text-align:center;padding:40px"><div style="font-size:80px">💬</div><div style="font-size:26px;margin-top:20px">这个内容需要在微信里打开</div><div style="font-size:18px;color:var(--sub);margin-top:16px;word-break:break-all">${esc(short)}…</div><div style="font-size:18px;color:var(--sub);margin-top:16px">请在手机微信中打开链接访问</div></div>`;
  $('#pEps').innerHTML=`<div class="ep">返回键退出</div>`;
  buildFocus();
}
function playEp(e){
  if(!e)return;
  $$('#pEps .ep').forEach(x=>x.classList.remove('active'));
  const el=$$('#pEps .ep')[0];if(el)el.classList.add('active');
  if(curAudio)curAudio.pause();
  curAudio=new Audio(e[1]);curAudio.play().catch(()=>toast('播放失败'));
  toast('播放：'+e[0]);
}
function closePlayer(){
  $('#player').classList.remove('show');
  const vf=$('#tvToolFrame');if(vf)vf.src='about:blank';
  $('#pMedia').innerHTML='';
  if(curAudio){curAudio.pause();curAudio=null}
  const v=$('#tvVideo');if(v)v.pause();
  buildFocus();
}

// ---------- 游戏 ----------
function renderGames(){
  $('#gamesGrid').innerHTML=GAMES.map((g,i)=>{
    let inner;
    if(g.emoji)inner=`<span class="gemoji" style="${g.grad?'background:linear-gradient(135deg,'+esc(g.grad)+')':''}">${esc(g.emoji)}</span>`;
    else if(g.icon)inner=`<img src="${esc(g.icon)}" alt="" onerror="this.style.display='none'">`;
    else inner='🎮';
    return `<div class="gcard" data-i="${i}">${inner}<span>${esc(g.name)}</span></div>`;
  }).join('');
  $$('#gamesGrid .gcard').forEach(el=>el.onclick=()=>{
    const g=GAMES[+el.dataset.i];
    if(g.file)location.href=g.file;
    else if(g.remote||g.url)toast('请在浏览器打开：'+(g.remote||g.url));
    else toast('工具资源未找到');
  });
  buildFocus();
}

// ---------- 拼音 ----------
function renderPinyin(){
  const sm=Object.keys(PINYIN.shengmu||{});
  const zt=Object.keys(PINYIN.zhengti||{});
  const all=[...sm.map(x=>['声母',x]),...zt.map(x=>['整体认读',x])];
  $('#pinyinGrid').innerHTML=all.map(([t,p])=>`<div class="gcard" data-p="${esc(p)}" data-t="${t}"><span style="font-size:44px;color:#ffd54a">${esc(p)}</span><span>${t}</span></div>`).join('');
  $$('#pinyinGrid .gcard').forEach(el=>el.onclick=()=>{
    const p=el.dataset.p,src=(PINYIN.shengmu[p]||PINYIN.zhengti[p]);
    if(src){const a=new Audio(src);a.play().catch(()=>toast('播放失败'));toast('发音：'+p)}
    else toast('暂无发音');
  });
  buildFocus();
}

// ---------- 二维焦点导航 ----------
function gridCols(){
  const g=document.querySelector('.view.active .grid,.view.active .games');
  if(!g)return 6;
  return (getComputedStyle(g).gridTemplateColumns||'').split(' ').filter(Boolean).length||6;
}
function buildFocus(){
  const rows=[];
  const tabs=$$('#tabs .tab');
  if(tabs.length&&!$('#player').classList.contains('show'))rows.push(tabs);
  if($('#player').classList.contains('show')){
    rows.push($$('#player .pbtn').filter(Boolean));
    const eps=$$('#pEps .ep');if(eps.length)rows.push(eps);
  }else{
    const v=$('.view.active');
    if(v){
      const cats=$$('#cats .cat');if(cats.length)rows.push(cats);
      const items=[...v.querySelectorAll('.grid>.card,.games>.gcard')];
      const c=gridCols();
      for(let i=0;i<items.length;i+=c)rows.push(items.slice(i,i+c));
    }
  }
  focusRows=rows.filter(r=>r.length);fr=0;fc=0;applyFocus();
}
function applyFocus(){
  focusRows.forEach((row,ri)=>row.forEach((el,ci)=>el.classList.toggle('focus',ri===fr&&ci===fc)));
  const el=curEl();
  if(el&&el.scrollIntoView)el.scrollIntoView({block:'nearest',inline:'nearest'});
}
function curEl(){return focusRows[fr]&&focusRows[fr][fc]}
function move(dr,dc){
  if(!focusRows.length)return;
  if(dc){
    const row=focusRows[fr];fc=Math.max(0,Math.min(row.length-1,fc+dc));
  }else{
    const nr=fr+dr;if(nr<0||nr>=focusRows.length)return;
    fr=nr;fc=Math.min(fc,focusRows[fr].length-1);
  }
  applyFocus();
}
function onKey(e){
  const k=e.key;
  if(k==='Backspace'||k==='Escape'){
    if($('#player').classList.contains('show')){closePlayer();e.preventDefault()}
    return;
  }
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(k))e.preventDefault();
  if(k==='ArrowLeft')move(0,-1);
  else if(k==='ArrowRight')move(0,1);
  else if(k==='ArrowUp')move(-1,0);
  else if(k==='ArrowDown')move(1,0);
  else if(k==='Enter'||k===' '){const el=curEl();if(el)el.click()}
}

// ---------- 启动 ----------
async function init(){
  $('#pBack').onclick=closePlayer;
  $('#pPlay').onclick=()=>{const v=$('#tvVideo');if(v){v.paused?v.play():v.pause()}else if(curAudio){curAudio.paused?curAudio.play():curAudio.pause()}};
  document.addEventListener('keydown',onKey);
  setInterval(()=>{$('#clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})},30000);
  $('#clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
  await loadData();
  renderTabs();renderCats();buildFocus();
  if(window.TVUpdate)window.TVUpdate.check();
}
document.addEventListener('DOMContentLoaded',init);
})();
