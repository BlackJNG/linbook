/* 布克AI TV版 —— 遥控焦点导航 + 书单/游戏/拼音 */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
let BOOKS=[],GAMES=[],PINYIN={};
const CATS=['全部','故事','情商性格','成长启蒙','百科认知','绘本','拼音识字','国学经典'];
let state={cat:'全部',books:[],focus:0,view:'books'};
let focusables=[];

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1500)}

// ---------- 数据加载 ----------
async function loadData(){
  try{
    const [b,g,p]=await Promise.all([
      fetch('data/books.json').then(r=>r.json()),
      fetch('data/games.json').then(r=>r.json()),
      fetch('data/pinyin-audio.json').then(r=>r.json())
    ]);
    BOOKS=b;GAMES=g;PINYIN=p;
  }catch(e){
    toast('数据加载失败，请检查data目录');
    console.error(e);
  }
}

// ---------- 顶部导航 ----------
function renderTabs(){
  const tabs=[['books','书架'],['games','学习'],['pinyin','拼音']];
  $('#tabs').innerHTML=tabs.map(([k,n])=>`<div class="tab ${k===state.view?'active':''}" data-tab="${k}">${n}</div>`).join('');
}
function switchView(v){
  state.view=v;
  $$('.view').forEach(x=>x.classList.toggle('active',x.id==='view-'+v));
  renderTabs();
  if(v==='books')renderCats();
  if(v==='games')renderGames();
  if(v==='pinyin')renderPinyin();
  focusables=$$(`.view.active .focus-target`);
  state.focus=0;setFocus(0);
}

// ---------- 书架 ----------
function renderCats(){
  $('#cats').innerHTML=CATS.map(c=>`<div class="cat focus-target ${c===state.cat?'active':''}" data-cat="${c}">${c}</div>`).join('');
  $$('#cats .cat').forEach(el=>el.onclick=()=>{state.cat=el.dataset.cat;renderCats();renderBooks()});
  renderBooks();
}
function renderBooks(){
  state.books=state.cat==='全部'?BOOKS:BOOKS.filter(b=>b.cat===state.cat);
  const list=state.books.slice(0,120);
  $('#bookGrid').innerHTML=list.map((b,i)=>{
    const cov=b.cover?`<img src="${esc(b.cover)}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="ph" style="display:none">📖</span>`:'<span class="ph">📖</span>';
    return `<div class="card focus-target" data-i="${i}"><div class="cover">${cov}</div><div class="card-name">${esc(b.name)}</div></div>`;
  }).join('');
  $$('#bookGrid .card').forEach(el=>el.onclick=()=>openBook(state.books[+el.dataset.i]));
  focusables=$$('.view.active .focus-target');state.focus=0;setFocus(0);
}
function esc(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

// ---------- 播放器 ----------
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
let curAudio=null;
function openBook(b){
  if(!b)return;
  $('#pTitle').textContent=b.name;
  const list=eps(b),src=firstSrc(b);
  $('#player').classList.add('show');
  const media=$('#pMedia');
  if(src&&/\.(mp4|m3u8)/i.test(src)){
    media.innerHTML=`<video id="tvVideo" controls autoplay src="${esc(src)}"></video>`;
  }else if(src&&/\.(mp3|wav|m4a)/i.test(src)){
    media.innerHTML=`<img src="${esc(b.cover||'')}" alt="" style="max-width:60%"><div class="audio-bar">🎵 ${esc(b.name)}</div>`;
  }else if(b.cover){
    media.innerHTML=`<img src="${esc(b.cover)}" alt="">`;
  }else{
    media.innerHTML='<div style="font-size:120px">📖</div>';
  }
  $('#pEps').innerHTML=list.length?list.map((e,i)=>`<div class="ep focus-target ${i===0?'active':''}" data-i="${i}">${i+1}. ${esc(e[0])}</div>`).join(''):'<div class="ep">此书为图文/网页内容</div>';
  $$('#pEps .ep').forEach(el=>el.onclick=()=>playEp(list[+el.dataset.i]));
  focusables=$$('#player .focus-target');state.focus=0;setFocus(0);
  if(list.length&&/\.mp3/i.test(list[0][1]))playEp(list[0]);
}
function playEp(e){
  if(!e)return;
  $$('#pEps .ep').forEach(x=>x.classList.remove('active'));
  const el=$$('#pEps .ep')[+e._i||0];
  if(curAudio){curAudio.pause()}
  curAudio=new Audio(e[1]);curAudio.play().catch(()=>toast('播放失败'));
  toast('播放：'+e[0]);
}

// ---------- 游戏 ----------
function renderGames(){
  $('#gamesGrid').innerHTML=GAMES.map((g,i)=>{
    let inner;
    if(g.emoji)inner=`<span class="gemoji" style="${g.grad?'background:linear-gradient(135deg,'+esc(g.grad)+')':''}">${esc(g.emoji)}</span>`;
    else if(g.icon)inner=`<img src="${esc(g.icon)}" alt="" onerror="this.style.display='none'">`;
    else inner='🎮';
    const badge=g.wx?'<span class="gwx">微信</span>':'';
    return `<div class="gcard focus-target" data-i="${i}">${badge}${inner}<span>${esc(g.name)}</span></div>`;
  }).join('');
  $$('#gamesGrid .gcard').forEach(el=>el.onclick=()=>{
    const g=GAMES[+el.dataset.i];
    if(g.file)location.href=g.file;
    else if(g.remote||g.url)window.open(g.remote||g.url,'_blank');
    else toast('工具资源未找到');
  });
  focusables=$$('.view.active .focus-target');state.focus=0;setFocus(0);
}

// ---------- 拼音 ----------
function renderPinyin(){
  const sm=Object.keys(PINYIN.shengmu||{});
  const zt=Object.keys(PINYIN.zhengti||{});
  const all=[...sm.map(x=>['声母',x]),...zt.map(x=>['整体认读',x])];
  $('#pinyinGrid').innerHTML=all.map(([t,p],i)=>`<div class="gcard focus-target" data-p="${p}" data-t="${t}"><span style="font-size:44px;color:#ffd54a">${esc(p)}</span><span>${t}</span></div>`).join('');
  $$('#pinyinGrid .gcard').forEach(el=>el.onclick=()=>{
    const p=el.dataset.p,src=(PINYIN.shengmu[p]||PINYIN.zhengti[p]);
    if(src){const a=new Audio(src);a.play().catch(()=>toast('播放失败'));toast('发音：'+p)}
    else toast('暂无发音');
  });
  focusables=$$('.view.active .focus-target');state.focus=0;setFocus(0);
}

// ---------- 遥控焦点导航 ----------
function setFocus(i){
  if(!focusables.length)return;
  i=Math.max(0,Math.min(focusables.length-1,i));
  focusables.forEach((el,j)=>el.classList.toggle('focus',j===i));
  state.focus=i;
  const el=focusables[i];
  if(el&&el.scrollIntoView)el.scrollIntoView({block:'nearest',inline:'nearest'});
}
function cols(){
  const g=document.querySelector('.view.active .grid,.view.active .games');
  if(!g)return 6;
  const s=getComputedStyle(g);
  return (s.gridTemplateColumns||'').split(' ').length||6;
}
function onKey(e){
  const k=e.key;
  if(k==='Backspace'||k==='Escape'){
    if($('#player').classList.contains('show')){closePlayer();e.preventDefault()}
    return;
  }
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(k))e.preventDefault();
  if($('#player').classList.contains('show')){
    if(k==='ArrowLeft'||k==='ArrowRight')setFocus(state.focus+(k==='ArrowRight'?1:-1));
    else if(k==='ArrowUp'||k==='ArrowDown')setFocus(state.focus+(k==='ArrowDown'?1:-1));
    else if(k==='Enter'||k===' ')focusables[state.focus]&&focusables[state.focus].click();
    return;
  }
  const c=cols();
  if(k==='ArrowRight')setFocus(state.focus+1);
  else if(k==='ArrowLeft')setFocus(state.focus-1);
  else if(k==='ArrowDown')setFocus(state.focus+c);
  else if(k==='ArrowUp')setFocus(state.focus-c);
  else if(k==='Enter'||k===' '){
    // Tab 切换用独立处理
    const tab=focusables[state.focus];
    if(tab&&tab.dataset.tab)switchView(tab.dataset.tab);
    else if(tab)tab.click();
  }
}
function closePlayer(){
  $('#player').classList.remove('show');
  if(curAudio){curAudio.pause();curAudio=null}
  const v=$('#tvVideo');if(v)v.pause();
  focusables=$$('.view.active .focus-target');state.focus=0;setFocus(0);
}

// ---------- 启动 ----------
async function init(){
  renderTabs();
  $$('#tabs .tab').forEach(el=>el.onclick=()=>switchView(el.dataset.tab));
  $('#pBack').onclick=closePlayer;
  $('#pPlay').onclick=()=>{const v=$('#tvVideo');if(v){v.paused?v.play():v.pause()}else if(curAudio){curAudio.paused?curAudio.play():curAudio.pause()}};
  document.addEventListener('keydown',onKey);
  setInterval(()=>{$('#clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})},30000);
  $('#clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
  await loadData();
  renderCats();
  focusables=$$('.view.active .focus-target');setFocus(0);
  // 更新检测（若 tv-update.js 已加载）
  if(window.TVUpdate)window.TVUpdate.check();
}
document.addEventListener('DOMContentLoaded',init);
})();
