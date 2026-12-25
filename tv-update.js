/* 布克AI TV版 —— 检查更新（ES5 兼容，GH-PROXY 代理，原生 DownloadManager 下载 + 页面进度条） */
(function(){
'use strict';
var REPO='BlackJNG/linbook';
var RELEASES='https://github.com/'+REPO+'/releases';
var APP_VERSION='1.0.5';
// 代理线路：默认 gh-proxy.org，可选直连 / ghfast
var PROXIES=[
  {name:'gh-proxy.org',prefix:'https://gh-proxy.org/'},
  {name:'直连 GitHub',prefix:''},
  {name:'ghfast',prefix:'https://ghfast.top/'}
];
var proxyIdx=0;
var curMeta=null;
var downloading=false;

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
function showDialog(title,body,btns,withProg){
  var m=$('updMask');if(!m)return;
  $('updTitle').textContent=title;
  $('updBody').textContent=body;
  var pg=$('updProg');
  if(pg)pg.classList.toggle('show',!!withProg);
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
function setProg(pct,label){
  var fill=$('updProgFill'),txt=$('updProgTxt');
  if(fill)fill.style.width=Math.max(0,Math.min(100,pct))+'%';
  if(txt)txt.textContent=label||(pct+'%');
}
function apkUrl(meta){
  var apk=meta.apk||{};
  var tag=meta.tag||'';
  var file=apk.name||'linbookapp.apk';
  return withProxy(RELEASES+'/download/'+encodeURIComponent(tag)+'/'+encodeURIComponent(file));
}
// 浏览器环境（无原生桥接）时：XHR 分块下载并展示真实进度
function webDownload(u,file){
  try{
    var xhr=new XMLHttpRequest();
    xhr.open('GET',u,true);
    xhr.responseType='arraybuffer';
    xhr.onprogress=function(e){
      if(e.lengthComputable)setProg(Math.round(e.loaded*100/e.total),'已下载 '+Math.round(e.loaded/1048576)+' MB / '+Math.round(e.total/1048576)+' MB');
    };
    xhr.onload=function(){
      if(xhr.status>=200&&xhr.status<300){
        setProg(100,'下载完成，正在唤起安装…');
        try{
          var blob=new Blob([xhr.response],{type:'application/vnd.android.package-archive'});
          var a=document.createElement('a');
          a.href=URL.createObjectURL(blob);a.download=file;
          document.body.appendChild(a);a.click();document.body.removeChild(a);
          setTimeout(function(){URL.revokeObjectURL(a.href);},60000);
        }catch(e){window.location.href=u;}
      }else onFail('下载失败（HTTP '+xhr.status+'），请换代理线路重试');
    };
    xhr.onerror=function(){onFail('网络连接失败，请换代理线路重试');};
    xhr.send();
  }catch(e){window.location.href=u;}
}
function download(meta){
  curMeta=meta||curMeta;
  if(!curMeta)return;
  var file=(curMeta.apk&&curMeta.apk.name)||'linbookapp.apk';
  var u=apkUrl(curMeta);
  downloading=true;
  showDialog('正在下载新版本',
    '新版本 '+(curMeta.versionName||curMeta.tag)+'（'+PROXIES[proxyIdx].name+'）\n' +
    '下载完成后会自动弹出安装，请按提示覆盖旧版。\n若进度长时间不动，可点版本徽章切换代理线路。',
    [{label:'后台下载',primary:true}],true);
  setProg(0,'正在连接…');
  if(window.TVBridge&&window.TVBridge.downloadApk){
    try{window.TVBridge.downloadApk(u,file);}
    catch(e){onFail('无法调用下载模块：'+e.message);}
  }else{
    webDownload(u,file);
  }
}
function onProgress(pct,state){
  if(state==='done'){onDone('下载完成，正在安装新版本…');return;}
  var m=$('updMask');
  if(m&&m.classList.contains('show')&&$('updProg')&&$('updProg').classList.contains('show')){
    setProg(pct,pct>0?(pct+'%（'+PROXIES[proxyIdx].name+'）'):'正在连接…');
  }else if(pct>0&&pct%25<pct){
    // 后台下载时给一次进度提示
    if(!onProgress._last||pct-onProgress._last>=25){
      onProgress._last=pct;
      toast('正在下载更新 '+pct+'%');
    }
  }
}
function onDone(msg){
  downloading=false;
  showDialog('下载完成',msg||'下载已完成，正在安装新版本…',[{label:'知道了',primary:true}],false);
}
function onFail(msg){
  downloading=false;
  showDialog('下载失败',(msg||'下载未完成')+'\n可切换代理线路后重试。',[
    {label:'换代理重试',primary:true,fn:function(){
      proxyIdx=(proxyIdx+1)%PROXIES.length;
      toast('已切换为 '+PROXIES[proxyIdx].name);
      download(curMeta);
    }},
    {label:'稍后再试'}
  ],false);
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
window.TVUpdate={check:check,download:download,onProgress:onProgress,onDone:onDone,onFail:onFail,cmpVer:cmpVer,PROXIES:PROXIES};
})();
