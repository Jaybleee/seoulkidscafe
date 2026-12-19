// Ignore tiny scroll jitter and Safari rubber-banding. Expose a pure state step for tests.
export function tabScrollState(y=0){
 return {y:Math.max(0,y),delta:0,hidden:false};
}
export function stepTabScroll(prev,rawY,{locked=false,limit=Infinity}={}){
 const y=Math.max(0,Math.min(rawY,limit));
 if(locked||y<=24)return tabScrollState(y);
 const step=y-prev.y;
 if(!step)return {...prev,y};
 const delta=(Math.sign(step)===Math.sign(prev.delta)?prev.delta:0)+step;
 if(prev.hidden&&delta<=-8)return {y,delta:0,hidden:false};
 if(!prev.hidden&&y>=72&&delta>=34)return {y,delta:0,hidden:true};
 return {y,delta,hidden:prev.hidden};
}

export function autoHideTabs(nav,win=window,doc=document){
 const root=doc.documentElement;
 let state=tabScrollState(win.scrollY),tick=0;
 const reflect=()=>{root.classList.toggle("tabs-hidden",state.hidden)};
 const reveal=()=>{state=tabScrollState(win.scrollY);reflect()};
 function onScroll(){
  if(tick)return;
  tick=win.requestAnimationFrame(()=>{
   tick=0;
   state=stepTabScroll(state,win.scrollY,{
    locked:Boolean(nav.querySelector(":focus-visible")),
    limit:Math.max(0,root.scrollHeight-win.innerHeight)
   });
   reflect();
  });
 }
 win.addEventListener("scroll",onScroll,{passive:true});
 win.addEventListener("hashchange",reveal);
 win.addEventListener("resize",reveal);
 win.addEventListener("pageshow",reveal);
 nav.addEventListener("focusin",reveal);
 nav.addEventListener("click",reveal);
}
