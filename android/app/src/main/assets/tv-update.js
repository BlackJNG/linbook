/* 布克AI TV版 —— 自动更新检测（GitHub Release + gh-proxy 多线路）
 * 参考 hongguoTV 的 AppUpdates 机制，纯 JS 实现。
 * update.json 放在 GitHub Release 的 latest/download/update.json
 */
(function(){
'use strict';
const REPO='BlackJNG/linbookapp';
const RELEASES='https://github.com/'+REPO+'/releases';
const PROXIES=['', 'https://v4.gh-proxy.org/', 'https://ghfast.top/'];
const APP_VERSION='1.0.0';

function withProxies(origin){
  return PROXIES.map(p=>p?p+origin:origin);
}
async function fetchFirst(urls,timeout=8000){
  for(const u of urls){
    try{
      const ctl=new AbortController();
      const t=setTimeout(()=>ctl.abort(),timeout);
      const r=await fetch(u,{signal:ctl.signal,cache:'no-store',headers:{'Accept':'application/json'}});
      clearTimeout(t);
      if(r.ok)return await r.json();
    }catch(e){}
  }
  return null;
}
function cmpVer(a,b){
  const pa=String(a).replace(/^v/,'').split(/[.+-]/).map(x=>parseInt(x)||0);
  const pb=String(b).replace(/^v/,'').split(/[.+-]/).map(x=>parseInt(x)||0);
  for(let i=0;i<Math.max(pa.length,pb.length);i++){
    const x=pa[i]||0,y=pb[i]||0;
    if(x>y)return 1;if(x<y)return -1;
  }
  return 0;
}
async function check(){
  const meta=await fetchFirst(withProxies(RELEASES+'/latest/download/update.json'));
  if(!meta||meta.schema!==1)return null;
  const latest=meta.versionName||meta.tag||'';
  const hasNew=cmpVer(latest,APP_VERSION)>0;
  const badge=document.getElementById('verBadge');
  if(badge){
    badge.textContent=hasNew?('有新版 '+latest):('v'+APP_VERSION);
    if(hasNew){
      badge.style.background='#ffd54a';badge.style.color='#1a1f3a';badge.style.cursor='pointer';
      badge.title='点击下载最新版';
      badge.onclick=()=>download(meta);
    }
  }
  return {hasNew,meta};
}
function download(meta){
  const apk=meta.apk||{};
  const tag=meta.tag||'';
  const file=apk.name||'linbookapp.apk';
  const origin=RELEASES+'/download/'+encodeURIComponent(tag)+'/'+encodeURIComponent(file);
  const urls=withProxies(origin);
  const u=urls[0];
  if(window.confirm('发现新版本 '+(meta.versionName||tag)+'\n\n'+(meta.notes||'')+'\n\n确定下载安装吗？')){
    window.location.href=u;
  }
}
window.TVUpdate={check,download,cmpVer};
})();
