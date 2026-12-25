/* 布克AI TV · 通用遥控器导航 v1.0.5
 * 模式分流：
 *  - study  ：学习/常识类（学拼音/学字母/学数字/学笔画/学偏旁/学音标/歇后语/百科/文学/等比分数/分数配对）
 *             不出黄框光标，用淡蓝选中条；方向键切换即发音，确认键打开详情，返回键先关详情
 *  - direct ：舒尔特方格等（默认无光标，方向键直接上下左右移动格，确认键触发 mousedown）
 *  - grid   ：canvas 棋盘类（五子棋/围棋）虚拟光标吸附交叉点，方向键按格移动，精确落子
 *  - cursor ：其他游戏类（黄框 + 无候选时虚拟光标，确认键派发完整指针事件）
 * 兼容 e.key 与 Android TV Dpad keyCode；全局单音频；返回键交回 TV 外壳。
 */
(function(){
'use strict';
if(window.__tvRemote)return;window.__tvRemote=true;
// 全局单音频：任何 new Audio() 都先停掉上一个，防止多个发音重叠
try{
  var OrigAudio=window.Audio,lastAudio=null;
  function SingleAudio(src){
    if(lastAudio){try{lastAudio.pause();}catch(e){}}
    var a=new OrigAudio(src);
    lastAudio=a;
    return a;
  }
  SingleAudio.prototype=OrigAudio.prototype;
  window.Audio=SingleAudio;
}catch(e){}

var FILE='';
try{FILE=decodeURIComponent(location.pathname.split('/').pop()||'').toLowerCase();}
catch(e){FILE=(location.pathname.split('/').pop()||'').toLowerCase();}
var STUDY=['学拼音.html','学数字.html','学字母.html','学笔画.html','学偏旁.html','学音标.html','歇后语常识包.html','百科常识.html','文学常识.html','等比分数.html','分数配对.html'];
var DIRECT=['舒尔特方格.html'];
// 棋盘交叉点吸附配置：base 为画布内部绘图尺寸，pad 为边缘留白，n 为路数
var GRID={
  '五子棋.html':{
    sel:'#board',n:15,pad:20,
    base:function(c){return parseFloat(c.style.width)||600;},
    ready:function(){var m=document.getElementById('modal-start');return !m||!m.classList.contains('active');}
  },
  '围棋.html':{
    sel:'#boardCanvas',n:19,pad:72,
    base:function(){return 960;},
    ready:function(){return true;}
  }
};
function inArr(a,x){return a.indexOf(x)>=0;}
var MODE=inArr(STUDY,FILE)?'study':(inArr(DIRECT,FILE)?'direct':'cursor');
var GRID_CFG=GRID[FILE]||null;

var STYLE_ID='__tv_remote_style';
function injectStyle(){
  if(document.getElementById(STYLE_ID))return;
  var s=document.createElement('style');s.id=STYLE_ID;
  var sel='.tv-focus{outline:3px solid #ffd54a !important;outline-offset:1px !important;box-shadow:0 0 0 3px rgba(255,213,74,.28) !important;border-radius:8px !important;position:relative;z-index:9998 !important;background-image:none !important;}'+
    '.tv-focus::after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(255,213,74,.10);pointer-events:none;border-radius:inherit;}'+
    '.tv-sel{outline:3px solid #007aff !important;outline-offset:1px !important;box-shadow:0 0 0 3px rgba(0,122,255,.16) !important;border-radius:8px !important;position:relative;z-index:9998 !important;background:rgba(0,122,255,.10) !important;}'+
    '#tvPointer{position:fixed;width:26px;height:26px;margin-left:-13px;margin-top:-13px;border:3px solid #ffd54a;border-radius:7px;background:rgba(255,213,74,.20);box-shadow:0 0 0 2px rgba(0,0,0,.45);pointer-events:none;z-index:99999;display:none;}'+
    '#tvPointer:after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin-left:-3px;margin-top:-3px;background:#ffd54a;border-radius:50%;}';
  s.textContent=sel;
  (document.head||document.documentElement).appendChild(s);
  if(MODE==='cursor'){
    var d=document.createElement('div');d.id='tvPointer';
    (document.body||document.documentElement).appendChild(d);
  }
}
function pointer(){return document.getElementById('tvPointer');}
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
var active=false,cur=null,mode='snap',px=0,py=0,gx=0,gy=0;
var SEL_CURSOR='button,a[href],.card,.ep,.tab,.cat,[onclick],[role="button"],input:not([type="hidden"]),select,textarea,[data-tv],li,td,.choice,.option,.cell';
var SEL_STUDY='.card,.chip,.tab,.item,.category-tab,.list-item,button,[onclick],[role="button"]';
var SEL_DIRECT='.grid-cell,.cell,.tile,[data-value]';
function sel(){return MODE==='study'?SEL_STUDY:(MODE==='direct'?SEL_DIRECT:SEL_CURSOR);}
var NAV=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'];
function candidates(){
  try{
    var all=Array.prototype.slice.call(document.querySelectorAll(sel()));
    return all.filter(function(el){
      var p=el.parentNode,hide=false;
      while(p&&p.nodeType===1){
        var st=p.getAttribute('style')||'';
        var cn=typeof p.className==='string'?p.className:'';
        if(/display\s*:\s*none/.test(st)||/(^|\s)hidden(\s|$)/.test(cn)){hide=true;break;}
        p=p.parentNode;
      }
      if(hide)return false;
      var cs=getComputedStyle(el);
      if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0')return false;
      var r=el.getBoundingClientRect();
      return r.width>8&&r.height>8;
    });
  }catch(e){return[];}
}
function center(el){var r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};}
function clear(){if(cur)cur.classList.remove('tv-focus','tv-sel');cur=null;}
function focusEl(el){
  if(!el)return;
  clear();cur=el;el.classList.add(MODE==='cursor'?'tv-focus':'tv-sel');injectStyle();
  try{el.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){}
}
function hidePointer(){var p=pointer();if(p)p.style.display='none';}
function showPointer(x,y){
  injectStyle();var p=pointer();if(!p)return;
  mode='free';px=Math.max(10,Math.min(window.innerWidth-10,x));
  py=Math.max(10,Math.min(window.innerHeight-10,y));
  p.style.left=px+'px';p.style.top=py+'px';p.style.display='block';
}
// 棋盘几何：返回画布矩形与交叉点屏幕坐标换算
function gridGeom(){
  if(!GRID_CFG)return null;
  try{
    var c=document.querySelector(GRID_CFG.sel);
    if(!c||GRID_CFG.ready&&!GRID_CFG.ready())return null;
    var r=c.getBoundingClientRect();
    if(r.width<180||r.height<180)return null;
    var base=GRID_CFG.base(c);
    var cell=(base-GRID_CFG.pad*2)/(GRID_CFG.n-1);
    var step=cell*r.width/base;
    return {el:c,rect:r,base:base,cell:cell,step:step,n:GRID_CFG.n,
            x0:r.left+GRID_CFG.pad*r.width/base,
            y0:r.top+GRID_CFG.pad*r.height/base};
  }catch(e){return null;}
}
function gridPoint(g,i,j){
  return {x:g.x0+j*g.step,y:g.y0+i*g.step};
}
// 把光标落到指定交叉点
function showGrid(i,j){
  var g=gridGeom();if(!g)return false;
  i=Math.max(0,Math.min(g.n-1,i));j=Math.max(0,Math.min(g.n-1,j));
  gx=i;gy=j;
  var pt=gridPoint(g,i,j);
  clear();showPointer(pt.x,pt.y);
  return true;
}
// 点击精确交叉点：派发带准确 clientX/clientY 的指针事件到 canvas
function tapGrid(){
  var g=gridGeom();if(!g)return;
  var pt=gridPoint(g,gx,gy),x=pt.x,y=pt.y,t=g.el;
  function ev(type){
    var e;
    try{e=new MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,view:window});}
    catch(err){e=document.createEvent('MouseEvents');e.initMouseEvent(type,true,true,window,0,0,0,x,y,false,false,false,false,0,null);}
    try{e.clientX=x;e.clientY=y;}catch(err2){}
    return e;
  }
  try{t.dispatchEvent(ev('pointerdown'));}catch(e){}
  try{t.dispatchEvent(ev('mousedown'));}catch(e){}
  try{
    var te=document.createEvent('Event');te.initEvent('touchstart',true,true);
    var p={clientX:x,clientY:y,pageX:x+window.pageXOffset,pageY:y+window.pageYOffset,identifier:0,target:t};
    te.touches=[p];te.changedTouches=[p];te.targetTouches=[p];
    t.dispatchEvent(te);
  }catch(e){}
  try{t.dispatchEvent(ev('pointerup'));}catch(e){}
  try{t.dispatchEvent(ev('mouseup'));}catch(e){}
  try{t.dispatchEvent(ev('click'));}catch(e){}
}
function nearest(dx,dy){
  var list=candidates();if(!list.length)return null;
  var base=cur?center(cur):{x:window.innerWidth/2,y:window.innerHeight/2};
  var best=null,bestScore=Infinity;
  for(var i=0;i<list.length;i++){
    var el=list[i];
    if(el===cur)continue;
    var c=center(el);
    var vx=c.x-base.x,vy=c.y-base.y;
    if(dx<0&&vx>=-4)continue;
    if(dx>0&&vx<=4)continue;
    if(dy<0&&vy>=-4)continue;
    if(dy>0&&vy<=4)continue;
    var main=Math.abs(dx?vx:vy);
    var cross=Math.abs(dx?vy:vx);
    var score=main+cross*2.4;
    if(score<bestScore){bestScore=score;best=el;}
  }
  return best;
}
function fire(el){
  if(!el)return;
  // 兼容仅监听 mousedown/touchstart 的网格游戏
  try{
    var r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
    el.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true,clientX:x,clientY:y}));
  }catch(e){}
  try{el.click();}catch(e3){}
}
function tapAt(x,y){
  var el;
  try{el=document.elementFromPoint(x,y);}catch(e){el=null;}
  if(!el)return;
  var clickable=el;
  while(clickable&&clickable!==document.body&&!inArr(SEL_CURSOR,clickable.tagName.toLowerCase())&&!clickable.getAttribute('onclick')&&!clickable.hasAttribute('role')){
    clickable=clickable.parentNode;
  }
  var t=el;
  function ev(type,bubbles){
    var e;
    try{e=new MouseEvent(type,{bubbles:bubbles,cancelable:true,clientX:x,clientY:y,view:window});}
    catch(err){e=document.createEvent('MouseEvents');e.initMouseEvent(type,bubbles,true,window,0,0,0,x,y,false,false,false,false,0,null);}
    try{e.clientX=x;e.clientY=y;}catch(err2){}
    return e;
  }
  try{t.dispatchEvent(ev('pointerdown',true));}catch(e){}
  try{t.dispatchEvent(ev('mousedown',true));}catch(e){}
  try{
    var te=document.createEvent('Event');te.initEvent('touchstart',true,true);
    var pt={clientX:x,clientY:y,pageX:x+window.pageXOffset,pageY:y+window.pageYOffset,identifier:0,target:t};
    te.touches=[pt];te.changedTouches=[pt];te.targetTouches=[pt];
    t.dispatchEvent(te);
  }catch(e){}
  try{t.dispatchEvent(ev('pointerup',true));}catch(e){}
  try{t.dispatchEvent(ev('mouseup',true));}catch(e){}
  if(clickable&&clickable!==document.body&&clickable.click){try{clickable.click();}catch(e){}}
  else{try{t.dispatchEvent(ev('click',true));}catch(e){}}
}
// 学习类：方向键切换时自动播放该卡片发音
function studySpeak(el){
  try{
    var spk=el.querySelector&&el.querySelector('.spk');
    if(spk){spk.click();return;}
    var oc=el.getAttribute&&el.getAttribute('onclick')||'';
    var m=oc.match(/openD\((\d+)\)/);
    if(m&&typeof window.playMp3==='function'){
      var arr=(typeof DATA!=='undefined'&&DATA[m[1]])||(typeof CARDS!=='undefined'&&CARDS[m[1]]);
      if(arr&&(arr.pronounce||arr.mp3||arr.audio)){window.playMp3(arr.pronounce||arr.mp3||arr.audio,arr.upper||arr.title||'');}
    }
  }catch(e){}
}
// 返回键：若页面内有打开的弹窗则先关闭，否则交回 TV 外壳
function closeInnerPopup(){
  try{
    if(typeof window.closeD==='function'){
      var d=document.getElementById('detail');
      if(d&&d.classList.contains('show')){window.closeD();return true;}
    }
    var pops=document.querySelectorAll('.detail.show,.mask.show,.modal.show,[class*=modal].show,[class*=overlay].show,.modal.active');
    for(var i=0;i<pops.length;i++){
      var p=pops[i];
      var btn=p.querySelector('.close,[class*=close]');
      if(btn){btn.click();return true;}
      p.classList.remove('show','active');return true;
    }
  }catch(e){}
  return false;
}
window.__tvRemoteBack=function(){return closeInnerPopup();};
function goBack(){
  if(closeInnerPopup())return;
  var handled=false;
  try{
    if(window.parent&&window.parent!==window){
      var b=window.parent.document.getElementById('pBack');
      if(b){b.click();handled=true;}
    }
  }catch(err){}
  if(!handled){try{window.parent.postMessage({type:'tv-back'},'*');}catch(err2){}}
}
window.__tvRemoteActivate=function(){active=true;injectStyle();if(!cur&&mode==='snap')activateFirst();};
function activateFirst(){
  var c=candidates();
  if(c.length)focusEl(c[0]);
  else if(GRID_CFG)showGrid(Math.floor(GRID_CFG.n/2),Math.floor(GRID_CFG.n/2));
  else if(MODE==='cursor')showPointer(window.innerWidth/2,window.innerHeight/2);
}
function onKey(e){
  var k=normKey(e);
  if(inArr(NAV,k))e.preventDefault();
  if(k==='Back'){goBack();return;}
  if(!inArr(NAV,k))return;
  active=true;injectStyle();
  // 棋盘类：开局后自动进入交叉点吸附模式
  if(GRID_CFG&&gridGeom()){
    if(k==='Enter'){
      if(mode==='free'){tapGrid();return;}
      var c=candidates();
      if(c.length&&cur){fire(cur);return;}
      showGrid(Math.floor(GRID_CFG.n/2),Math.floor(GRID_CFG.n/2));return;
    }
    if(mode!=='free'||!pointer()||pointer().style.display!=='block'){
      showGrid(Math.floor(GRID_CFG.n/2),Math.floor(GRID_CFG.n/2));
    }
    if(k==='ArrowUp')showGrid(gx-1,gy);
    else if(k==='ArrowDown')showGrid(gx+1,gy);
    else if(k==='ArrowLeft')showGrid(gx,gy-1);
    else if(k==='ArrowRight')showGrid(gx,gy+1);
    return;
  }
  if(k==='Enter'){
    if(MODE==='cursor'&&mode==='free'){tapAt(px,py);return;}
    if(!cur){activateFirst();return;}
    fire(cur);
    return;
  }
  if(MODE==='cursor'&&mode==='free'){
    var step=20;
    if(k==='ArrowUp')py-=step;
    else if(k==='ArrowDown')py+=step;
    else if(k==='ArrowLeft')px-=step;
    else if(k==='ArrowRight')px+=step;
    showPointer(px,py);
    if(py>window.innerHeight-40)try{window.scrollBy(0,120);}catch(e){}
    if(py<40)try{window.scrollBy(0,-120);}catch(e){}
    return;
  }
  var dx=k==='ArrowLeft'?-1:(k==='ArrowRight'?1:0);
  var dy=k==='ArrowUp'?-1:(k==='ArrowDown'?1:0);
  var next=nearest(dx,dy);
  if(next){
    focusEl(next);
    if(MODE==='study'&&inArr(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'],k))studySpeak(next);
    return;
  }
  if(MODE==='cursor'){
    var base=cur?center(cur):{x:window.innerWidth/2,y:window.innerHeight/2};
    showPointer(base.x+dx*60,base.y+dy*50);
  }
}
document.addEventListener('keydown',onKey,true);
window.addEventListener('message',function(e){
  if(e&&e.data&&e.data.type==='tv-key'){onKey({key:e.data.key,keyCode:0,preventDefault:function(){}});}
});
var offEv=['mousemove','touchstart','pointerdown'];
for(var i=0;i<offEv.length;i++){(function(ev){
  document.addEventListener(ev,function(){if(active&&MODE==='cursor'&&mode==='snap'){active=false;clear();}},true);
})(offEv[i]);}
function autoActivate(){
  try{
    if(window.parent&&window.parent!==window&&!active){
      active=true;injectStyle();activateFirst();
    }
  }catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',autoActivate);
else autoActivate();
setInterval(function(){
  if(!active)return;
  if(GRID_CFG&&gridGeom()&&mode!=='free'&&(!cur||!cur.isConnected||!cur.parentNode)){
    showGrid(Math.floor(GRID_CFG.n/2),Math.floor(GRID_CFG.n/2));return;
  }
  if(!cur){
    if(MODE!=='cursor'){var c=candidates();if(c.length)focusEl(c[0]);}
    return;
  }
  if(!cur.isConnected||!cur.parentNode){cur=null;focusEl(candidates()[0]);}
},600);
})();
