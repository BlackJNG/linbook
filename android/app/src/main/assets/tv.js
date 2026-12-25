/* 布克AI TV版 —— 遥控焦点导航（ES5 兼容，老版 Android WebView 可运行）
 * 一级Tab + 二级分类Tab 双排贯通；首屏用轻量 core 数据秒开，7MB 书库后台异步加载。
 * v1.0.3：修复书名字段(name/title)、Dpad keyCode 兼容、底部提示条、全屏工具页、更新弹窗焦点联动。
 */
(function(){
'use strict';
function $(s){return document.querySelector(s);}
function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s));}
function toArr(nl){return Array.prototype.slice.call(nl);}
function inArr(a,x){return a.indexOf(x)>=0;}
function padNum(n,len){var s=String(n);while(s.length<len)s='0'+s;return s;}
function bt(b){return (b&&(b.title||b.name))||'';}

var BOOKS=[],GAMES=[],PINYIN={},TOOLS=[];
var CATS=['全部','学习','故事','情商性格','成长启蒙','百科认知','绘本','拼音识字','国学经典'];
var state={cat:'全部',view:'books'};
var focusRows=[],fr=0,fc=0;
var savedPos={books:[0,0],games:0,pinyin:0};
var curAudio=null,toolMode=false,wxMode=false;
var bookList=[],rendered=0,PAGE=36;
var touchMode=('ontouchstart' in window)||(navigator.maxTouchPoints>0);
var remoteActive=!touchMode;
var updIdx=0;

function toast(m){
  var t=$('#toast');if(!t)return;
  t.textContent=m;t.classList.add('show');
  clearTimeout(t._t);
  t._t=setTimeout(function(){t.classList.remove('show');},1500);
}
function esc(s){
  return String(s==null?'':s).replace(/[&<>"']/g,function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
  });
}
// 遥控器按键归一化：同时支持标准的 e.key 与 Android TV Dpad keyCode
function normKey(e){
  var k=e.key||'',kc=e.keyCode||e.which||0;
  if(k==='ArrowUp'||k==='DpadUp'||k==='Up'||kc===19)return 'ArrowUp';
  if(k==='ArrowDown'||k==='DpadDown'||k==='Down'||kc===20)return 'ArrowDown';
  if(k==='ArrowLeft'||k==='DpadLeft'||k==='Left'||kc===21)return 'ArrowLeft';
  if(k==='ArrowRight'||k==='DpadRight'||k==='Right'||kc===22)return 'ArrowRight';
  if(k==='Enter'||k==='DpadCenter'||k==='OK'||k==='Accept'||k==='Select'||kc===23||kc===66)return 'Enter';
  if(k===' '||k==='Space'||kc===62)return 'Enter';
  if(k==='Back'||k==='Escape'||k==='Backspace'||kc===4||kc===461)return 'Back';
  return k;
}
function keyCodeOf(k){
  if(k==='ArrowUp')return 19;
  if(k==='ArrowDown')return 20;
  if(k==='ArrowLeft')return 21;
  if(k==='ArrowRight')return 22;
  if(k==='Enter')return 23;
  return 0;
}

// ---------- 数据：core 先行，大数据首屏后异步加载 ----------
function loadCore(){
  if(window.TV_TOOLS)TOOLS=window.TV_TOOLS||[];
  if(window.TV_GAMES)GAMES=window.TV_GAMES||[];
  if(window.TV_PINYIN)PINYIN=window.TV_PINYIN||{};
  if(window.TV_BOOKS&&window.TV_BOOKS.length)BOOKS=window.TV_BOOKS;
}
function reloadBigData(){
  if(window.TV_BOOKS&&window.TV_BOOKS.length&&BOOKS.length!==window.TV_BOOKS.length){
    BOOKS=window.TV_BOOKS;
    if(state.view==='books')renderBooks();
  }
}
function loadBigData(){
  var s=document.createElement('script');
  s.src='data/appdata.js';
  s.onload=function(){reloadBigData();};
  document.body.appendChild(s);
}
function allBooks(){return TOOLS.concat(BOOKS);}

// 学习工具 -> 本地自建 HTML 映射（自带 tv-remote.js，遥控器可框选点击）
var LOCAL_TOOL={
  t_py:'games/学拼音.html',t_yyb:'games/学音标.html',t_zm:'games/学字母.html',
  t_bh:'games/学笔画.html',t_pp:'games/学偏旁.html',t_sz:'games/学数字.html',
  t_xhy:'games/歇后语常识包.html',t_wxcs:'games/文学常识.html',t_bkcs:'games/百科常识.html',
  t_sp:'games/算盘.html',t_rmb:'games/认识人民币.html',t_fs:'games/分数配对.html',
  t_dbfs:'games/等比分数.html',t_cyc:'games/看视频猜成语.html',t_jp:'games/键盘练习.html'
};

// ---------- 顶部一级 Tab ----------
var TAB_DEF=[['books','书架'],['games','游戏'],['pinyin','拼音']];
function renderTabs(){
  var html='';
  for(var i=0;i<TAB_DEF.length;i++){
    var k=TAB_DEF[i][0],n=TAB_DEF[i][1];
    html+='<div class="tab '+(k===state.view?'active':'')+'" data-tab="'+k+'">'+n+'</div>';
  }
  $('#tabs').innerHTML=html;
  $$('#tabs .tab').forEach(function(el){
    el.onclick=function(){switchView(el.getAttribute('data-tab'));};
  });
}
function switchView(v,keepFocus){
  state.view=v;
  $$('.view').forEach(function(x){x.classList.toggle('active',x.id==='view-'+v);});
  renderTabs();
  if(v==='books')renderCats();
  else if(v==='games')renderGames();
  else if(v==='pinyin')renderPinyin();
  if(!keepFocus){
    buildFocus({fr:0,fc:Math.max(0,inArr(['books','games','pinyin'],v)?['books','games','pinyin'].indexOf(v):0)});
  }else buildFocus();
}

// ---------- 二级分类 Tab ----------
function renderCats(keepCatFocus){
  var ci=CATS.indexOf(state.cat),html='';
  for(var i=0;i<CATS.length;i++){
    html+='<div class="cat '+(CATS[i]===state.cat?'active':'')+'" data-cat="'+esc(CATS[i])+'">'+esc(CATS[i])+'</div>';
  }
  $('#cats').innerHTML=html;
  $$('#cats .cat').forEach(function(el,i){
    el.onclick=function(){
      state.cat=el.getAttribute('data-cat');
      renderCats(true);
      buildFocus({fr:1,fc:i});
    };
  });
  renderBooks(keepCatFocus?{fr:1,fc:Math.max(0,ci)}:null);
}
function cardHtml(b,i){
  var cov0=b.coverUrl||b.cover;
  var cov=cov0?'<img src="'+esc(cov0)+'" alt="" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'block\'"><span class="ph" style="display:none"></span>':'<span class="ph"></span>';
  var tag=b.wx?'<span class="wxdot">微</span>':'';
  return '<div class="card" data-i="'+i+'"><div class="cover">'+cov+tag+'</div><div class="card-name">'+esc(bt(b)||'绘本')+'</div></div>';
}
function bindCards(){
  $$('#bookGrid .card').forEach(function(el){
    el.onclick=function(){openBook(bookList[+el.getAttribute('data-i')],el);};
  });
}
function renderBooks(pos){
  var all=allBooks();
  bookList=(state.cat==='全部')?all:all.filter(function(b){return b.cat===state.cat;});
  rendered=0;
  var box=$('#bookGrid');
  box.innerHTML='';
  box.onscroll=function(){
    if(box.scrollTop+box.clientHeight>=box.scrollHeight-260)appendBooks();
  };
  appendBooks();
  buildFocus(pos);
}
function appendBooks(){
  if(rendered>=bookList.length)return;
  var end=Math.min(rendered+PAGE,bookList.length),html='';
  for(var i=rendered;i<end;i++)html+=cardHtml(bookList[i],i);
  var tmp=document.createElement('div');
  tmp.innerHTML=html;
  var box=$('#bookGrid');
  while(tmp.firstChild)box.appendChild(tmp.firstChild);
  rendered=end;
  bindCards();
  if(remoteActive)buildFocus({fr:fr,fc:fc});
}

// ---------- 播放器 / 内容打开 ----------
function firstSrc(b){
  if(b.eps&&b.eps.length)return b.eps[0][1];
  if(b.tpl){
    var t=b.tpl[0],n=b.tpl[1][0];
    return t.replace(/\{N:0(\d+)d\}/,function(m){return padNum(n,+m.match(/\d+/)[0]);});
  }
  return '';
}
function eps(b){
  if(b.eps)return b.eps;
  if(b.tpl){
    var t=b.tpl[0],nums=b.tpl[1],names=b.tpl[2];
    return nums.map(function(n,i){
      var nm=names?names[i]:('第'+(i+1)+'集');
      return [nm,t.replace(/\{N:0(\d+)d\}/,function(m){return padNum(n,+m.match(/\d+/)[0]);})];
    });
  }
  return [];
}
function openBook(b,fromEl){
  if(!b)return;
  savedPos.lastEl=fromEl||curEl();
  savedPos.lastBook=b;
  if(b.wx){openWx(b);return;}
  if(b.cat==='学习'||b.kind==='local'){
    var url=(b.id&&LOCAL_TOOL[b.id])||b.file||(b.kind==='local'?b.url:'');
    if(url){openTool(b,url);return;}
    if(b.url){openTool(b,b.url);return;}
  }
  // 若存在本地视频/音频链接，仍按原逻辑在播放器展示
  $('#pTitle').textContent=bt(b);
  var list=eps(b),src=firstSrc(b);
  $('#player').classList.add('show');
  $('#player').classList.remove('full');
  toolMode=false;wxMode=false;
  var media=$('#pMedia'),cover=b.coverUrl||b.cover||'';
  if(src&&/\.(mp4|m3u8)/i.test(src)){
    media.innerHTML='<video id="tvVideo" controls playsinline preload="none" poster="'+esc(cover)+'" src="'+esc(src)+'"></video>';
  }else if(src&&/\.(mp3|wav|m4a)/i.test(src)){
    media.innerHTML='<img src="'+esc(cover)+'" alt="" style="max-width:70%;max-height:100%">';
  }else if(cover){
    media.innerHTML='<img src="'+esc(cover)+'" alt="">';
  }else{
    media.innerHTML='<div style="font-size:120px">📖</div>';
  }
  var long=false;
  for(var i=0;i<list.length;i++){if(String(list[i][0]||'').length>10){long=true;break;}}
  $('#pEps').style.gridTemplateColumns='1fr';
  $('#pEps').style.width=long?'520px':'440px';
  var eph='';
  if(list.length){
    for(var j=0;j<list.length;j++){
      eph+='<div class="ep '+(j===0?'active':'')+'" data-i="'+j+'">'+(j+1)+'. '+esc(list[j][0])+'</div>';
    }
  }else eph='<div class="ep">此书为图文内容</div>';
  $('#pEps').innerHTML=eph;
  $$('#pEps .ep').forEach(function(el){
    el.onclick=function(){playEp(list[+el.getAttribute('data-i')],+el.getAttribute('data-i'));};
  });
  $('#pPlay').textContent='▶ 播放';
  buildFocus({fr:0,fc:1});
  if(list.length&&/\.mp3/i.test(list[0][1]))playEp(list[0],0,true);
}
function openTool(b,url){
  $('#pTitle').textContent=bt(b);
  $('#player').classList.add('show');
  $('#player').classList.add('full');
  toolMode=true;wxMode=false;
  var f=document.createElement('iframe');
  f.id='tvToolFrame';
  f.style.cssText='width:100%;height:100%;border:0;background:#fff';
  f.setAttribute('referrerpolicy','no-referrer');
  f.onload=function(){try{if(f.contentWindow&&f.contentWindow.__tvRemoteActivate)f.contentWindow.__tvRemoteActivate();}catch(e){}};
  f.src=url;
  $('#pMedia').innerHTML='';
  $('#pMedia').appendChild(f);
  $('#pEps').innerHTML='';
  $('#pPlay').textContent='↗ 新窗口';
  buildFocus({fr:0,fc:0});
  if(!remoteActive)remoteActive=true;
  // 本地同源页面直接进入 iframe 遥控模式，隐藏外层焦点框
  try{
    var doc=f&&f.contentDocument;
    if(doc&&doc.body){focusRows=[];applyFocus();}
  }catch(e){}
}
function openWx(b){
  $('#pTitle').textContent=bt(b);
  $('#player').classList.add('show');
  $('#player').classList.add('full');
  toolMode=false;wxMode=true;
  var short=(b.url||'').slice(0,110);
  $('#pMedia').innerHTML='<div class="wx-tip"><div class="wx-ico">💬</div><div class="wx-h">这个内容需要在微信里打开</div><div class="wx-u">'+esc(short)+'</div><div class="wx-u">请在手机微信中打开链接访问；TV 上可按「↗ 打开链接」尝试。</div></div>';
  $('#pEps').innerHTML='';
  $('#pPlay').textContent='↗ 打开链接';
  buildFocus({fr:0,fc:0});
}
// 全局唯一音频：播放新音频前先停掉上一个，避免多个重叠
function playAudio(src){
  stopAudio();
  if(!src)return null;
  var a=new Audio(src);
  curAudio=a;
  try{
    var p=a.play();
    if(p&&p.catch)p.catch(function(){toast('播放失败');});
  }catch(e){toast('播放失败');}
  return a;
}
function stopAudio(){
  if(curAudio){try{curAudio.pause();curAudio.currentTime=0;}catch(e){}curAudio=null;}
  var v=$('#tvVideo');if(v){try{v.pause();}catch(e){}}
}
function playEp(e,i,silent){
  if(!e)return;
  $$('#pEps .ep').forEach(function(x,k){x.classList.toggle('active',k===i);});
  playAudio(e[1]);
  $('#pPlay').textContent='⏸ 暂停';
  if(!silent)toast('播放：'+e[0]);
}
function closePlayer(){
  $('#player').classList.remove('show');
  $('#player').classList.remove('full');
  toolMode=false;wxMode=false;
  var vf=$('#tvToolFrame');if(vf)vf.src='about:blank';
  $('#pMedia').innerHTML='';
  stopAudio();
  var prev=savedPos.lastEl;
  buildFocus(prev&&prev.isConnected?{el:prev}:null);
}

// ---------- 游戏 ----------
function renderGames(){
  var html='';
  for(var i=0;i<GAMES.length;i++){
    var g=GAMES[i],inner;
    if(g.emoji)inner='<span class="gemoji" style="'+(g.grad?'background:linear-gradient(135deg,'+esc(g.grad)+')':'')+'">'+esc(g.emoji)+'</span>';
    else if(g.icon)inner='<img src="'+esc(g.icon)+'" alt="" onerror="this.style.display=\'none\'">';
    else inner='🎮';
    var badge=g.wx?'<span class="gwx">微信</span>':'';
    html+='<div class="gcard" data-i="'+i+'">'+badge+inner+'<span>'+esc(g.name)+'</span></div>';
  }
  $('#gamesGrid').innerHTML=html;
  $$('#gamesGrid .gcard').forEach(function(el){
    el.onclick=function(){
      var g=GAMES[+el.getAttribute('data-i')];
      savedPos.lastEl=el;savedPos.lastBook=g;
      if(g.wx){openWx(g);return;}
      if(g.file){openTool(g,g.file);return;}
      if(g.remote||g.url){openTool(g,g.remote||g.url);return;}
      toast('工具资源未找到');
    };
  });
  buildFocus();
}

// ---------- 拼音 ----------
function renderPinyin(){
  var sm=Object.keys(PINYIN.shengmu||{});
  var zt=Object.keys(PINYIN.zhengti||{});
  var all=[];
  for(var i=0;i<sm.length;i++)all.push(['声母',sm[i]]);
  for(var j=0;j<zt.length;j++)all.push(['整体认读',zt[j]]);
  var html='';
  for(var k=0;k<all.length;k++){
    html+='<div class="gcard" data-p="'+esc(all[k][1])+'" data-t="'+esc(all[k][0])+'"><span style="font-size:44px;color:#ffd54a">'+esc(all[k][1])+'</span><span>'+esc(all[k][0])+'</span></div>';
  }
  $('#pinyinGrid').innerHTML=html;
  $$('#pinyinGrid .gcard').forEach(function(el){
    el.onclick=function(){
      var p=el.getAttribute('data-p'),src=PINYIN.shengmu[p]||PINYIN.zhengti[p];
      if(src){playAudio(src);toast('发音：'+p);}
      else toast('暂无发音');
    };
  });
  buildFocus();
}

// ---------- 二维焦点导航（含落脚点控制） ----------
function gridCols(){
  var g=document.querySelector('.view.active .grid,.view.active .games');
  if(!g)return 6;
  var cs=getComputedStyle(g).gridTemplateColumns||'';
  var parts=cs.split(' ').filter(function(x){return !!x;});
  return parts.length||6;
}
function buildFocus(pos){
  // 更新弹窗显示时，焦点只归弹窗按钮，避免后台书库加载重建焦点把弹窗光标清掉
  if(updOpen()){syncUpdFocus();return;}
  var rows=[];
  var playerOpen=$('#player').classList.contains('show');
  if(playerOpen){
    rows.push($$('#player .pbtn').filter(function(x){return !!x;}));
    var eps=$$('#pEps .ep');
    if(eps.length&&!toolMode&&!wxMode)rows.push(eps);
  }else{
    var tabs=$$('#tabs .tab');
    var badge=$('#verBadge');
    if(tabs.length){
      var trow=toArr(tabs);
      if(badge)trow.push(badge);
      rows.push(trow);
    }
    var v=$('.view.active');
    if(v&&v.id==='view-books'){
      var cats=$$('#cats .cat');
      if(cats.length)rows.push(cats);
    }
    if(v){
      var items=toArr(v.querySelectorAll('.grid>.card,.games>.gcard'));
      var c=gridCols();
      for(var i=0;i<items.length;i+=c)rows.push(items.slice(i,i+c));
    }
  }
  focusRows=[];
  for(var r=0;r<rows.length;r++){if(rows[r].length)focusRows.push(rows[r]);}
  if(pos&&pos.el){
    var found=false;
    for(var ri=0;ri<focusRows.length;ri++){
      for(var ci=0;ci<focusRows[ri].length;ci++){
        if(focusRows[ri][ci]===pos.el){fr=ri;fc=ci;found=true;}
      }
    }
    if(!found){fr=0;fc=0;}
  }else if(pos&&typeof pos.fr==='number'){
    fr=Math.min(pos.fr,focusRows.length-1);
    if(fr<0)fr=0;
    fc=Math.min(pos.fc||0,focusRows[fr]?focusRows[fr].length-1:0);
  }else{
    fr=0;fc=0;
  }
  applyFocus();
}
function applyFocus(){
  $$('.focus').forEach(function(el){if(!el.classList.contains('upd-btn'))el.classList.remove('focus');});
  if(!remoteActive)return;
  if(updOpen()){syncUpdFocus();return;}
  for(var ri=0;ri<focusRows.length;ri++){
    for(var ci=0;ci<focusRows[ri].length;ci++){
      if(ri===fr&&ci===fc)focusRows[ri][ci].classList.add('focus');
    }
  }
  var el=curEl();
  if(el&&el.scrollIntoView){try{el.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){}}
}
function curEl(){return focusRows[fr]&&focusRows[fr][fc];}
function move(dr,dc){
  if(!focusRows.length)return;
  if(dc){
    var row=focusRows[fr];
    fc=Math.max(0,Math.min(row.length-1,fc+dc));
  }else{
    var nr=fr+dr;
    if(nr<0||nr>=focusRows.length)return;
    fr=nr;fc=Math.min(fc,focusRows[fr].length-1);
  }
  applyFocus();
}
// 把方向键/确认键转发给内嵌的自建 HTML 页面（tv-remote.js 接管框选）
function forwardToFrame(e,k){
  if(!toolMode)return false;
  var f=$('#tvToolFrame');if(!f)return false;
  try{
    var doc=f.contentDocument;
    if(doc&&doc.body){
      var kc=keyCodeOf(k),ev;
      if(typeof KeyboardEvent==='function'){
        ev=new KeyboardEvent('keydown',{key:k,code:e.code||'',bubbles:true,cancelable:true,keyCode:kc,which:kc});
      }else{
        ev=document.createEvent('Event');ev.initEvent('keydown',true,true);ev.key=k;ev.code=e.code||'';
      }
      try{ev.keyCode=kc;ev.which=kc;}catch(err2){}
      doc.dispatchEvent(ev);
      return true;
    }
  }catch(err){}
  return false;
}
// 更新弹窗焦点（供 tv-update.js 调用）
function syncUpdFocus(){
  var btns=$$('#updBtns .upd-btn');
  if(!btns.length)return;
  if(updIdx>=btns.length)updIdx=0;
  for(var i=0;i<btns.length;i++)btns[i].classList.toggle('focus',i===updIdx);
}
function updOpen(){return !!($('#updMask')&&$('#updMask').classList.contains('show'));}
window.TVFocus={syncUpd:syncUpdFocus,updOpen:updOpen,rebuild:function(){buildFocus();}};

function onKey(e){
  var k=normKey(e);
  // 更新弹窗显示时，方向键/确认键只操作弹窗按钮
  if(updOpen()){
    var btns=$$('#updBtns .upd-btn');
    if(btns.length){
      if(k==='ArrowLeft'||k==='ArrowUp'){updIdx=(updIdx-1+btns.length)%btns.length;syncUpdFocus();e.preventDefault();return;}
      if(k==='ArrowRight'||k==='ArrowDown'){updIdx=(updIdx+1)%btns.length;syncUpdFocus();e.preventDefault();return;}
      if(k==='Enter'){e.preventDefault();syncUpdFocus();btns[updIdx].click();return;}
      if(k==='Back'){e.preventDefault();var m=$('#updMask');if(m)m.classList.remove('show');buildFocus();return;}
    }
    return;
  }
  if(k==='Back'){
    // 工具页内若有详情弹窗/数字选择，先由子页关闭，再退出播放器
    if(toolMode){
      try{
        var td=$('#tvToolFrame')&&$('#tvToolFrame').contentDocument;
        if(td&&td.defaultView&&td.defaultView.__tvRemoteBack&&td.defaultView.__tvRemoteBack()){
          e.preventDefault();return;
        }
      }catch(err){}
    }
    if($('#player').classList.contains('show')){closePlayer();e.preventDefault();}
    return;
  }
  if(inArr(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'],k)){
    e.preventDefault();
    if(!remoteActive&&k!=='Enter'){remoteActive=true;buildFocus({fr:fr,fc:fc});}
  }
  if(toolMode&&inArr(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'],k)){
    if(forwardToFrame(e,k))return;
    // 跨域外链不可转发：回退到外层按钮焦点
    if(!focusRows.length)buildFocus({fr:0,fc:0});
  }
  if(k==='ArrowLeft')move(0,-1);
  else if(k==='ArrowRight')move(0,1);
  else if(k==='ArrowUp')move(-1,0);
  else if(k==='ArrowDown')move(1,0);
  else if(k==='Enter'){var el=curEl();if(el)el.click();}
}

// ---------- 启动（不等 7MB 大数据，首屏立即渲染） ----------
var inited=false;
function init(){
  if(inited)return;inited=true;
  loadCore();
  $('#pBack').onclick=closePlayer;
  $('#pPlay').onclick=function(){
    var v=$('#tvVideo');
    if(toolMode){var f=$('#tvToolFrame');if(f&&f.src&&f.src!=='about:blank')window.open(f.src,'_blank');return;}
    if(wxMode){var b=savedPos.lastBook;if(b&&b.url)window.open(b.url,'_blank');return;}
    if(v){if(v.paused)v.play();else v.pause();}
    else if(curAudio){if(curAudio.paused)curAudio.play();else curAudio.pause();}
  };
  document.addEventListener('keydown',onKey);
  window.addEventListener('tv-books-ready',reloadBigData);
  setInterval(function(){
    var d=new Date();
    $('#clock').textContent=(d.getHours()<10?'0':'')+d.getHours()+':'+(d.getMinutes()<10?'0':'')+d.getMinutes();
  },30000);
  var d0=new Date();
  $('#clock').textContent=(d0.getHours()<10?'0':'')+d0.getHours()+':'+(d0.getMinutes()<10?'0':'')+d0.getMinutes();
  renderTabs();renderCats();buildFocus();
  var badge=$('#verBadge');
  if(badge)badge.onclick=function(){if(window.TVUpdate)window.TVUpdate.check(true);};
  if(window.TVUpdate)window.TVUpdate.check(false);
  setTimeout(loadBigData,600);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);
else init();
})();
