/* 布克AI TV版 —— 自动更新检测（ES5 兼容，首屏后异步执行） */
(function(){
'use strict';
var REPO='BlackJNG/linbookapp';
var RELEASES='https://github.com/'+REPO+'/releases';
var PROXIES=['', 'https://v4.gh-proxy.org/', 'https://ghfast.top/'];
var APP_VERSION='1.0.1';

function cmpVer(a,b){
  var pa=String(a).replace(/^v/,'').split(/[.+-]/);
  var pb=String(b).replace(/^v/,'').split(/[.+-]/);
  var i,x,y;
  for(i=0;i<Math.max(pa.length,pb.length);i++){
    x=parseInt(pa[i],10)||0;y=parseInt(pb[i],10)||0;
    if(x>y)return 1;if(x<y)return -1;
  }
  return 0;
}
function getJson(url,timeout,cb){
  try{
    var xhr=new XMLHttpRequest();
    var done=false;
    xhr.open('GET',url,true);
    xhr.timeout=timeout||8000;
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
  getJson(urls[idx],8000,function(data){
    if(data)cb(data);else fetchFirst(urls,idx+1,cb);
  });
}
function withProxies(origin){
  var out=[];
  for(var i=0;i<PROXIES.length;i++)out.push(PROXIES[i]?PROXIES[i]+origin:origin);
  return out;
}
function download(meta){
  var apk=meta.apk||{};
  var tag=meta.tag||'';
  var file=apk.name||'linbookapp.apk';
  var origin=RELEASES+'/download/'+encodeURIComponent(tag)+'/'+encodeURIComponent(file);
  var u=withProxies(origin)[0];
  if(window.confirm('发现新版本 '+(meta.versionName||tag)+'\n\n'+(meta.notes||'')+'\n\n确定下载安装吗？')){
    window.location.href=u;
  }
}
function check(){
  fetchFirst(withProxies(RELEASES+'/latest/download/update.json'),0,function(meta){
    if(!meta||meta.schema!==1)return;
    var latest=meta.versionName||meta.tag||'';
    var hasNew=cmpVer(latest,APP_VERSION)>0;
    var badge=document.getElementById('verBadge');
    if(badge){
      badge.textContent=hasNew?('有新版 '+latest):('v'+APP_VERSION);
      if(hasNew){
        badge.style.background='#ffd54a';badge.style.color='#1a1f3a';badge.style.cursor='pointer';
        badge.title='点击下载最新版';
        badge.onclick=function(){download(meta);};
      }
    }
  });
}
window.TVUpdate={check:check,download:download,cmpVer:cmpVer};
})();
