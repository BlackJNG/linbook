/* 布克AI TV · 通用遥控器焦点导航（ES5 兼容，注入自建 HTML 游戏/学习页）
 * 方向键在页面可点击元素间做二维导航，黄色高亮随光标移动；确认键触发点击。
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
  s.textContent='.tv-focus{outline:4px solid #ffd54a !important;outline-offset:2px !important;box-shadow:0 0 0 6px rgba(255,213,74,.35),0 8px 24px rgba(0,0,0,.35) !important;border-radius:10px !important;position:relative;z-index:9999 !important;background-image:none !important;}'+
    '.tv-focus::after{content:"";position:absolute;inset:0;background:rgba(255,213,74,.14);pointer-events:none;border-radius:inherit;}';
  (document.head||document.documentElement).appendChild(s);
}
var active=false,cur=null;
var SEL='button,a[href],.card,.ep,.tab,.cat,[onclick],[role="button"],input:not([type="hidden"]),select,textarea';
var NAV_KEYS=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '];
function inArr(a,x){return a.indexOf(x)>=0;}
function candidates(){
  try{
    var all=Array.prototype.slice.call(document.querySelectorAll(SEL));
    return all.filter(function(el){
      var p=el.parentNode,hide=false;
      while(p&&p.nodeType===1){
        var st=p.getAttribute('style')||'';
        if(st.indexOf('display:none')>=0||st.indexOf('display: none')>=0||p.className&&String(p.className).indexOf('hidden')>=0){hide=true;break;}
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
function onKey(e){
  var k=e.key;
  if(inArr(NAV_KEYS,k))e.preventDefault();
  if(k==='ArrowRight'){active=true;var c1=candidates();focusEl(nearest(1,0)||c1[0]);}
  else if(k==='ArrowLeft'){active=true;var c2=candidates();focusEl(nearest(-1,0)||c2[c2.length-1]);}
  else if(k==='ArrowDown'){active=true;var c3=candidates();focusEl(nearest(0,1)||c3[0]);}
  else if(k==='ArrowUp'){active=true;var c4=candidates();focusEl(nearest(0,-1)||c4[c4.length-1]);}
  else if(k==='Enter'||k===' '){
    if(!active){active=true;focusEl(candidates()[0]);return;}
    if(cur){var el=cur;try{el.click();}catch(err){}}
  }
}
document.addEventListener('keydown',onKey,true);
var offEv=['mousemove','touchstart','pointerdown'];
for(var i=0;i<offEv.length;i++){(function(ev){
  document.addEventListener(ev,function(){if(active){active=false;clear();}},true);
})(offEv[i]);}
setInterval(function(){
  if(active&&cur&&(!cur.isConnected||!cur.parentNode)){cur=null;focusEl(candidates()[0]);}
},600);
})();
