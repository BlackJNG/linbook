/* 布克AI TV · 通用遥控器焦点导航（注入自建 HTML 游戏/学习页）
 * 方向键在页面可点击元素间做二维导航，黄色高亮随光标移动；确认键触发点击。
 * 仅在首次收到方向键时激活，鼠标/触摸操作不干扰手机端体验。
 */
(function(){
'use strict';
if(window.__tvRemote)return;window.__tvRemote=true;
const STYLE_ID='__tv_remote_style';
function injectStyle(){
  if(document.getElementById(STYLE_ID))return;
  const s=document.createElement('style');s.id=STYLE_ID;
  s.textContent='.tv-focus{outline:4px solid #ffd54a !important;outline-offset:2px !important;box-shadow:0 0 0 6px rgba(255,213,74,.35),0 8px 24px rgba(0,0,0,.35) !important;border-radius:10px !important;position:relative;z-index:9999 !important;background-image:none !important;}'+
    '.tv-focus::after{content:"";position:absolute;inset:0;background:rgba(255,213,74,.14);pointer-events:none;border-radius:inherit;}';
  (document.head||document.documentElement).appendChild(s);
}
let active=false,cur=null,index=-1;
const SEL='button,a[href],.card,.ep,.tab,.cat,[onclick],[role="button"],input:not([type="hidden"]),select,textarea';
function candidates(){
  try{
    return [...document.querySelectorAll(SEL)].filter(el=>{
      if(el.closest('[style*="display:none"],[style*="display: none"],.hidden'))return false;
      const cs=getComputedStyle(el);
      if(cs.display==='none'||cs.visibility==='hidden'||cs.opacity==='0')return false;
      const r=el.getBoundingClientRect();
      return r.width>8&&r.height>8;
    });
  }catch(e){return[]}
}
function center(el){const r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2,r}}
function clear(){if(cur)cur.classList.remove('tv-focus');cur=null}
function focusEl(el){
  if(!el)return;
  clear();cur=el;el.classList.add('tv-focus');injectStyle();
  try{el.scrollIntoView({block:'nearest',inline:'nearest'})}catch(e){}
}
function nearest(dx,dy){
  const list=candidates();if(!list.length)return null;
  const base=cur?center(cur):{x:innerWidth/2,y:innerHeight/2,r:null};
  let best=null,bestScore=Infinity;
  for(const el of list){
    if(el===cur)continue;
    const c=center(el);
    const vx=c.x-base.x,vy=c.y-base.y;
    // 方向一致性
    if(dx<0&&vx>=-4)continue;
    if(dx>0&&vx<=4)continue;
    if(dy<0&&vy>=-4)continue;
    if(dy>0&&vy<=4)continue;
    const main=Math.abs(dx?vx:vy);
    const cross=Math.abs(dx?vy:vx);
    const score=main+cross*2.4;
    if(score<bestScore){bestScore=score;best=el}
  }
  return best;
}
function onKey(e){
  const k=e.key;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(k))e.preventDefault();
  if(k==='ArrowRight'){active=true;focusEl(nearest(1,0)||candidates()[0])}
  else if(k==='ArrowLeft'){active=true;focusEl(nearest(-1,0)||candidates()[candidates().length-1])}
  else if(k==='ArrowDown'){active=true;focusEl(nearest(0,1)||candidates()[0])}
  else if(k==='ArrowUp'){active=true;focusEl(nearest(0,-1)||candidates()[candidates().length-1])}
  else if(k==='Enter'||k===' '){
    if(!active){active=true;focusEl(candidates()[0]);return}
    if(cur){const el=cur;try{el.click()}catch(err){}}
  }
}
document.addEventListener('keydown',onKey,true);
// 鼠标/触摸时退出焦点态，避免手机端出现黄框
['mousemove','touchstart','pointerdown'].forEach(ev=>document.addEventListener(ev,()=>{
  if(active){active=false;clear()}
},true));
// 页面结构变化（如弹窗、切换 tab）后若当前焦点已消失则重置
setInterval(()=>{if(active&&cur&&!cur.isConnected){cur=null;focusEl(candidates()[0])}},600);
})();
