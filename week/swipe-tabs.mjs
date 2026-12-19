// Keep iOS's edge navigation and all map and nested controls independent.
const blocked = '#map-frame, .selection, dialog, .program-topics, .program-picks, .filterbox .row, input, select, textarea, label, [contenteditable]:not([contenteditable="false"]), button, summary, a';
const minTravel = 58;
const ratio = 1.6;

export function swipeDestination(tabs, current, dx, dy) {
 if(Math.abs(dx)<minTravel || Math.abs(dx)<Math.abs(dy)*ratio)return null;
 const index=tabs.indexOf(current);
 return index<0?null:tabs[index+(dx<0?1:-1)]??null;
}

export function enableSwipeTabs(shell,nav,{current,navigate,modalOpen},win=window) {
 const tabs=Array.from(nav.querySelectorAll('[data-tab]'),a=>a.dataset.tab);
 let gesture=null;
 const cancel=()=>{gesture=null};
 shell.addEventListener('touchstart',e=>{
  cancel();
  if(e.touches.length!==1||modalOpen()||(e.target.closest(blocked)&&!nav.contains(e.target)&&!e.target.closest(".brand")))return;
  const {identifier,clientX:x,clientY:y}=e.touches[0];
  if(x<25||x>win.innerWidth-25)return;
  gesture={identifier,x,y,start:win.performance.now(),tab:current()};
 },{passive:true});
 shell.addEventListener('touchmove',e=>{
  if(!gesture)return;
  if(e.touches.length!==1){cancel();return}
  const t=e.touches[0],dx=Math.abs(t.clientX-gesture.x),dy=Math.abs(t.clientY-gesture.y);
  if(dy>14&&dy>=dx)cancel();
 },{passive:true});
 shell.addEventListener('touchcancel',cancel,{passive:true});
 shell.addEventListener('touchend',e=>{
  const g=gesture;
  cancel();
  if(!g||e.touches.length||modalOpen()||current()!==g.tab||win.performance.now()-g.start>850)return;
  const t=Array.from(e.changedTouches).find(t=>t.identifier===g.identifier);
  if(!t)return;
  const next=swipeDestination(tabs,g.tab,t.clientX-g.x,t.clientY-g.y);
  if(!next)return;
  if(e.cancelable)e.preventDefault();
  navigate(next);
 },{passive:false});
}
