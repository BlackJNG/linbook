/* 布克AI TV · 数独遥控专用适配（ES5）
 * 无黄框光标：方向键在盘格间移动（淡蓝选中，并同步游戏内部 selectedCell），
 * OK 选中盘格后方向键选数字/擦除，OK 填入；也支持遥控器数字键 1-9 直接填数。
 * 返回键先退出数字选择再退出页面。
 */
(function(){
'use strict';
if(window.__tvRemote)return;window.__tvRemote=true;
function normKey(e){
  var k=e.key||'',kc=e.keyCode||e.which||0;
  if(k==='ArrowUp'||k==='DpadUp'||kc===19)return 'ArrowUp';
  if(k==='ArrowDown'||k==='DpadDown'||kc===20)return 'ArrowDown';
  if(k==='ArrowLeft'||k==='DpadLeft'||kc===21)return 'ArrowLeft';
  if(k==='ArrowRight'||k==='DpadRight'||kc===22)return 'ArrowRight';
  if(k==='Enter'||k==='DpadCenter'||k==='OK'||kc===23||kc===66)return 'Enter';
  if(k==='Back'||k==='Escape'||k==='Backspace'||kc===4||kc===461)return 'Back';
  if(kc>=49&&kc<=57)return 'N'+(kc-48);
  if(kc>=96&&kc<=104)return 'N'+(kc-96);
  if(kc===48||kc===112)return 'N0';
  return k;
}
var css='.tv-sel{outline:4px solid #007aff!important;outline-offset:-2px!important;box-shadow:inset 0 0 0 4px rgba(0,122,255,.35)!important;background:rgba(0,122,255,.22)!important;z-index:9999!important}';
var st=document.createElement('style');st.textContent=css;(document.head||document.documentElement).appendChild(st);
var area='board',selEl=null,boardEl=null;
function cells(){return Array.prototype.slice.call(document.querySelectorAll('#sudoku-board .cell'));}
function pads(){return Array.prototype.slice.call(document.querySelectorAll('#number-pad .pad-btn'));}
function clear(){if(selEl)selEl.classList.remove('tv-sel');selEl=null;}
function mark(el){clear();selEl=el;if(el)el.classList.add('tv-sel');}
// 盘格选中：务必触发原生 click，让数独内部的 selectedCell 同步
function selectBoard(el){
  mark(el);boardEl=el;
  if(el){try{el.click();}catch(e){}}
}
function center(el){var r=el.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2};}
function nearest(list,dx,dy,base){
  var best=null,bs=Infinity;
  for(var i=0;i<list.length;i++){
    var el=list[i],c=center(el),vx=c.x-base.x,vy=c.y-base.y;
    if(dx<0&&vx>=-4)continue;
    if(dx>0&&vx<=4)continue;
    if(dy<0&&vy>=-4)continue;
    if(dy>0&&vy<=4)continue;
    var s=Math.abs(dx?vx:vy)+Math.abs(dx?vy:vx)*2.4;
    if(s<bs){bs=s;best=el;}
  }
  return best;
}
function syncBoard(){
  var list=cells();
  if(!list.length)return false;
  if(!boardEl||list.indexOf(boardEl)<0)boardEl=list[0];
  selectBoard(boardEl);
  return true;
}
function ensure(){
  var list=area==='board'?cells():pads();
  if(!list.length){area='board';list=cells();}
  if(!list.length)return null;
  if(area==='board'){
    if(!selEl||list.indexOf(selEl)<0)selectBoard(list[0]);
    else if(selEl!==boardEl)selectBoard(selEl);
  }else{
    if(!selEl||list.indexOf(selEl)<0)mark(list[0]);
  }
  return list;
}
window.__tvRemoteBack=function(){if(area==='pad'){area='board';ensure();return true;}return false;};
function goParent(){
  try{
    if(window.parent&&window.parent!==window){
      var b=window.parent.document.getElementById('pBack');
      if(b){b.click();return;}
    }
  }catch(e){}
  try{window.parent.postMessage({type:'tv-back'},'*');}catch(e2){}
}
function onKey(e){
  var k=normKey(e);
  if(k==='Back'){
    e.preventDefault();
    if(area==='pad'){area='board';ensure();return;}
    goParent();return;
  }
  if(k.indexOf('N')===0){
    e.preventDefault();
    if(!syncBoard())return;
    var list=pads(),n=k.substr(1),target=null;
    for(var i=0;i<list.length;i++){if(list[i].textContent.replace(/\s/g,'')===n){target=list[i];break;}}
    if(target){try{target.click();}catch(err){}}
    else if(typeof window.handleInput==='function'){try{window.handleInput(parseInt(n,10)||0);}catch(err2){}}
    return;
  }
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter'].indexOf(k)<0)return;
  e.preventDefault();
  var list=ensure();if(!list)return;
  if(k==='Enter'){
    if(area==='board'){
      selectBoard(selEl);
      area='pad';var ps=pads();mark(ps[0]||selEl);
    }else{
      if(boardEl)selectBoard(boardEl);
      try{selEl.click();}catch(err){}
      area='board';ensure();
    }
    return;
  }
  var dx=k==='ArrowLeft'?-1:(k==='ArrowRight'?1:0),dy=k==='ArrowUp'?-1:(k==='ArrowDown'?1:0);
  var next=nearest(list,dx,dy,center(selEl));
  if(next){
    if(area==='board')selectBoard(next);
    else mark(next);
  }
}
document.addEventListener('keydown',onKey,true);
setTimeout(function(){ensure();},400);
setTimeout(function(){if(!selEl)ensure();},1200);
setTimeout(function(){if(!selEl)ensure();},2500);
})();
