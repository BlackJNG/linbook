/* 布克AI TV · 通用遥控器焦点导航 v1.0.3
 * 注入自建 HTML 游戏/学习页：
 *  1) 元素吸附模式：二维方向键在可点击 DOM 元素间导航，黄色高亮随光标移动；
 *  2) 自由光标模式：遇到 canvas 棋盘/无 onclick 的自绘游戏，按方向键移动虚拟光标，
 *     确认键在光标处派发完整 pointer/mouse/touch/click 事件，真正可玩；
 *  3) 同时兼容 e.key 与 Android TV Dpad keyCode（19/20/21/22/23/66/4/461）；
 *  4) 全局单音频保护，返回键交回 TV 外壳关闭页面。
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

var STYLE_ID='__tv_remote_style';
function injectStyle(){
  if(document.getElementById(STYLE_ID))return;
  var s=document.createElement('style');s.id=STYLE_ID;
  s.textContent='.tv-focus{outline:4px solid #ffd54a !important;outline-offset:2px !important;box-shadow:0 0 0 6px rgba(255,213,74,.35),0 8px 24px rgba(0,0,0,.35) !important;border-radius:10px !important;position:relative;z-index:9998 !important;background-image:none !important;}'+
    '.tv-focus::after{content:"";position:absolute;top:0;left:0;right:0;bottom:0;background:rgba(255,213,74,.14);pointer-events:none;border-radius:inherit;}'+
    '#tvPointer{position:fixed;width:52px;height:52px;margin-left:-26px;margin-top:-26px;border:4px solid #ffd54a;border-radius:10px;background:rgba(255,213,74,.18);box-shadow:0 0 0 3px rgba(0,0,0,.45);pointer-events:none;z-index:99999;display:none;}'+
    '#tvPointer:after{content:"";position:absolute;left:50%;top:50%;width:8px;height:8px;margin-left:-4px;margin-top:-4px;background:#ffd54a;border-radius:50%;}';
  (document.head||document.documentElement).appendChild(s);
  var d=document.createElement('div');d.id='tvPointer';
  (document.body||document.documentElement).appendChild(d);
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
var active=false,cur=null,mode='snap',px=0,py=0;
var SEL='button,a[href],.card,.ep,.tab,.cat,[onclick],[role="button"],input:not([type="hidden"]),select,textarea,[data-tv],li,td,.choice,.option,.cell';
var NAV=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'];
function inArr(a,x){return a.indexOf(x)>=0;}
function candidates(){
  try{
    var all=Array.prototype.slice.call(document.querySelectorAll(SEL));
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
function clear(){if(cur)cur.classList.remove('tv-focus');cur=null;}
function focusEl(el){
  if(!el)return;
  clear();cur=el;el.classList.add('tv-focus');injectStyle();
  try{el.scrollIntoView({block:'nearest',inline:'nearest'});}catch(e){}
}
function hidePointer(){var p=pointer();if(p)p.style.display='none';}
function showPointer(x,y){
  injectStyle();var p=pointer();if(!p)return;
  mode='free';px=Math.max(10,Math.min(window.innerWidth-10,x));
  py=Math.max(10,Math.min(window.innerHeight-10,y));
  p.style.left=px+'px';p.style.top=py+'px';p.style.display='block';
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
// 在当前坐标派发完整指针/鼠标/触摸事件（兼容 canvas 棋盘与 DOM 按钮）
function tapAt(x,y){
  var el;
  try{el=document.elementFromPoint(x,y);}catch(e){el=null;}
  if(!el)return;
  var clickable=el;
  while(clickable&&clickable!==document.body&&!inArr(SEL,clickable.tagName.toLowerCase())&&!clickable.getAttribute('onclick')&&!clickable.hasAttribute('role')){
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
  if(clickable&&clickable!==document.body&&clickable.click){
    try{clickable.click();}catch(e){}
  }else{
    try{t.dispatchEvent(ev('click',true));}catch(e){}
  }
}
function activateFirst(){
  var c=candidates();
  if(c.length)focusEl(c[0]);
  else showPointer(window.innerWidth/2,window.innerHeight/2);
}
window.__tvRemoteActivate=function(){active=true;injectStyle();if(!cur&&mode==='snap')activateFirst();};
function onKey(e){
  var k=normKey(e);
  if(inArr(NAV,k))e.preventDefault();
  if(k==='Back'){
    // 交回 TV 外壳关闭当前页面
    var handled=false;
    try{
      if(window.parent&&window.parent!==window){
        var b=window.parent.document.getElementById('pBack');
        if(b){b.click();handled=true;}
      }
    }catch(err){}
    if(!handled){try{window.parent.postMessage({type:'tv-back'},'*');}catch(err2){}}
    return;
  }
  if(!inArr(NAV,k))return;
  active=true;injectStyle();
  if(k==='Enter'){
    if(mode==='free'){tapAt(px,py);return;}
    if(!cur){activateFirst();return;}
    var el=cur;
    var r=el.getBoundingClientRect();
    // 同时派发指针事件，兼容仅监听 pointerdown/touchstart 的游戏
    try{
      el.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true,cancelable:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
    }catch(err){}
    try{el.click();}catch(err3){}
    return;
  }
  if(mode==='free'){
    var step=56;
    if(k==='ArrowUp')py-=step;
    else if(k==='ArrowDown')py+=step;
    else if(k==='ArrowLeft')px-=step;
    else if(k==='ArrowRight')px+=step;
    showPointer(px,py);
    // 若光标移动到视口外，滚动页面
    if(py>window.innerHeight-40)try{window.scrollBy(0,160);}catch(e){}
    if(py<40)try{window.scrollBy(0,-160);}catch(e){}
    return;
  }
  var dx=k==='ArrowLeft'?-1:(k==='ArrowRight'?1:0);
  var dy=k==='ArrowUp'?-1:(k==='ArrowDown'?1:0);
  var next=nearest(dx,dy);
  if(next){focusEl(next);return;}
  // 该方向没有 DOM 候选元素 -> 切换自由光标模式（适配 canvas 棋盘/自绘游戏）
  var base=cur?center(cur):{x:window.innerWidth/2,y:window.innerHeight/2};
  showPointer(base.x+dx*stepOf(k),base.y+dy*stepOf(k));
}
function stepOf(k){return (k==='ArrowUp'||k==='ArrowDown')?70:90;}
document.addEventListener('keydown',onKey,true);
window.addEventListener('message',function(e){
  if(e&&e.data&&e.data.type==='tv-key'){onKey({key:e.data.key,keyCode:0,preventDefault:function(){}});}
});
var offEv=['mousemove','touchstart','pointerdown'];
for(var i=0;i<offEv.length;i++){(function(ev){
  document.addEventListener(ev,function(){if(active&&mode==='snap'){active=false;clear();}},true);
})(offEv[i]);}
// 作为 TV 外壳内嵌页时，加载完成即自动把焦点落到第一个可操作元素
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
  if(active&&mode==='snap'&&cur&&(!cur.isConnected||!cur.parentNode)){cur=null;focusEl(candidates()[0]);}
},600);
})();
