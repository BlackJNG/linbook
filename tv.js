/* 布克AI TV版 —— 遥控焦点导航（一级Tab+二级分类Tab双排贯通）+ 懒加载 */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
let BOOKS=[],GAMES=[],PINYIN={},TOOLS=[];
const CATS=['全部','学习','故事','情商性格','成长启蒙','百科认知','绘本','拼音识字','国学经典'];
let state={cat:'全部',view:'books'};
// 焦点行：行0=顶部一级Tab，行1=二级分类Tab，行2+=内容网格；播放器打开时独立焦点行
let focusRows=[],fr=0,fc=0;
let savedPos={books:[0,0],games:0,pinyin:0}; // 落脚点记忆
let curAudio=null,toolMode=false,wxMode=false;

function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(t._t);t._t=setTimeout(()=>t.classList.remove('show'),1500)}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}

// ---------- 数据加载：core 先行，大数据后台到位后刷新 ----------
function loadData(){
  if(window.TV_TOOLS)TOOLS=window.TV_TOOLS||[];
  if(window.TV_GAMES)GAMES=window.TV_GAMES||[];
  if(window.TV_PINYIN)PINYIN=window.TV_PINYIN||{};
  if(window.TV_BOOKS&&window.TV_BOOKS.length)BOOKS=window.TV_BOOKS;
  return Promise.resolve();
}
function reloadBigData(){
  if(window.TV_BOOKS&&window.TV_BOOKS.length&&BOOKS.length!==window.TV_BOOKS.length){
    BOOKS=window.TV_BOOKS;
    if(state.view==='books')renderBooks();
  }
}
function allBooks(){return [...TOOLS,...BOOKS]}
// 学习工具 -> 本地自建 HTML 映射（自带 tv-remote.js，遥控器可框选点击）
const LOCAL_TOOL={
  t_py:'games/学拼音.html',t_yyb:'games/学音标.html',t_zm:'games/学字母.html',
  t_bh:'games/学笔画.html',t_pp:'games/学偏旁.html',t_sz:'games/学数字.html',
  t_xhy:'games/歇后语常识包.html',t_wxcs:'games/文学常识.html',t_bkcs:'games/百科常识.html',
  t_sp:'games/算盘.html',t_rmb:'games/认识人民币.html',t_fs:'games/分数配对.html',
  t_dbfs:'games/等比分数.html',t_cyc:'games/看视频猜成语.html',t_jp:'games/键盘练习.html'
};

// ---------- 顶部一级 Tab ----------
function renderTabs(){
  const tabs=[['books','书架'],['games','游戏'],['pinyin','拼音']];
  $('#tabs').innerHTML=tabs.map(([k,n])=>`<div class="tab ${k===state.view?'active':''}" data-tab="${k}">${n}</div>`).join('');
  $$('#tabs .tab').forEach(el=>el.onclick=()=>switchView(el.dataset.tab));
}
function switchView(v,keepFocus){
  state.view=v;
  $$('.view').forEach(x=>x.classList.toggle('active',x.id==='view-'+v));
  renderTabs();
  if(v==='books')renderCats();
  if(v==='games')renderGames();
  if(v==='pinyin')renderPinyin();
  // 落脚点：切到一级Tab后焦点落在该 Tab 上
  if(!keepFocus){
    const idx=['books','games','pinyin'].indexOf(v);
    buildFocus({fr:0,fc:Math.max(0,idx)});
  }else buildFocus();
}

// ---------- 二级分类 Tab ----------
function renderCats(keepCatFocus){
  const ci=CATS.indexOf(state.cat);
  $('#cats').innerHTML=CATS.map(c=>`<div class="cat ${c===state.cat?'active':''}" data-cat="${c}">${c}</div>`).join('');
  $$('#cats .cat').forEach((el,i)=>el.onclick=()=>{
    state.cat=el.dataset.cat;renderCats(true);
    // 落脚点：焦点停在刚选中的分类上
    buildFocus({fr:1,fc:i});
  });
  renderBooks(keepCatFocus?{fr:1,fc:Math.max(0,ci)}:null);
}
function renderBooks(pos){
  const all=allBooks();
  const list=(state.cat==='全部')?all:all.filter(b=>b.cat===state.cat);
  const show=list.slice(0,120);
  $('#bookGrid').innerHTML=show.length?show.map((b,i)=>{
    const cov=b.coverUrl||b.cover?`<img src="${esc(b.coverUrl||b.cover)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="ph" style="display:none">📖</span>`:'<span class="ph">📖</span>';
    const tag=b.wx?'<span class="wxdot">微</span>':'';
    return `<div class="card" data-i="${i}"><div class="cover">${cov}${tag}</div><div class="card-name">${esc(b.title)}</div></div>`;
  }).join(''):'<div style="color:var(--sub);font-size:22px">暂无内容</div>';
  $$('#bookGrid .card').forEach(el=>el.onclick=()=>openBook(list[+el.dataset.i],el));
  buildFocus(pos);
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
function openBook(b,fromEl){
  if(!b)return;
  savedPos.lastEl=fromEl||curEl();
  savedPos.lastBook=b;
  // 微信打开提醒（含 初中朗读/课文朗读/汉语听写）
  if(b.wx){openWx(b);return}
  // 学习工具：优先本地自建 HTML（可框选），其次原版链接内嵌
  if(b.cat==='学习'||b.kind==='local'){
    const url=(b.id&&LOCAL_TOOL[b.id])||b.file||(b.kind==='local'?b.url:'');
    if(url){openTool(b,url);return}
    if(b.url){openTool(b,b.url);return}
  }
  // 普通书：播放器（首屏只显示第一集封面，点播放才加载）
  $('#pTitle').textContent=b.title;
  const list=eps(b),src=firstSrc(b);
  $('#player').classList.add('show');toolMode=false;wxMode=false;
  const media=$('#pMedia');
  if(src&&/\.(mp4|m3u8)/i.test(src)){
    media.innerHTML=`<video id="tvVideo" controls playsinline preload="none" poster="${esc(b.coverUrl||b.cover||'')}" src="${esc(src)}"></video>`;
  }else if(src&&/\.(mp3|wav|m4a)/i.test(src)){
    media.innerHTML=`<img src="${esc(b.coverUrl||b.cover||'')}" alt="" style="max-width:60%"><div class="audio-bar">🎵 ${esc(b.title)}</div>`;
  }else if(b.coverUrl||b.cover){
    media.innerHTML=`<img src="${esc(b.coverUrl||b.cover)}" alt="">`;
  }else{
    media.innerHTML='<div style="font-size:120px">📖</div>';
  }
  // 长标题单列规则：集名超过 10 字时强制单列，避免挤压
  const long=list.length&&list.some(e=>String(e[0]||'').length>10);
  $('#pEps').style.gridTemplateColumns=long?'1fr':'1fr';
  $('#pEps').style.width=long?'520px':'440px';
  $('#pEps').innerHTML=list.length?list.map((e,i)=>`<div class="ep ${i===0?'active':''}" data-i="${i}">${i+1}. ${esc(e[0])}</div>`).join(''):'<div class="ep">此书为图文内容</div>';
  $$('#pEps .ep').forEach(el=>el.onclick=()=>playEp(list[+el.dataset.i],+el.dataset.i));
  $('#pPlay').textContent='▶ 播放';
  buildFocus({fr:0,fc:1});
  if(list.length&&/\.mp3/i.test(list[0][1]))playEp(list[0],0,true);
}
function openTool(b,url){
  $('#pTitle').textContent=b.title;
  $('#player').classList.add('show');toolMode=true;wxMode=false;
  $('#pMedia').innerHTML=`<iframe id="tvToolFrame" src="${esc(url)}" style="width:100%;height:100%;border:0;background:#fff" referrerpolicy="no-referrer"></iframe>`;
  $('#pEps').innerHTML=`<div class="ep">方向键/确认键操作页面内容 · 返回键退出</div>`;
  $('#pPlay').textContent='↗ 新窗口';
  buildFocus({fr:0,fc:0});
  toast('方向键框选页面按钮，确认键点击');
}
function openWx(b){
  $('#pTitle').textContent=b.title;
  $('#player').classList.add('show');toolMode=false;wxMode=true;
  const short=(b.url||'').slice(0,90);
  $('#pMedia').innerHTML=`<div style="text-align:center;padding:40px"><div style="font-size:80px">💬</div><div style="font-size:26px;margin-top:20px">这个内容需要在微信里打开</div><div style="font-size:18px;color:var(--sub);margin-top:16px;word-break:break-all">${esc(short)}…</div><div style="font-size:18px;color:var(--sub);margin-top:16px">请在手机微信中打开链接访问</div></div>`;
  $('#pEps').innerHTML=`<div class="ep">返回键退出</div>`;
  $('#pPlay').textContent='↗ 打开链接';
  buildFocus({fr:0,fc:0});
}
function playEp(e,i,silent){
  if(!e)return;
  $$('#pEps .ep').forEach((x,k)=>x.classList.toggle('active',k===i));
  if(curAudio)curAudio.pause();
  curAudio=new Audio(e[1]);curAudio.play().catch(()=>toast('播放失败'));
  $('#pStatus').textContent='正在播放：'+e[0];
  $('#pPlay').textContent='⏸ 暂停';
  if(!silent)toast('播放：'+e[0]);
}
function closePlayer(){
  $('#player').classList.remove('show');toolMode=false;
  const vf=$('#tvToolFrame');if(vf)vf.src='about:blank';
  $('#pMedia').innerHTML='';
  if(curAudio){curAudio.pause();curAudio=null}
  const v=$('#tvVideo');if(v)v.pause();
  // 落脚点：回到打开前的卡片
  const prev=savedPos.lastEl;
  buildFocus(prev&&prev.isConnected?{el:prev}:null);
}

// ---------- 游戏 ----------
function renderGames(){
  $('#gamesGrid').innerHTML=GAMES.map((g,i)=>{
    let inner;
    if(g.emoji)inner=`<span class="gemoji" style="${g.grad?'background:linear-gradient(135deg,'+esc(g.grad)+')':''}">${esc(g.emoji)}</span>`;
    else if(g.icon)inner=`<img src="${esc(g.icon)}" alt="" onerror="this.style.display='none'">`;
    else inner='🎮';
    const badge=g.wx?'<span class="gwx">微信</span>':'';
    return `<div class="gcard" data-i="${i}">${badge}${inner}<span>${esc(g.name)}</span></div>`;
  }).join('');
  $$('#gamesGrid .gcard').forEach(el=>el.onclick=()=>{
    const g=GAMES[+el.dataset.i];
    savedPos.lastEl=el;savedPos.lastBook=g;
    if(g.wx){openWx(g);return}
    if(g.file){openTool(g,g.file);return}
    if(g.remote||g.url){openTool(g,g.remote||g.url);return}
    toast('工具资源未找到');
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

// ---------- 二维焦点导航（含落脚点控制） ----------
function gridCols(){
  const g=document.querySelector('.view.active .grid,.view.active .games');
  if(!g)return 6;
  return (getComputedStyle(g).gridTemplateColumns||'').split(' ').filter(Boolean).length||6;
}
function buildFocus(pos){
  const rows=[];
  const tabs=$$('#tabs .tab');
  const playerOpen=$('#player').classList.contains('show');
  if(playerOpen){
    rows.push($$('#player .pbtn').filter(Boolean));
    const eps=$$('#pEps .ep');if(eps.length&&!toolMode)rows.push(eps);
  }else{
    if(tabs.length)rows.push(tabs);                     // 行0：一级Tab
    const v=$('.view.active');
    if(v&&v.id==='view-books'){
      const cats=$$('#cats .cat');if(cats.length)rows.push(cats); // 行1：二级分类Tab
    }
    if(v){
      const items=[...v.querySelectorAll('.grid>.card,.games>.gcard')];
      const c=gridCols();
      for(let i=0;i<items.length;i+=c)rows.push(items.slice(i,i+c));
    }
  }
  focusRows=rows.filter(r=>r.length);
  if(pos&&pos.el){
    let found=false;
    focusRows.forEach((row,ri)=>row.forEach((el,ci)=>{if(el===pos.el){fr=ri;fc=ci;found=true}}));
    if(!found){fr=0;fc=0}
  }else if(pos&&typeof pos.fr==='number'){
    fr=Math.min(pos.fr,focusRows.length-1);
    fc=Math.min(pos.fc||0,focusRows[fr].length-1);
  }else{
    fr=0;fc=0;
  }
  applyFocus();
}
function applyFocus(){
  // 全局清除旧焦点，确保任何时刻全屏只有一个高亮块（光标移过去底色就跟着移过去）
  $$('.focus').forEach(el=>el.classList.remove('focus'));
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
// 把方向键/确认键转发给内嵌的自建 HTML 页面（tv-remote.js 接管框选）
function forwardToFrame(e){
  if(!toolMode)return false;
  const f=$('#tvToolFrame');if(!f)return false;
  try{
    const doc=f.contentDocument;
    if(doc&&doc.body){
      doc.dispatchEvent(new KeyboardEvent('keydown',{key:e.key,code:e.code,bubbles:true,cancelable:true}));
      return true;
    }
  }catch(err){}
  return false;
}
function onKey(e){
  const k=e.key;
  if(k==='Backspace'||k==='Escape'){
    if($('#player').classList.contains('show')){closePlayer();e.preventDefault()}
    return;
  }
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(k))e.preventDefault();
  // 工具内嵌页：方向键与确认键交给页面自己框选点击
  if(toolMode&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(k)){
    if(forwardToFrame(e))return;
  }
  if(k==='ArrowLeft')move(0,-1);
  else if(k==='ArrowRight')move(0,1);
  else if(k==='ArrowUp')move(-1,0);
  else if(k==='ArrowDown')move(1,0);
  else if(k==='Enter'||k===' '){const el=curEl();if(el)el.click()}
}

// ---------- 启动 ----------
async function init(){
  $('#pBack').onclick=closePlayer;
  $('#pPlay').onclick=()=>{
    const v=$('#tvVideo');
    if(toolMode){const f=$('#tvToolFrame');if(f&&f.src&&f.src!=='about:blank')window.open(f.src,'_blank');return}
    if(wxMode){const b=savedPos.lastBook;if(b&&b.url)window.open(b.url,'_blank');return}
    if(v){v.paused?v.play():v.pause()}
    else if(curAudio){curAudio.paused?curAudio.play():curAudio.pause()}
  };
  document.addEventListener('keydown',onKey);
  window.addEventListener('tv-books-ready',reloadBigData);
  setInterval(()=>{$('#clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'})},30000);
  $('#clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
  await loadData();
  renderTabs();renderCats();buildFocus();
  if(window.TVUpdate)window.TVUpdate.check();
}
document.addEventListener('DOMContentLoaded',init);
})();
