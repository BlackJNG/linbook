/* 布克 AI —— 内联 SVG 图标库（不依赖 emoji 字体，任何环境都清晰） */
(function(){
const P = {
  // 功能图标（单色，跟随文字颜色 currentColor）
  home:'<path d="M3 11l9-8 9 8h-3v10h-5v-6h-2v6H6V11H3z"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6H4z"/>',
  volume:'<path d="M3 9h4l5-4v14l-5-4H3V9z"/><path d="M15.5 8.5a5 5 0 010 7M18 5.5a9 9 0 010 13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  back:'<path d="M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20v-2z"/>',
  open:'<path d="M19 19H5V5h7V3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7h-2v7zM14 3v2h3.6l-9.8 9.8 1.4 1.4L19 6.4V10h2V3h-7z"/>',
  close:'<path d="M19 6.4L17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z"/>',
  add:'<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>',
  check:'<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/>',
  play:'<path d="M8 5v14l11-7z"/>',
  pause:'<path d="M7 5h4v14H7zm6 0h4v14h-4z"/>',
  clock:'<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3.5 2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  gear:'<path d="M19.4 13a7.8 7.8 0 000-2l2-1.6-2-3.4-2.4 1a7.5 7.5 0 00-1.7-1L15 3H9l-.3 2.9c-.6.3-1.2.6-1.7 1l-2.4-1-2 3.4 2 1.6a7.8 7.8 0 000 2l-2 1.6 2 3.4 2.4-1c.5.4 1.1.7 1.7 1L9 21h6l.3-2.9c.6-.3 1.2-.6 1.7-1l2.4 1 2-3.4-2-1.6z"/><circle cx="12" cy="12" r="2.6" fill="var(--bg,#FFF9F0)"/>',
  trash:'<path d="M6 7h12l-1 13H7L6 7z"/><path d="M4 5h16M9 5V3h6v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  // 彩色图标
  book:'<path d="M12 6c-2-1.5-4.7-2-7-1.5v13c2.3-.5 5 .1 7 1.5 2-1.4 4.7-2 7-1.5v-13c-2.3-.5-5 .1-7 1.5z" fill="#FF9A5B"/><path d="M12 6v14" stroke="#fff" stroke-width="1.1"/>',
  star:'<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9L12 2.5z" fill="#FFC93C"/>',
  heart:'<path d="M12 21s-8-4.9-8-10.5C4 7.5 6.2 5 9 5c1.3 0 2.4.6 3 1.5.6-.9 1.7-1.5 3-1.5 2.8 0 5 2.5 5 5.5C20 16.1 12 21 12 21z" fill="#FF5E8A"/>',
  'heart-o':'<path d="M12 20.3s-7.3-4.5-7.3-9.8C4.7 8 6.6 6.2 9 6.2c1.3 0 2.4.6 3 1.5.6-.9 1.7-1.5 3-1.5 2.4 0 4.3 1.8 4.3 4.3 0 5.3-7.3 9.8-7.3 9.8z" fill="none" stroke="#FF5E8A" stroke-width="1.7" stroke-linejoin="round"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3" fill="#43CEA2"/><path d="M7 3v4M17 3v4" stroke="#2FA37E" stroke-width="2" stroke-linecap="round"/><path d="M3 10h18" stroke="#fff" stroke-width="1.5"/><rect x="7" y="13" width="4" height="3" rx="1" fill="#fff"/><rect x="13" y="13" width="4" height="3" rx="1" fill="#fff"/>',
  rocket:'<path d="M12 2c3 2 4.5 5.5 4.5 9l-2 3h-5l-2-3C7.5 7.5 9 4 12 2z" fill="#4FACFE"/><circle cx="12" cy="9" r="2" fill="#fff" stroke="#3B82D6" stroke-width="1"/><path d="M9.5 14l-2 4 3-1.5M14.5 14l2 4-3-1.5" fill="#FF6B3D"/><path d="M11 17h2l-1 4z" fill="#FFC93C"/>',
  trophy:'<path d="M7 3h10v5c0 3-2 5-5 5s-5-2-5-5V3z" fill="#FFC93C"/><path d="M7 5H4v2c0 2 1.5 3.2 3 3.2M17 5h3v2c0 2-1.5 3.2-3 3.2" fill="none" stroke="#FF9A3C" stroke-width="1.6"/><path d="M10.5 13h3v3h-3zM8 19h8v2H8z" fill="#FF9A3C"/>',
  abc:'<path d="M6 19l4-12h2l4 12h-2.2l-.9-3H9.1l-.9 3H6zm3.6-5h4.8L12 7.8 9.6 14z" fill="#A18CD1"/>',
  rainbow:'<path d="M3 18a9 9 0 0118 0" fill="none" stroke="#FF6B6B" stroke-width="2.4" stroke-linecap="round"/><path d="M6 18a6 6 0 0112 0" fill="none" stroke="#FFC93C" stroke-width="2.4" stroke-linecap="round"/><path d="M9 18a3 3 0 016 0" fill="none" stroke="#43CEA2" stroke-width="2.4" stroke-linecap="round"/>',
  fox:'<path d="M4 3l4 4-3.2 1.2zM20 3l-4 4 3.2 1.2z" fill="#FF6B3D"/><path d="M12 7c-5.2 0-8.2 3.2-8.2 7.3 0 3.8 3.6 6.2 8.2 6.2s8.2-2.4 8.2-6.2C20.2 10.2 17.2 7 12 7z" fill="#FF9A5B"/><circle cx="9" cy="13.5" r="1.2" fill="#3D2A24"/><circle cx="15" cy="13.5" r="1.2" fill="#3D2A24"/><path d="M10.8 16.5l1.2 1 1.2-1" fill="none" stroke="#3D2A24" stroke-width="1.2" stroke-linecap="round"/><path d="M5.8 12.5l2.6 1M18.2 12.5l-2.6 1" stroke="#FFE0C0" stroke-width="1.6" stroke-linecap="round"/>',
  shield:'<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3z" fill="#43CEA2"/><path d="M9 12l2 2 4-4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>',
  brain:'<path d="M9.8 4C7.6 4 6 5.8 6 8c-1.4.6-2.3 2-2.3 3.6 0 1.4.7 2.6 1.8 3.2-.1 2.4 1.6 4.2 4 4.2 1.4 0 2.3-.9 2.3-2.3V6.3C12 4.9 11.2 4 9.8 4z" fill="#A18CD1"/><path d="M14.2 4c2.2 0 3.8 1.8 3.8 4 1.4.6 2.3 2 2.3 3.6 0 1.4-.7 2.6-1.8 3.2.1 2.4-1.6 4.2-4 4.2-1.4 0-2.3-.9-2.3-2.3V6.3C12 4.9 12.8 4 14.2 4z" fill="#B39DDB"/>',
  eye:'<path d="M12 5C6.5 5 2.5 9 1 12c1.5 3 5.5 7 11 7s9.5-4 11-7c-1.5-3-5.5-7-11-7z" fill="none" stroke="#4FACFE" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#4FACFE"/>',
  brush:'<path d="M12 3a9 9 0 000 18c1 0 1.7-.8 1.7-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.1 0-.9.7-1.7 1.7-1.7H16c2.8 0 5-2.2 5-5 0-4.4-4-8-9-8z" fill="#FF6B9D"/><circle cx="7.5" cy="11" r="1.3" fill="#fff"/><circle cx="10" cy="7.5" r="1.3" fill="#fff"/><circle cx="15" cy="7.5" r="1.3" fill="#fff"/>',
  maze:'<rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="#FFC93C" stroke-width="2"/><path d="M3 9h8V3M11 9v6h6V9M17 15v6h-6v-6M8 15H3v6M8 15v6" fill="none" stroke="#FF9A3C" stroke-width="1.6"/>',
  ear:'<path d="M12 3a6 6 0 00-6 6c0 3-2 4-2 7a5 5 0 0010 0" fill="none" stroke="#4FACFE" stroke-width="2" stroke-linecap="round"/><path d="M10 9a2 2 0 114 0c0 1.5-2 2-2 4" fill="none" stroke="#4FACFE" stroke-width="2" stroke-linecap="round"/>',
  hash:'<path d="M9 3L7 21M17 3l-2 18M4 9h16M3 15h16" fill="none" stroke="#43CEA2" stroke-width="2" stroke-linecap="round"/>',
  sparkle:'<path d="M12 2l2 7 7 3-7 2-2 8-2-8-7-2 7-3 2-7z" fill="#FFC93C"/>',
  puzzle:'<path d="M10 4h3a2 2 0 104 0h3v5h-2a2 2 0 100 4h2v5h-4v-2a2 2 0 10-4 0v2H4v-4h2a2 2 0 100-4H4V4h6z" fill="#A18CD1"/>',
  finger:'<path d="M10 12V5a1.5 1.5 0 013 0v6l1-1a1.5 1.5 0 012 2l-3 5a4 4 0 01-3.5 2H9a4 4 0 01-4-4v-3a1.5 1.5 0 013 0" fill="none" stroke="#FF8A5B" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2" fill="#43CEA2"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="#2FA37E" stroke-width="2"/>'
};

function icon(name, extra){
  return '<svg class="ic-svg '+(extra||'')+'" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+(P[name]||P.book)+'</svg>';
}
// 把 DOM 中 <span data-i="xxx"> 占位替换为 svg
function hydrate(root){
  (root||document).querySelectorAll('[data-i]').forEach(function(el){
    el.innerHTML=icon(el.getAttribute('data-i'));
    el.removeAttribute('data-i');
  });
}
window.ICONS=P;window.icon=icon;window.hydrateIcons=hydrate;
})();
