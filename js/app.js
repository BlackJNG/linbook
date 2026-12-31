/* ================= 布克 AI · 应用逻辑 ================= */
(function(){
'use strict';

// ---------- 工具 ----------
const $=(s,el=document)=>el.querySelector(s);
const $$=(s,el=document)=>[...el.querySelectorAll(s)];
const todayKey=()=>new Date().toISOString().slice(0,10);

// ---------- 本地存储 ----------
const DB={
  get(k,def){try{const v=localStorage.getItem('bk_'+k);return v?JSON.parse(v):def}catch(e){return def}},
  set(k,v){localStorage.setItem('bk_'+k,JSON.stringify(v))}
};

let state={
  books:DB.get('books',null),          // 用户书单（含内置的 + 自添加）
  favs:DB.get('favs',[]),              // 收藏 id 数组
  recent:DB.get('recent',[]),          // 最近阅读 [{id,time}]
  stars:DB.get('stars',0),
  checkins:DB.get('checkins',[]),      // 打卡日期数组
  pinyinCount:DB.get('pinyinCount',0),
  rate:DB.get('rate',0.9),
  voiceURI:DB.get('voiceURI',''),
  cat:'全部', keyword:'', favOnly:false, visible:24
};

// 首次初始化：合并内置书源（6 个手工源）+ 书牛批量源
if(!state.books){
  state.books=[...DEFAULT_BOOKS];
  DB.set('books',state.books);
}
// 迁移清理：移除早期「点读绘本」「有声绘本」占位分类及其内置书
{
  const DROP={'点读绘本':1,'有声绘本':1};
  const clean=state.books.filter(b=>!DROP[b.cat]&&!DROP[b.tag]);
  if(clean.length!==state.books.length){state.books=clean;DB.set('books',clean);}
}

// ---------- V2 书源工具（按真实层级重建：一本书=多集）----------
// 延迟加载：内联 BOOKS_V2 存在则直接用（单文件版/file://），否则后台 fetch JSON（线上）
let V2=(typeof BOOKS_V2!=='undefined')?BOOKS_V2:[];
let COVERS=(typeof VIDEO_COVERS!=='undefined')?VIDEO_COVERS:{};
let bigDataLoaded=V2.length>0;   // 内联数据已就绪标记
// 展开模板压缩的集数：tpl=[模板, 编号数组, 名字数组]
function expandEps(b){
  if(!b)return [];
  if(b.eps)return b.eps;
  if(b.tpl){
    const [tpl,nums,names]=b.tpl;
    const m=tpl.match(/\{N:0?(\d*)d?\}/);
    const w=m?(m[1]?+m[1]:1):1;
    return names.map((n,i)=>[n,tpl.replace(/\{N[^\}]*\}/,String(nums[i]).padStart(w,'0'))]);
  }
  return [];
}
function v2ById(id){return V2.find(b=>String(b.id)===String(id))}
// 视频书首帧封面：按首集 src 从 VIDEO_COVERS 映射查（base64，一份共享）
function v2FirstSrc(b){
  if(!b)return '';
  if(b.tpl)return b.tpl[0].replace(/\{N[^}]*\}/,'001');
  const e=b.eps&&b.eps[0];
  return e?(Array.isArray(e)?e[1]:(e.src||'')):'';
}
function v2Cover(b){
  if(!b)return '';
  if(b.cover)return b.cover;
  if(COVERS){
    const s=v2FirstSrc(b);
    if(s&&COVERS[s])return COVERS[s];
  }
  return '';
}
// 后台加载 7MB 书库（线上走 fetch JSON，不阻塞首屏）
async function loadBigData(){
  if(bigDataLoaded)return;
  try{
    const [b,c]=await Promise.all([
      fetch('./data/books.json').then(r=>{if(!r.ok)throw 0;return r.json()}),
      fetch('./data/video-covers.json').then(r=>r.json()).catch(()=>({}))
    ]);
    V2=b;COVERS=c;bigDataLoaded=true;
    // 数据到位后刷新当前视图
    renderHome();
    if($('#page-books').classList.contains('active'))renderShelf();
  }catch(e){
    $('#shelfCount')&&($('#shelfCount').textContent='书库加载失败，请检查网络后重试');
  }
}
function coverHTML(b,cls){
  // 有图用图，图裂/无图用文字图标占位
  const ph=bookIcon(b.icon||niuEmoji(b.cat));
  if(!b.cover)return ph;
  return `<img src="${esc(b.cover)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling&&this.nextElementSibling.style.display='flex'">`+
    `<span class="cover-fallback" style="display:none;align-items:center;justify-content:center;width:100%;height:100%">${ph}</span>`;
}

// ---------- 语音合成 (TTS) ----------
// 策略：优先用在线 TTS 的真实 mp3 通过 <audio> 播放（任何浏览器都能出声），
// 依次降级 有道->百度->浏览器原生 speechSynthesis。长文本按句分段顺序播放。
let voices=[];
let ttsAudio=null;          // 当前播放的在线音频
let ttsQueue=[];            // 待播放文本队列
let ttsSeq=0;               // 播放序号，用于打断旧的连续朗读
let ttsRate=1;

function loadVoices(){
  voices=window.speechSynthesis?speechSynthesis.getVoices().filter(v=>/zh|cmn|Chinese/i.test(v.lang)):[];
  if(!voices.length)voices=window.speechSynthesis?speechSynthesis.getVoices():[];
  const sel=$('#voiceSelect');if(!sel)return;
  const cur=state.voiceURI;
  sel.innerHTML='<option value="">系统默认</option>'+voices.map((v,i)=>`<option value="${v.voiceURI}">${v.name}</option>`).join('');
  sel.value=cur;
}

// 有道 TTS（中文女声，短文本稳定）
function ttsAPI(text,provider){
  if(provider==='baidu')
    return 'https://fanyi.baidu.com/gettts?lan=zh&text='+encodeURIComponent(text)+'&spd=5&source=web';
  return 'https://dict.youdao.com/dictvoice?audio='+encodeURIComponent(text)+'&type=2';
}

// 把长文本切成 <=20 字的短句（在线 TTS 单次有长度限制）
function splitText(text){
  const parts=String(text).split(/(?<=[，。！？；、,.!?;；\n])/).filter(x=>x.trim());
  const segs=[];let cur='';
  for(const p of parts){
    if((cur+p).length>20){ if(cur)segs.push(cur); cur=p; }
    else cur+=p;
  }
  if(cur)segs.push(cur);
  if(!segs.length && text)segs.push(String(text));
  return segs;
}

// 播放单段：有道 -> 百度 -> 原生，任一路成功即止
function playSegment(text,seq,done){
  if(seq!==ttsSeq)return; // 已被新的朗读打断
  let provider=0;
  const tryNext=()=>{
    if(seq!==ttsSeq)return;
    if(provider===0){ provider=1; playAudio(ttsAPI(text,'youdao'),seq,tryNext,done); }
    else if(provider===1){ provider=2; playAudio(ttsAPI(text,'baidu'),seq,tryNext,done); }
    else { speakNative(text,seq,done); }
  };
  playAudio(ttsAPI(text,'youdao'),seq,tryNext,done);
}

function playAudio(url,seq,onError,onDone){
  const a=new Audio();
  a.src=url;a.playbackRate=ttsRate;
  ttsAudio=a;
  let settled=false;
  const timer=setTimeout(()=>{ // 卡住兜底：6秒无结果就降级下一路（在线TTS首次加载偏慢）
    if(!settled){settled=true;try{a.pause()}catch(e){};onError&&onError()}
  },6000);
  a.onended=()=>{ if(settled)return; settled=true; clearTimeout(timer); onDone&&onDone(); };
  a.onerror=()=>{ if(settled)return; settled=true; clearTimeout(timer); onError&&onError(); };
  const p=a.play();
  if(p&&p.catch)p.catch(()=>{ if(!settled){settled=true;clearTimeout(timer);onError&&onError()} });
  // 真正开始播放后清掉兜底计时
  a.onplaying=()=>{ if(!settled)clearTimeout(timer); };
}

function speakNative(text,seq,onDone){
  if(!('speechSynthesis' in window)){onDone&&onDone();return}
  try{
    window.speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    u.lang='zh-CN';u.rate=ttsRate;u.pitch=1.1;
    if(state.voiceURI){const v=voices.find(x=>x.voiceURI===state.voiceURI);if(v)u.voice=v}
    u.onend=()=>onDone&&onDone();u.onerror=()=>onDone&&onDone();
    window.speechSynthesis.speak(u);
  }catch(e){onDone&&onDone()}
}

function stopSpeak(){
  ttsSeq++;
  if(ttsAudio){try{ttsAudio.pause();ttsAudio.src=''}catch(e){} ttsAudio=null;}
  ttsQueue=[];
  if('speechSynthesis' in window){try{speechSynthesis.cancel()}catch(e){}}
}

// 统一入口：点读/拼音/读标题/全文朗读都走这里
// 策略：以浏览器原生 speechSynthesis 为主（零网络依赖、必出声），
// 逐句用 utterance 的 onend 串联，避免 new Audio() 在异步回调里被自动播放策略拦截。
function speak(text,opts={}){
  if(!text)return;
  stopSpeak();
  ttsRate=opts.rate||state.rate||1;
  const segs=splitText(String(text));
  if(!segs.length)segs.push(String(text));
  const seq=ttsSeq;
  const speakSeq=(i)=>{
    if(seq!==ttsSeq)return;
    if(i>=segs.length){opts.onend&&opts.onend();return}
    nativeSay(segs[i],seq,()=>speakSeq(i+1));
  };
  speakSeq(0);
}

// 原生朗读单句：主动挑选中文 voice，onend/onerror 都推进队列，确保不卡死
function nativeSay(text,seq,onDone){
  if(!('speechSynthesis' in window)){
    // 极老环境无原生 TTS：退回在线 TTS 兜底
    playSegment(text,seq,()=>{},onDone);
    return;
  }
  try{
    speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text);
    u.lang='zh-CN';u.rate=ttsRate;u.pitch=1.05;
    if(!voices.length&&'speechSynthesis' in window)voices=speechSynthesis.getVoices();
    const v=(state.voiceURI&&voices.find(x=>x.voiceURI===state.voiceURI))
      || voices.find(x=>/zh[-_]?CN/i.test(x.lang)) || voices.find(x=>/zh/i.test(x.lang));
    if(v)u.voice=v;
    let done=false;
    const finish=()=>{if(done)return;done=true;onDone&&onDone()};
    u.onend=finish;u.onerror=finish;
    // 部分浏览器长句不会触发 onend，加一个按字数估算的兜底计时
    const guard=Math.max(2500,text.length*260/ttsRate);
    setTimeout(()=>{if(!done)finish()},guard);
    speechSynthesis.speak(u);
  }catch(e){onDone&&onDone()}
}

// 真人发音优先：命中 PINYIN_AUDIO 就直接播真人 mp3，失败才降级 TTS
function stripTone(s){
  try{return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ü/g,'v').toLowerCase()}catch(e){return String(s).toLowerCase()}
}
function realSrcFor(text){
  if(typeof PINYIN_AUDIO==='undefined')return '';
  const raw=String(text||'').trim().toLowerCase().replace(/\s+/g,'');
  const t=stripTone(raw);
  const P=PINYIN_AUDIO;
  if(P.shengmu[raw]||P.shengmu[t])return P.shengmu[raw]||P.shengmu[t];   // 声母 b/p/m...
  if(P.zhengti[raw]||P.zhengti[t])return P.zhengti[raw]||P.zhengti[t];   // 整体认读 zhi/chi...
  if(P.syllable[raw]||P.syllable[t])return P.syllable[raw]||P.syllable[t];// 拼读音节 ba/ma/hua...
  return '';
}
function speakReal(text,opts={}){
  // 直接传入音频URL时，跳过映射查询
  const src=/^https?:\/\//i.test(String(text))?String(text):realSrcFor(text);
  if(!src){ speak(text,opts); return false; }
  stopSpeak();
  const seq=ttsSeq;
  const a=new Audio();
  a.src=src;a.playbackRate=ttsRate=opts.rate||state.rate||1;
  ttsAudio=a;
  let settled=false;
  const done=()=>{if(settled)return;settled=true;opts.onend&&opts.onend()};
  const fallback=()=>{
    if(settled)return;settled=true;
    // 真人音频失败：统一降级到原生朗读（speak 已改为原生实现，必出声）
    const say=opts.fallbackText||opts.say||(/^https?:\/\//i.test(String(text))?'':text);
    if(say)speak(say,opts);
    else opts.onend&&opts.onend();
  };
  a.onended=done;
  a.onerror=fallback;
  const p=a.play();
  if(p&&p.catch)p.catch(fallback);
  return true;
}
if('speechSynthesis' in window){loadVoices();speechSynthesis.onvoiceschanged=loadVoices}

// ---------- Toast ----------
let toastTimer;
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1800)}

// ---------- 页面导航 ----------
function go(page,sub){
  $$('.page').forEach(p=>p.classList.toggle('active',p.id==='page-'+page));
  $$('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.go===page));
  $('.pages').scrollTop=0;
  if(page==='books')renderShelf();
  if(page==='me')renderMe();
  if(page==='games')renderGames();
  if(page==='pinyin'&&sub==='pindu')switchPinyinTab('quiz');
  if(page==='pinyin'&&sub==='read')switchPinyinTab('read');
}

// ---------- 首页 ----------
function renderHome(){
  updateStars();
  const done=state.checkins.includes(todayKey());
  const btn=$('#btnCheckin');
  btn.disabled=done;
  btn.textContent=done?'今日已打卡 ✓':'打卡 +10⭐';
  $('#checkinDesc').textContent=done?`已连续打卡 ${calcStreak()} 天，真棒！`:'今天还没打卡哦，快来打卡吧';
  $('#bookCountHome').textContent=V2.length.toLocaleString();
  // 推荐：从 V2 里有封面的书挑 6 本
  const picks=V2.filter(b=>b.cover&&b.cat==='故事').slice(0,6);
  const fallback=V2.filter(b=>b.cover).slice(0,6);
  const show=picks.length?picks:fallback;
  $('#homeShelf').innerHTML=show.map(b=>`
    <div class="mini-book" data-v2="${esc(b.id)}">
      <div class="mini-cover" style="background:linear-gradient(135deg,${hue(+b.id)||0},${hue((+b.id)+3)||0})">
        <img src="${esc(b.cover)}" alt="" loading="lazy" onerror="this.style.display='none'">
        <span class="mini-ph">${icon(niuEmoji(b.cat))}</span>
      </div>
      <div class="mini-name">${esc(b.name)}</div>
    </div>`).join('');
  $('#homeShelf').querySelectorAll('[data-v2]').forEach(el=>{
    el.onclick=()=>{const v=v2ById(el.dataset.v2);if(v)openReader({key:'v2_'+v.id,id:v.id,title:v.name,cat:v.cat,url:v.url||'',coverUrl:v.cover,kind:v.kind,eps:v},true)};
  });
}
function calcStreak(){
  if(!state.checkins.length)return 0;
  const set=new Set(state.checkins);let n=0;const d=new Date();
  while(set.has(d.toISOString().slice(0,10))){n++;d.setDate(d.getDate()-1)}
  return n;
}
function addStars(n){state.stars+=n;DB.set('stars',state.stars);updateStars()}
function updateStars(){const s=state.stars;$('#starCount').textContent=s;$('#meStars').textContent=s}

// ---------- 书架 ----------
function allBooks(){
  // V2：按真实层级重建的数据（一本书=多集，已去重、封面已抓）
  const v2=V2.map(b=>{
    const custom=state.books.find(x=>x.niuId===b.id);
    return {
      key:'v2_'+b.id, id:b.id, niuId:b.id,
      title:custom?custom.title:b.name, author:custom?custom.author:'书牛故事',
      url:custom?custom.url:b.url, cat:custom?custom.cat:b.cat,
      coverUrl:v2Cover(b), emoji:niuEmoji(b.cat), color:null,
      kind:b.kind, eps:b, builtin:false
    };
  });
  // 内置书（宝葫芦自我保护绘本 + 6 个专项训练）+ 用户自建
  // 兼容旧数据：早期内置书用 tag 字段存分类（如"专项训练"/"微信合集"），这里补回 cat
  // 兼容迁移：旧版 b1 在"微信合集"，现归入"学习"并加（微信）提醒；"微信"分类已取消
  const manual=state.books.filter(b=>!b.niuId).map(b=>{
    const c={...b,cat:b.cat||b.tag||'自建',key:'m_'+b.id,builtin:true};
    if(c.id==='b1'){c.cat='学习';c.wx=true;if(!/（微信）$/.test(c.title))c.title=c.title+'（微信）'}
    return c;
  });
  // 学习分类：原版链接和本地工具做成"书"嵌套进书架，点开即内嵌（"微信"分类已移除）
  const tools=(typeof TOOLS_BOOKS!=='undefined')?TOOLS_BOOKS.filter(t=>t.cat!=='微信').map(t=>({...t,key:'tool_'+t.id,author:t.wx?'需微信打开':'布克AI·学习',builtin:true})):[];
  return [...tools,...manual,...v2];
}
function niuEmoji(cat){
  return ({'故事':'book','情商性格':'heart','识字':'abc','识字大王':'abc','成长启蒙':'star','百科认知':'eye','学习视频':'play','专项训练':'trophy'})[cat]||'book';
}
// 把存的图标名/emoji 渲染成 SVG；兼容旧数据里的 emoji 字符
function bookIcon(v){return icon(v||'book')}
function hue(seed){const h=(seed*37)%360;return `hsl(${h},75%,68%)`}
function esc(s){return String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}

function renderShelf(){
  // 分类来源用 allBooks()（已兼容旧数据的 tag->cat），确保"专项训练"等分类可见
  const cats=['全部',...new Set(allBooks().map(b=>b.cat).filter(c=>c&&c!=='微信'&&c!=='微信合集'))];
  $('#catChips').innerHTML=cats.map(c=>`<button class="chip ${state.cat===c?'active':''}" data-cat="${c}">${c}</button>`).join('');
  $('#catChips').querySelectorAll('.chip').forEach(el=>el.onclick=()=>{state.cat=el.dataset.cat;state.visible=24;renderShelf()});
  $('#btnToggleFav').classList.toggle('on',state.favOnly);

  let list=allBooks();
  if(state.cat!=='全部')list=list.filter(b=>b.cat===state.cat);
  if(state.keyword){const k=state.keyword.toLowerCase();list=list.filter(b=>b.title.toLowerCase().includes(k)||(b.author||'').toLowerCase().includes(k))}
  if(state.favOnly)list=list.filter(b=>state.favs.includes(b.key));

  const shown=list.slice(0,state.visible);
  $('#shelfCount').textContent=bigDataLoaded?`共 ${list.length.toLocaleString()} 本`:'📚 书库加载中，学习工具已可点开…';
  $('#bookGrid').innerHTML=shown.length?shown.map(b=>{
    const isFav=state.favs.includes(b.key);
    const ph=bookIcon(b.color?b.emoji:niuEmoji(b.cat));
    const cover=b.coverUrl
      ? `<img src="${esc(b.coverUrl)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="cover-ph" style="display:none">${ph}</span>`
      : ph;
    const bg=b.color?`linear-gradient(135deg,${b.color[0]},${b.color[1]})`:hue(b.id||0);
    const epN=b.eps?(expandEps(b.eps).length):0;
    const badge=epN>1?`<span class="book-ep">${epN}集</span>`:'';
    return `<div class="book-card" data-key="${b.key}">
      <div class="book-cover" style="background:${bg}">
        ${cover}${badge}
        <span class="book-tag">${esc(b.cat||'绘本')}</span>
        <button class="book-fav ${isFav?'on':''}" data-fav="${b.key}" aria-label="${isFav?'取消收藏':'加入收藏'}">${icon(isFav?'heart':'heart-o')}</button>
      </div>
      <div class="book-info">
        <div class="book-name">${esc(b.title)}</div>
        <div class="book-author"><span>${esc(b.author||'')}</span><span class="edit" data-edit="${b.key}">编辑</span></div>
      </div>
    </div>`;
  }).join(''):'<div class="empty-tip" style="grid-column:1/-1">没有找到相关书籍哦</div>';

  $('#loadMoreWrap').style.display=list.length>state.visible?'block':'none';
  $('#btnLoadMore').textContent=`加载更多 ↓（还有 ${(list.length-state.visible).toLocaleString()} 本）`;

  $('#bookGrid').querySelectorAll('.book-card').forEach(el=>{
    el.onclick=(e)=>{
      if(e.target.closest('[data-fav]')||e.target.closest('[data-edit]'))return;
      const b=allBooks().find(x=>x.key===el.dataset.key);openReader(b);
    };
  });
  $('#bookGrid').querySelectorAll('[data-fav]').forEach(el=>el.onclick=(e)=>{e.stopPropagation();toggleFav(el.dataset.fav)});
  $('#bookGrid').querySelectorAll('[data-edit]').forEach(el=>el.onclick=(e)=>{e.stopPropagation();openEdit(el.dataset.edit)});
}
function toggleFav(key){
  const i=state.favs.indexOf(key);
  const nowFav=i<0;
  if(i>=0){state.favs.splice(i,1);toast('已取消收藏')}else{state.favs.push(key);toast('已加入收藏')}
  DB.set('favs',state.favs);
  // 就地更新所有对应红心，避免整页重绘导致"刷新感"/滚动丢失
  $$('[data-fav="'+CSS.escape(key)+'"]').forEach(btn=>{
    btn.classList.toggle('on',nowFav);
    btn.innerHTML=icon(nowFav?'heart':'heart-o');
    btn.setAttribute('aria-label',nowFav?'取消收藏':'加入收藏');
  });
  const rf=$('#readerFav');
  if(currentBook&&currentBook.key===key&&rf){rf.classList.toggle('on',nowFav);rf.innerHTML=icon('heart')}
  // 仅当处于"只看收藏"视图时需要移除该卡；延迟到轻提示后重绘，保留滚动位置
  if(state.favOnly){
    const scroll=$('.pages').scrollTop;
    renderShelf();
    $('.pages').scrollTop=scroll;
  }else{
    $('#statFav')&&($('#statFav').textContent=state.favs.length);
  }
}

// ---------- 阅读浮层 ----------
let currentBook=null;
let currentAudio=null;
// 判断 url 是否为可嵌入的网页（书牛播放器页 / whb 专项页）
function embedUrl(u){
  if(!u)return '';
  if(/hingsen\.com\/(yinpinFirst|xinshiyeYinPin)/.test(u))return u;       // 书牛播放器页：无遮罩，可直接嵌
  // 专项训练：改用 https 的 prevew 预览路由，跳过"请在微信客户端打开"遮罩，且可在 https 页面直接内嵌显示内页
  if(/book\.whbjswh\.com\/pages\/nbook\/(spages|prevew)/.test(u)){
    const id=(u.match(/[?&]id=([^&#]+)/)||[])[1]||'';
    return 'https://book.whbjswh.com/pages/nbook/prevew?id='+encodeURIComponent(id);
  }
  // 学习原版：zhizhuma / bookln / apph5 学习工具页，可内嵌
  if(/mp\.zhizhuma\.com\/webappv2\/(study|translation)/.test(u))return u;
  if(/apph5\.bookln\.cn\/webappv2\/learnLetters/.test(u))return u;
  if(/mp\.bookln\.cn\/q\?c=/.test(u))return u;   // freeContent 二维码短链
  if(/mp\.bookln\.cn|bookniu\.com\/pages/.test(u))return u;
  return '';
}
let currentVideo=null;
// 集名超长阈值：任一集名超过 LONG_EP 字，整列改为单列（避免两列挤压/截断）
const LONG_EP=10;
const EP_PAGE=60;
function epItemHTML(e,i,attr,active){
  const on=i===(active||0);
  return `<button class="ep-item ${on?'on':''}" data-${attr}="${i}"><span class="ep-num">${i+1}</span><span class="ep-name">${esc(e[0]||('第'+(i+1)+'集'))}</span>${on?icon('play'):''}</button>`;
}
function epListHTML(eps,attr,active){
  const maxLen=eps.reduce((m,e)=>Math.max(m,String(e[0]||'').length),0);
  const cls='ep-list'+(maxLen>LONG_EP?' single':'');
  const n=Math.min(EP_PAGE,eps.length);
  const more=eps.length>n?`<button class="ep-more" data-attr="${attr}" data-offset="${n}" data-total="${eps.length}">显示更多（共 ${eps.length} 集）↓</button>`:'';
  return `<div class="${cls}" data-attr="${attr}">${eps.slice(0,n).map((e,i)=>epItemHTML(e,i,attr,active)).join('')}</div>${more}`;
}
function openReader(b,isNiu){
  if(!b)return;
  if(currentAudio){currentAudio.pause();currentAudio.src='';currentAudio=null}
  if(currentVideo){currentVideo.pause();currentVideo.src='';currentVideo=null}
  currentBook=b;
  $('#readerTitle').textContent=b.title;
  $('#readerFav').innerHTML=icon('heart');
  $('#readerFav').classList.toggle('on',state.favs.includes(b.key));

  const kind=b.kind||'embed';
  const eps=(kind==='audio'||kind==='video')?expandEps(b.eps):[];
  const st=Math.max(0,Math.min(b.start||0,eps.length-1));
  const cover=b.coverUrl||'';
  // 本地工具：直接内嵌 games/*.html；微信书不内嵌（微信环境限制），走提示页
  const frame=(b.wx?'':(kind==='local'?(b.file||''):embedUrl(b.url)));
  let body='';

  if(b.wx){
    // ===== 微信专享：需在微信内打开的书/工具 =====
    body=`
      <div class="reader-placeholder">${icon(b.emoji||'book')}</div>
      <div class="reader-hint"><b>${esc(b.title)}</b><br>这个内容需要在微信里打开。<br>点下方按钮会在新窗口打开，可用手机微信「扫一扫 / 在浏览器打开」访问。</div>
      <button class="btn-quiz speak" id="embedOpen" style="margin:12px auto">在微信中打开 ↗</button>`;
  } else if(kind==='video'&&eps.length){
    // ===== 视频书：一本书多集，切换观看 =====
    const list=epListHTML(eps,'vi',st);
    const poster=cover?` poster="${esc(cover)}"`:'';
    const src0=Array.isArray(eps[st])?eps[st][1]:(eps[st].src||'');
    body=`
      <div class="video-stage"><video id="mainVideo" controls playsinline preload="none"${poster} src="${esc(src0)}">你的浏览器不支持视频播放</video><button class="v-cover-play" id="vCoverPlay">▶ 播放第${st+1}集</button><button class="v-full" id="vFull" title="全屏播放">⛶ 全屏</button></div>
      <div class="video-now" id="videoNow">${esc(eps[st][0]||('第'+(st+1)+'集'))}</div>
      ${list}
      <div class="player-tip">共 ${eps.length} 集，点选即可切换观看</div>`;
  } else if(kind==='audio'&&eps.length){
    // ===== 音频书：一本书多集，切换收听 =====
    const list=eps.length>1?epListHTML(eps,'ai',st):'';
    const covHtml=cover?`<img src="${esc(cover)}" alt="" onerror="this.style.display='none'">`:icon(b.emoji||niuEmoji(b.cat));
    body=`
      <div class="player-card">
        <div class="player-cover" style="background:linear-gradient(135deg,#5B7CFA,#7C5CFF)">${covHtml}</div>
        <div class="player-info">
          <div class="player-title">${esc(b.title)}</div>
          <div class="player-sub">${eps.length>1?('共 '+eps.length+' 集 · 点选切换'):esc(b.author||'书牛故事')}</div>
        </div>
      </div>
      <div class="player-ctrl">
        <button class="pp-btn" id="ppBtn">${icon('play')}</button>
        <div class="pp-track">
          <div class="pp-bar"><div class="pp-fill" id="ppFill"></div></div>
          <div class="pp-time"><span id="ppCur">0:00</span><span id="ppDur">0:00</span></div>
        </div>
      </div>
      ${list?`${list}<div class="player-tip">点播放按钮收听，点列表切换故事</div>`:'<div class="player-tip">点播放按钮即可收听</div>'}
      <audio id="mainAudio" preload="none" data-first="${esc(Array.isArray(eps[st])?eps[st][1]:(eps[st].src||''))}"></audio>`;
  } else if(frame){
    // ===== 无内嵌资源：iframe 预览页 =====
    // https 页面无法内嵌 http（混合内容会被浏览器拦截导致空白），此时改用新窗口打开
    const mixed=location.protocol==='https:'&&/^http:\/\//i.test(frame);
    if(mixed){
      body=`
        <div class="reader-placeholder">${icon(b.emoji||niuEmoji(b.cat))}</div>
        <div class="reader-hint"><b>${esc(b.title)}</b><br>点下方按钮在新窗口即可开始。</div>
        <button class="btn-quiz speak" id="embedOpen" style="margin:12px auto">新窗口打开 ↗</button>`;
    }else{
      body=`
        <div class="embed-tip">↓ 下方是原书页面，可直接点里面的题目/播放按钮 <span class="embed-open" id="embedOpen">全屏打开 ↗</span></div>
        <div class="embed-wrap"><iframe id="bookFrame" src="${esc(frame)}" allow="autoplay; fullscreen" referrerpolicy="no-referrer"></iframe></div>
        <div class="embed-note">已启用预览模式；若个别功能受限，点「全屏打开」用浏览器打开。</div>`;
    }
  } else {
    // ===== 兜底：封面 + 打开原书 =====
    const covHtml=cover?`<div class="reader-cover"><img src="${esc(cover)}" alt="" onerror="this.style.display='none'"></div>`:'';
    body=`
      ${covHtml}
      <div class="reader-placeholder">${icon(b.emoji||niuEmoji(b.cat))}</div>
      <div class="reader-hint"><b>${esc(b.title)}</b><br>${esc(b.author||'')}${b.cat?' · '+esc(b.cat):''}<br><br>这本书请点下方「打开原书」查看完整内容。</div>`;
  }
  $('#readerBody').innerHTML=body;
  $('#reader').classList.add('show');

  if(kind==='video'&&eps.length)bindVideoPlayer(eps,st);
  else if(kind==='audio'&&eps.length)bindAudioPlayer(eps,st);
  if(frame){
    // 新窗口优先打开已去遮罩的 prevew 链接（http 源站无 https，混合内容场景下唯一可用路径）；
    // 打开失败或用户拦截时再退回原始链接
    $('#embedOpen')&&$('#embedOpen').addEventListener('click',()=>{
      const target=frame||b.url;
      if(target){const w=window.open(target,'_blank');if(!w&&b.url&&b.url!==target)window.open(b.url,'_blank')}
    });
  }
  state.recent=state.recent.filter(x=>x.key!==b.key);
  state.recent.unshift({key:b.key,title:b.title,emoji:b.emoji||niuEmoji(b.cat),url:b.url,time:Date.now()});
  state.recent=state.recent.slice(0,20);DB.set('recent',state.recent);
}
function fmtTime(s){s=Math.floor(s||0);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}
function bindAudioPlayer(list){
  const a=$('#mainAudio'),btn=$('#ppBtn'),fill=$('#ppFill'),cur=$('#ppCur'),dur=$('#ppDur');
  if(!a)return;
  currentAudio=a;
  const first=a.dataset.first||'';
  const setBtn=playing=>{btn.innerHTML=icon(playing?'pause':'play');btn.classList.toggle('playing',playing)};
  a.addEventListener('loadedmetadata',()=>{dur.textContent=fmtTime(a.duration)});
  a.addEventListener('timeupdate',()=>{cur.textContent=fmtTime(a.currentTime);fill.style.width=(a.duration?a.currentTime/a.duration*100:0)+'%'});
  a.addEventListener('ended',()=>setBtn(false));
  a.addEventListener('error',()=>{toast('音频加载失败，可点「打开原书」收听');setBtn(false)});
  // 懒加载：只有点播放/点选时才真正设置 src，打开外壳不预载音频
  btn.onclick=()=>{
    if(!a.src&&first){a.src=first;a.load()}
    if(a.paused){a.play().then(()=>setBtn(true)).catch(()=>toast('播放失败，请点「打开原书」'))}
    else{a.pause();setBtn(false)}
  };
  // 合集：点列表切换音频
  if(list&&list.length){
    $$('.ep-item').forEach(ep=>{
      ep.onclick=()=>{
        const i=+ep.dataset.ai;
        $$('.ep-item').forEach(x=>x.classList.remove('on'));
        ep.classList.add('on');
        setBtn(false);
        a.src=Array.isArray(list[i])?list[i][1]:list[i].src;a.load();
        a.play().then(()=>setBtn(true)).catch(()=>{});
      };
    });
    bindEpMore(list,'ai',()=>bindAudioPlayer(list));
  }
}
function bindEpMore(list,attr,rebind){
  const more=$('.ep-more');
  if(!more||!list)return;
  more.onclick=()=>{
    const off=+more.dataset.offset||0,n=Math.min(EP_PAGE,list.length-off);
    const box=$('.ep-list');
    if(!box||n<=0)return;
    box.insertAdjacentHTML('beforeend',list.slice(off,off+n).map((e,k)=>epItemHTML(e,off+k,attr)).join(''));
    const noff=off+n;
    if(noff<list.length){more.dataset.offset=noff;more.textContent='显示更多（共 '+list.length+' 集）↓';}
    else more.remove();
    rebind();
  };
}
function bindVideoPlayer(vid,start){
  const st=Math.max(0,Math.min(start||0,vid.length-1));
  const v=$('#mainVideo'),coverBtn=$('#vCoverPlay'),fullBtn=$('#vFull');
  if(!v)return;
  currentVideo=v;
  const playIdx=i=>{
    const e=vid[i];if(!e)return;
    if(coverBtn)coverBtn.style.display='none';
    $('#videoNow').textContent=(Array.isArray(e)?e[0]:e.name)||('第'+(i+1)+'集');
    v.src=Array.isArray(e)?e[1]:e.src;v.load();v.play().catch(()=>{});
  };
  if(coverBtn)coverBtn.onclick=()=>playIdx(st);
  if(fullBtn)fullBtn.onclick=()=>{
    const stage=v.closest('.video-stage')||v;
    const useStage=!!(stage.requestFullscreen||stage.webkitRequestFullscreen);
    const el=useStage?stage:v;
    const fn=el.requestFullscreen||el.webkitRequestFullscreen;
    if(fn){try{fn.call(el)}catch(e){toast('当前浏览器不支持全屏')}}
    else toast('当前浏览器不支持全屏');
  };
  $$('.ep-item').forEach(btn=>{
    btn.onclick=()=>{
      const i=+btn.dataset.vi;
      $$('.ep-item').forEach(x=>x.classList.remove('on'));
      btn.classList.add('on');
      playIdx(i);
    };
  });
  bindEpMore(vid,'vi',()=>bindVideoPlayer(vid,st));
}
function closeReader(){
  if(currentAudio){currentAudio.pause();currentAudio.src='';currentAudio=null}
  if(currentVideo){currentVideo.pause();currentVideo.src='';currentVideo=null}
  const f=$('#bookFrame');if(f)f.src='about:blank';
  $('#reader').classList.remove('show');stopSpeak();
}

// ---------- 拼音 ----------
// ---------- 思维训练游戏 ----------
let gamesRendered=false;
function renderGames(){
  if(gamesRendered)return;
  const list=(typeof GAMES!=='undefined')?GAMES:[];
  $('#gamesGrid').innerHTML=list.map((g,i)=>{
    let inner;
    if(g.emoji){
      inner=`<span class="emoji${String(g.emoji).length>2?' sm':''}">${esc(g.emoji)}</span>`;
    }else if(g.icon){
      inner=`<img src="${esc(g.icon)}" alt="" loading="lazy" onerror="this.style.display='none'">`;
    }else{
      inner=icon('trophy');
    }
    const style=g.grad?` style="background:linear-gradient(135deg,${esc(g.grad)})"`:'';
    const badge=g.wx?`<span class="wx-badge">微信</span>`:'';
    return `<button class="game-card" data-gi="${i}">
      ${badge}<span class="game-icon"${style}>${inner}</span>
      <span class="game-name">${esc(g.name)}</span>
    </button>`;
  }).join('');
  $('#gamesGrid').querySelectorAll('[data-gi]').forEach(el=>el.onclick=()=>openGame(list[+el.dataset.gi]));
  gamesRendered=true;
}
function openGame(g){
  if(!g)return;
  // 微信专享工具：提示需在微信中打开
  if(g.wx){
    const url=g.remote||g.url||'';
    if(window.confirm('「'+g.name+'」需要在微信中打开使用。\n点「确定」在新窗口打开链接，再复制到微信访问；点「取消」返回。')){
      if(url)window.open(url,'_blank');
    }
    return;
  }
  // 在线工具（需登录/在线接口）直接新窗口打开，避免 iframe 跨域与微信遮罩
  if(g.newtab){
    const url=g.remote||g.url||'';
    if(url){window.open(url,'_blank');toast('已在新窗口打开「'+g.name+'」')}
    else toast('该工具暂不可用');
    return;
  }
  $('#gameTitle').textContent=g.name;
  const file=g.file||'';
  // 单文件版用数据URI不好内嵌，优先用原始URL；本地多文件版用相对路径
  const url=file?file:(g.remote||g.url||'');
  $('#gameFrame').src=url;
  $('#gameOpen').onclick=()=>window.open(url,'_blank');
  $('#gameModal').classList.add('show');
}
function closeGame(){
  $('#gameModal').classList.remove('show');
  $('#gameFrame').src='about:blank';
}

function renderPinyin(){
  $('#gridShengmu').innerHTML=SHENGMU.map(p=>pinCard(p)).join('');
  let html='';
  for(const [name,arr] of Object.entries(YUNMU)){
    html+=`<div class="ym-group"><div class="ym-group-title">${name}</div><div class="pinyin-grid">${arr.map(p=>pinCard(p,true)).join('')}</div></div>`;
  }
  $('#yunmuGroups').innerHTML=html;
  $('#gridZhengti').innerHTML=ZHENGTI.map(p=>pinCard(p,true)).join('');
  bindPinCards();
  renderReadPicker();
  renderQuiz();
}

// ---------- 点读：点哪里读哪里 ----------
let readIdx=0;
function renderReadPicker(){
  $('#readPicker').innerHTML=READ_TEXTS.map((r,i)=>`<button class="read-tab ${i===readIdx?'active':''}" data-ri="${i}">${icon(r.emoji)} ${r.title}</button>`).join('');
  $('#readPicker').querySelectorAll('.read-tab').forEach(el=>el.onclick=()=>{readIdx=+el.dataset.ri;stopSpeak();renderReadPicker();renderReadPaper()});
  renderReadPaper();
}
function renderReadPaper(){
  const r=READ_TEXTS[readIdx];
  $('#readPaper').innerHTML=r.lines.map(line=>`<div class="read-line">${line.map(c=>
    `<div class="read-char" data-say="${c.t}" data-p="${stripTone(c.p||'')}"><span class="py">${c.p}</span><span class="zi">${c.t}</span></div>`
  ).join('')}</div>`).join('');
  $('#readPaper').querySelectorAll('.read-char').forEach(el=>el.onclick=()=>{
    $$('.read-char.speaking').forEach(x=>x.classList.remove('speaking'));
    el.classList.add('speaking');setTimeout(()=>el.classList.remove('speaking'),600);
    state.pinyinCount++;DB.set('pinyinCount',state.pinyinCount);
    // 有真人音节就播真人，否则读汉字（系统TTS兜底）
    const py=el.dataset.p;
    if(py&&realSrcFor(py))speakReal(py,{fallbackText:el.dataset.say});
    else speak(el.dataset.say);
  });
}
function pinCard(p,noEx){
  return `<button class="pin-card" data-p="${p.p}" data-say="${p.say}">
    <span class="pin-sound">🔊</span>
    <span class="pin-main">${p.p}</span>
    <span class="pin-say">读：${p.say}</span>
    ${noEx?'':(p.ex?`<span class="pin-ex">${p.ex}</span>`:'')}
  </button>`;
}
function bindPinCards(){
  $$('.pin-card').forEach(el=>el.onclick=()=>{
    el.classList.add('speaking');setTimeout(()=>el.classList.remove('speaking'),700);
    state.pinyinCount++;DB.set('pinyinCount',state.pinyinCount);
    // 优先真人发音：用拼音字母(data-p)查映射，查不到(如单韵母)直接读汉字(系统TTS兜底)
    const p=el.dataset.p;
    if(p&&realSrcFor(p))speakReal(p,{fallbackText:el.dataset.say});
    else speak(el.dataset.say);
  });
}
function switchPinyinTab(tab){
  $$('.ptab').forEach(t=>t.classList.toggle('active',t.dataset.tab===tab));
  $$('.pinyin-panel').forEach(p=>p.classList.toggle('active',p.id==='panel-'+tab));
}
let quizIdx=-1;
let curQuiz=null;
// 声母表（长音在前，便于拆分音节）
const SM_LIST=['zh','ch','sh','b','p','m','f','d','t','n','l','g','k','h','j','q','x','r','z','c','s','y','w'];
// 从真人音节库随机生成一道拼读题：声母 + 韵母 = 音节
function makeQuiz(){
  const P=(typeof PINYIN_AUDIO!=='undefined')?PINYIN_AUDIO:null;
  const keys=P?Object.keys(P.syllable):[];
  if(keys.length){
    // 连续随机，避免与上一题相同
    let full,guard=0;
    do{full=keys[Math.floor(Math.random()*keys.length)];guard++}
    while(full===curQuiz&&guard<10);
    const plain=stripTone(full);
    let s='',y='';
    for(const sm of SM_LIST){if(plain.indexOf(sm)===0){s=sm;break}}
    // 韵母从原始音节截取，保留 ü 的两点（如 lüe -> l + üe）
    y=s?full.slice(s.length):full;
    return {s:s||'',y:y,full:plain,display:full,src:P.syllable[full]};
  }
  // 兜底：固定题库里随机
  const q=PINDU_QUIZ[Math.floor(Math.random()*PINDU_QUIZ.length)];
  return {s:q.s,y:q.y,full:stripTone(q.full),display:q.full,word:q.word,src:''};
}
function renderQuiz(){
  const q=curQuiz=makeQuiz();
  $('#quizCard').innerHTML=`
    <div class="quiz-title">声母 + 韵母 = ？一起拼读吧</div>
    <div class="quiz-formula">
      <div class="quiz-block s">${q.s}</div><span class="quiz-plus">+</span>
      <div class="quiz-block y">${q.y}</div><span class="quiz-eq">=</span>
      <div class="quiz-block full">${q.display}</div>
    </div>
    <div class="quiz-pinyin">${q.display}</div>
    <div class="quiz-btns">
      <button class="btn-quiz speak" id="quizSpeak">🔊 听发音</button>
      <button class="btn-quiz next" id="quizNext">换一个 →</button>
    </div>`;
  $('#quizSpeak').onclick=()=>{
    const opts={fallbackText:q.word||q.full,say:q.full};
    if(q.src)speakReal(q.src,opts);
    else if(realSrcFor(q.full))speakReal(q.full,opts);
    else speak(q.word||q.full);
  };
  $('#quizNext').onclick=()=>{renderQuiz();state.pinyinCount++;DB.set('pinyinCount',state.pinyinCount)};
}

// ---------- 我的 ----------
function renderMe(){
  updateStars();
  $('#statDays').textContent=state.checkins.length;
  $('#statRead').textContent=state.recent.length;
  $('#statFav').textContent=state.favs.length;
  $('#statPinyin').textContent=state.pinyinCount;
  const lv=state.stars>=200?3:state.stars>=50?2:1;
  const lvName=['','Lv.1 拼音入门','Lv.2 阅读小能手','Lv.3 故事大王'][lv];
  $('#meLevel').textContent=lvName;
  const rl=$('#recentList');
  rl.innerHTML=state.recent.length?state.recent.slice(0,8).map(r=>`
    <div class="recent-item" data-url="${esc(r.url)}">
      <div class="recent-emoji">${icon(r.emoji||'book')}</div>
      <div class="recent-name">${esc(r.title)}</div>
      <div class="recent-time">${timeAgo(r.time)}</div>
    </div>`).join(''):'<div class="empty-tip">还没有读过书，去书架挑一本吧 📚</div>';
  rl.querySelectorAll('.recent-item').forEach(el=>el.onclick=()=>{
    if(el.dataset.url)window.open(el.dataset.url,'_blank');
  });
}
function timeAgo(ts){
  const d=Date.now()-ts,m=Math.floor(d/60000),h=Math.floor(d/3600000),day=Math.floor(d/86400000);
  if(m<1)return'刚刚';if(m<60)return m+'分钟前';if(h<24)return h+'小时前';if(day<30)return day+'天前';
  return new Date(ts).toLocaleDateString('zh-CN');
}

// ---------- 添加/编辑书源 ----------
function openAdd(){$('#addModal').classList.add('show')}
function closeModals(){$$('.modal').forEach(m=>m.classList.remove('show'))}
function openEdit(key){
  const b=allBooks().find(x=>x.key===key);if(!b)return;
  $('#eId').value=key;$('#eTitle').value=b.title;$('#eUrl').value=b.url||'';
  $('#eAuthor').value=b.author||'';$('#eCat').value=b.cat||'';
  $('#editModal').classList.add('show');
}
function saveAdd(){
  const title=$('#fTitle').value.trim(),url=$('#fUrl').value.trim();
  if(!title){toast('请输入书名');return}
  const item={id:'u'+Date.now(),title,url,author:$('#fAuthor').value.trim(),cat:$('#fCat').value.trim()||'自建',
    emoji:$('#fEmoji').value||'book',color:['#FF9A8B','#FF6A88']};
  state.books.push(item);DB.set('books',state.books);
  closeModals();$('#fTitle').value='';$('#fUrl').value='';$('#fAuthor').value='';$('#fCat').value='';$('#fEmoji').value='';
  toast('添加成功！');renderShelf();renderHome();
}
function saveEdit(){
  const key=$('#eId').value,title=$('#eTitle').value.trim();
  if(!title){toast('书名不能为空');return}
  const b=allBooks().find(x=>x.key===key);if(!b)return;
  const patch={title,url:$('#eUrl').value.trim(),author:$('#eAuthor').value.trim(),cat:$('#eCat').value.trim()};
  if(b.niuId){
    // 覆盖书牛条目：存一条 custom
    let custom=state.books.find(x=>x.niuId===b.niuId);
    if(custom)Object.assign(custom,patch);
    else state.books.push({niuId:b.niuId,...patch,emoji:b.emoji});
  }else{
    let m=state.books.find(x=>x.id===b.id);if(m)Object.assign(m,patch);
  }
  DB.set('books',state.books);closeModals();toast('已保存');renderShelf();renderHome();
}
function deleteBook(){
  const key=$('#eId').value,b=allBooks().find(x=>x.key===key);if(!b)return;
  if(b.niuId)state.books=state.books.filter(x=>x.niuId!==b.niuId);
  else state.books=state.books.filter(x=>x.id!==b.id);
  DB.set('books',state.books);closeModals();toast('已删除');renderShelf();renderHome();
}

// ---------- 事件绑定 ----------
function bind(){
  $$('[data-go]').forEach(el=>el.onclick=()=>go(el.dataset.go,el.dataset.sub));
  $('#btnCheckin').onclick=()=>{
    if(state.checkins.includes(todayKey()))return;
    state.checkins.push(todayKey());DB.set('checkins',state.checkins);
    addStars(10);toast('打卡成功！+10⭐ 连续'+calcStreak()+'天');renderHome();
  };
  $('#bookSearch').oninput=e=>{state.keyword=e.target.value.trim();state.visible=24;renderShelf()};
  $('#clearSearch').onclick=()=>{$('#bookSearch').value='';state.keyword='';renderShelf()};
  $('#btnToggleFav').onclick=()=>{state.favOnly=!state.favOnly;renderShelf()};
  $('#gameBack').onclick=closeGame;
  $('#btnLoadMore').onclick=()=>{state.visible+=24;renderShelf()};
  $('#btnAddBook').onclick=openAdd;
  $('#btnSaveBook').onclick=saveAdd;
  $('#btnSaveEdit').onclick=saveEdit;
  $('#btnDeleteBook').onclick=deleteBook;
  $$('[data-close]').forEach(el=>el.onclick=closeModals);
  $$('.ptab').forEach(t=>t.onclick=()=>switchPinyinTab(t.dataset.tab));
  $('#btnReadAll').onclick=()=>{
    const r=READ_TEXTS[readIdx];
    const text=r.lines.map(line=>line.map(c=>c.t).join('')).join('，');
    toast('开始朗读《'+r.title+'》');
    speak(text,{rate:state.rate*0.85});
  };
  $('#readerBack').onclick=closeReader;
  $('#readerFav').onclick=()=>{if(currentBook){toggleFav(currentBook.key);$('#readerFav').classList.toggle('on',state.favs.includes(currentBook.key))}};
  $('#readerSpeak').onclick=()=>{if(currentBook)speak(currentBook.title)};
  $('#readerOpen').onclick=()=>{if(currentBook&&currentBook.url)window.open(currentBook.url,'_blank');else toast('这本书还没有链接')};
  $('#starChip').onclick=()=>go('me');
  $('#rateRange').oninput=e=>{state.rate=+e.target.value;DB.set('rate',state.rate)};
  $('#voiceSelect').onchange=e=>{state.voiceURI=e.target.value;DB.set('voiceURI',state.voiceURI)};
  $('#btnTestVoice').onclick=()=>speak('小朋友你好，我是布克 AI，我们一起学拼音吧！');
  $('#btnReset').onclick=()=>{
    if(!confirm('确定清空所有学习数据吗？此操作不可恢复。'))return;
    ['books','favs','recent','stars','checkins','pinyinCount','rate','voiceURI'].forEach(k=>localStorage.removeItem('bk_'+k));
    location.reload();
  };
}

// ---------- 启动 ----------
function init(){
  hydrateIcons(); // 静态 HTML 的 data-i 占位 -> SVG
  $('#rateRange').value=state.rate;
  renderHome();renderPinyin();renderMe();bind();
  // 书库后台加载：内联数据（单文件版/file://）已就绪则跳过，否则异步 fetch，界面先秒开
  if(!bigDataLoaded){
    $('#bookCountHome')&&($('#bookCountHome').textContent='加载中…');
    // 让首屏先绘制，再开始拉取大数据
    (window.requestIdleCallback?requestIdleCallback(loadBigData):setTimeout(loadBigData,50));
  }
  // 下载 APP 按钮：读取线上 update.json，发版自动跟随最新版本
  checkAppDownload();
  // 注册 PWA
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
  }
}

function checkAppDownload(){
  const a=$('#btnDownloadApp');if(!a)return;
  fetch('https://linbook.pages.dev/update.json?t='+Date.now())
    .then(r=>{if(!r.ok)throw 0;return r.json()})
    .then(u=>{
      const name=(u.apk&&u.apk.name)||'linbookapp-v1.0.22.apk';
      a.href='https://linbook.pages.dev/'+name;
      a.setAttribute('download',name);
      const t=$('#appVerTag');if(t&&u.versionName)t.textContent='v'+u.versionName;
    }).catch(()=>{});
}
document.addEventListener('DOMContentLoaded',init);
})();
