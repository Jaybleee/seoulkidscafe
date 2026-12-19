// Animate only the main panel. Navigation and the browser chrome stay in place.
export function swipeMotion(panel,win=window){
 const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
 const limit=()=>Math.min(panel.clientWidth,win.innerWidth);
 const tx=x=>'translateX('+x+'px)';
 const ease='cubic-bezier(.2,.76,.29,1)';
 let drag=0,active=null,generation=0,leaving=null;
 function stop(){
  if(active){active.cancel();active=null}
  panel.style.removeProperty('transform');
  panel.classList.remove('tab-sliding');
  drag=0;
 }
 function animate(from,to,duration){
  panel.classList.add('tab-sliding');
  active=panel.animate([{transform:tx(from)},{transform:tx(to)}],{duration,easing:ease,fill:'both'});
  return active;
 }
 function clear(){
  generation++;
  leaving=null;
  stop();
 }
 win.addEventListener('hashchange',()=>{
  const direction=leaving?.to===win.location.hash.slice(1)?leaving.direction:0;
  clear();
  if(direction&&!reduced.matches){
   const a=animate(-direction*limit()*.4,0,245);
   a.finished.then(()=>{if(active===a)stop()},()=>{});
  }
 });
 win.addEventListener('pageshow',clear);
 return {
  drag(dx,canMove){
   if(reduced.matches)return;
   if(active)clear();
   drag=canMove?Math.sign(dx)*Math.min(Math.abs(dx),limit()*.82):Math.sign(dx)*Math.min(42,Math.abs(dx)*.19);
   panel.classList.add('tab-sliding');
   panel.style.transform=tx(drag);
  },
  reset(){
   if(!drag)return;
   const a=animate(drag,0,210);
   drag=0;
   a.finished.then(()=>{if(active===a)stop()},()=>{});
  },
  go(to,dx,navigate){
   if(reduced.matches||!drag){clear();navigate(to);return}
   const direction=Math.sign(dx),token=++generation;
   const a=animate(drag,direction*limit(),145);
   drag=0;
   a.finished.then(()=>{
    if(token!==generation)return;
    leaving={to,direction};
    navigate(to);
   },()=>{});
  }
 };
}
