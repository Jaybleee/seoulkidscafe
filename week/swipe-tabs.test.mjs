import test from 'node:test';
import assert from 'node:assert/strict';
import {enableSwipeTabs,swipeDestination} from './swipe-tabs.mjs';

const tabs=['week','map','saved'];

test('horizontal swipes change one adjacent tab without wrapping',()=>{
 assert.equal(swipeDestination(tabs,'week',-100,12),'map');
 assert.equal(swipeDestination(tabs,'map',-100,-8),'saved');
 assert.equal(swipeDestination(tabs,'saved',95,12),'map');
 assert.equal(swipeDestination(tabs,'map',95,-8),'week');
 assert.equal(swipeDestination(tabs,'week',95,0),null);
 assert.equal(swipeDestination(tabs,'saved',-95,0),null);
 assert.equal(swipeDestination(tabs,'map',-50,0),null);
 assert.equal(swipeDestination(tabs,'map',110,90),null);
});

test('gesture integration keeps map/filter interactions, browser edges, pinch zoom and scrolling',()=>{
 const handlers={},shell={addEventListener:(type,fn)=>handlers[type]=fn};
 const nav={querySelectorAll:()=>tabs.map(tab=>({dataset:{tab}})),contains:t=>t.nav};
 let current='map',modal=false,timer=0;
 enableSwipeTabs(shell,nav,{current:()=>current,navigate:t=>{current=t},modalOpen:()=>modal},{innerWidth:390,performance:{now:()=>timer}});
 const point=(x,y)=>({identifier:1,clientX:x,clientY:y});
 const start=(x=210,options={})=>handlers.touchstart({touches:[point(x,200)],target:{closest:s=>options.blocked&&s.split(", ").includes(options.blocked),nav:options.nav}});
 const end=(x=100,y=204)=>handlers.touchend({touches:[],changedTouches:[point(x,y)],cancelable:true,preventDefault(){}});
 const stillMap=()=>assert.equal(current,'map');
 for(const blocked of ['#map-frame','input','.selection','.filterbox .row','.program-topics','button','a']){
  start(210,{blocked});end();stillMap();
 }
 start(367);end();stillMap();
 start();handlers.touchmove({touches:[point(205,232)]});end();stillMap();
 start();handlers.touchmove({touches:[point(140,204),point(110,201)]});end();stillMap();
 start();handlers.touchcancel();end();stillMap();
 start();timer=900;end();stillMap();
 timer=0;modal=true;start();end();stillMap();modal=false;
 start();end();assert.equal(current,'saved');
 start(120,{nav:true,blocked:'a'});end(230);stillMap();
});
