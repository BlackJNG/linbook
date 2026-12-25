/* 布克AI TV版 —— 检查更新（ES5 兼容，GH-PROXY 代理，页面内自绘弹窗） */
(function(){
'use strict';
var REPO='BlackJNG/linbook';
var RELEASES='https://github.com/'+REPO+'/releases';
var APP_VERSION='1.0.4';
// 代理线路：默认 gh-proxy.org，可选直连 / ghfast
var PROXIES=[
  {name:'gh-proxy.org',prefix:'https://gh-proxy.org/'},
  {name:'直连 GitHub',prefix:''},
  {name:'ghfast',prefix:'https://ghfast.top/'}
];
var proxyIdx=0;

function $(id){return document.getElementById(id);}
function toast(m){
  var t=$('toast');if(!t)return;
  t.textContent=m;t.classList.add('show');
  clearTimeout(t._t);
  t._t=setTimeout(function(){t.classList.remove('show');},1800);
}
function cmpVer(a,b){
  var pa=String(a||'').replace(/^v/,'').split(/[.+-]/);
  var pb=String(b||'').replace(/^v/,'').split(/[.+-]/);
  for(var i=0;i<Math.max(pa.length,pb.length);i++){
    var x=parseInt(pa[i],10)||0,y=parseInt(pb[i],10)||0;
    if(x>y)return 1;if(x<y)return -1;
  }
  return 0;
}
function withProxy(origin,idx){
  var p=PROXIES[idx==null?proxyIdx:idx].prefix;
  return p?p+origin:origin;
}
function getJson(url,timeout,cb){
  try{
    var xhr=new XMLHttpRequest(),done=false;
    xhr.open('GET',url,true);
    xhr.timeout=timeout||7000;
    xhr.onreadystatechange=function(){
      if(done||xhr.readyState!==4)return;
      done=true;
      if(xhr.status>=200&&xhr.status<300){
        try{cb(JSON.parse(xhr.responseText));}catch(e){cb(null);}
      }else cb(null);
    };
    xhr.ontimeout=function(){if(!done){done=true;cb(null);}};
    xhr.onerror=function(){if(!done){done=true;cb(null);}};
    xhr.send();
  }catch(e){cb(null);}
}
function fetchFirst(urls,idx,cb){
  if(idx>=urls.length){cb(null);return;}
  getJson(urls[idx],7000,function(data){
    if(data)cb(data);else fetchFirst(urls,idx+1,cb);
  });
}
function hideDialog(){
  var m=$('updMask');if(m)m.classList.remove('show');
  if(window.TVFocus&&window.TVFocus.rebuild)window.TVFocus.rebuild();
}
function showDialog(title,body,btns){
  var m=$('updMask');if(!m)return;
  $('updTitle').textContent=title;
  $('updBody').textContent=body;
  var box=$('updBtns');box.innerHTML='';
  for(var i=0;i<btns.length;i++){
    (function(b){
      var el=document.createElement('button');
      el.className='upd-btn'+(b.primary?' primary':'')+(i===0?' focus':'');
      el.textContent=b.label;
      el.onclick=function(){hideDialog();if(b.fn)b.fn();};
      box.appendChild(el);
    })(btns[i]);
  }
  m.classList.add('show');
  // 通知 tv.js 重置弹窗焦点索引，遥控器方向键/确认键可操作
  if(window.TVFocus&&window.TVFocus.syncUpd)window.TVFocus.syncUpd();
}
function download(meta){
  var apk=meta.apk||{};
  var tag=meta.tag||'';
  var file=apk.name||'linbookapp.apk';
  var origin=RELEASES+'/download/'+encodeURIComponent(tag)+'/'+encodeURIComponent(file);
  var u=withProxy(origin);
  showDialog('开始下载',
    '正在下载新版本 '+(meta.versionName||tag)+'（'+PROXIES[proxyIdx].name+'）\n下载完成后请点击安装覆盖旧版。\n若下载缓慢，可点版本徽章切换代理线路重试。',
    [{label:'知道了',primary:true}]);
  window.location.href=u;
}
function check(manual){
  var urls=[];
  for(var i=0;i<PROXIES.length;i++)urls.push(withProxy(RELEASES+'/latest/download/update.json',i));
  if(manual)toast('正在检查更新…');
  fetchFirst(urls,0,function(meta){
    if(!meta||meta.schema!==1){
      if(manual)showDialog('检查更新','暂时连不上更新服务器，可稍后再试或切换网络。',[{label:'关闭',primary:true}]);
      return;
    }
    var latest=meta.versionName||meta.tag||'';
    var hasNew=cmpVer(latest,APP_VERSION)>0;
    var badge=$('verBadge');
    if(badge)badge.textContent=hasNew?('有新版 '+latest):('v'+APP_VERSION);
    if(hasNew){
      showDialog('发现新版本 '+(meta.versionName||meta.tag),
        (meta.notes||'修复若干问题，建议更新。')+'\n\n当前版本 v'+APP_VERSION+' → 新版本 '+latest+'\n代理线路：'+PROXIES[proxyIdx].name,
        [
          {label:'立即下载',primary:true,fn:function(){download(meta);}},
          {label:'换代理',fn:function(){
            proxyIdx=(proxyIdx+1)%PROXIES.length;
            toast('已切换为 '+PROXIES[proxyIdx].name);
            check(true);
          }},
          {label:'稍后'}
        ]);
    }else if(manual){
      showDialog('已是最新版本','当前 v'+APP_VERSION+' 已是最新版，无需更新。',[{label:'关闭',primary:true}]);
    }
  });
}
window.TVUpdate={check:check,download:download,cmpVer:cmpVer,PROXIES:PROXIES};
})();
