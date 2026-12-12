import {createMonitor} from './monitor.js';
import {createConsoleMap} from './console-map.js';
import {paintHorizon} from './horizon.js';
import {wheelCommand,tickPanorama,widgets,overview} from './panorama.js';
import {paintConsole,hitAt} from './displays.js';
import {parked} from './controls.js';
const $=s=>document.querySelector(s);
function display(w,h){
  const el=document.createElement('canvas');el.width=w;el.height=h;return el;
}
export function createCockpitUI({s,demo,audio,quality,command,notify,vehicle,scene}){
  const focus=$('#display'),surface=$('#display canvas'),targets=$('#targets');
  const preview=createMonitor(scene,vehicle,s,demo);
  const portrait=()=>innerHeight>=innerWidth;
  const res=quality.capture?2:1;
  const canvases={console:display(1680*res,760*res),cluster:display(1536,384),ribbon:display(3456,384)};
  let map,mapPromise,mapError=false,dirty=true,acc=0,screenHit=[],focusHit=[],gesture,hover='',signature='';
  const invalidate=()=>{dirty=true;};
  function ensureMap(){
    if(mapPromise)return mapPromise;
    mapError=false;
    return mapPromise=createConsoleMap($('#map-host'),{getNavigation:()=>s,onChange:invalidate,onError:e=>{console.warn(e);mapError=true;}})
      .then(m=>{map=m;invalidate();return m;})
      .catch(e=>{mapError=true;console.warn(e.message);invalidate();});
  }
  function activate(id,v){
    if(id==='retry-map'){map?.destroy();map=mapPromise=null;ensureMap();return;}
    command(id,v);invalidate();
  }
  function setTargets(list){
    const next=list.map(r=>[r.id,r.label,r.x,r.y].join('|')).join(',');
    if(signature!==next){
      signature=next;
      const focused=targets.contains(document.activeElement)?document.activeElement.dataset.id:null;
      const els=list.map(r=>{
        const range=r.kind==='range';
        const el=document.createElement(range?'input':'button');
        if(range){
          el.type='range';el.min='0';el.max=r.id.startsWith('temperature:')?'24':r.id==='hue'?'359':/^eq:\d$/.test(r.id)?'12':'100';el.step=r.id==='limit'?'10':'1';
          // Touch uses the full drawn track. Suppress the native thumb's
          // shorter track so it cannot apply a second, offset input event.
          el.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
          el.oninput=()=>activate(r.id,el.valueAsNumber/Number(el.max));
        }else{
          el.onclick=e=>{if(e.detail!==0)return;if(r.id==='rotate'){preview.rotate(.195);invalidate();}else activate(r.id==='pan'?'map:center':r.id);};
        }
        if(r.kind==='map')el.style.zIndex=0;
        el.dataset.id=r.id;el.setAttribute('aria-label',r.label);
        if(r.kind==='button'&&r.w<.105)el.title=r.label;
        el.style.cssText=(r.kind==='map'?'z-index:0;':'z-index:1;')+'left:'+100*r.x+'%;top:'+100*r.y+'%;width:'+r.w*100+'%;height:'+r.h*100+'%;';
        return el;
      });
      targets.replaceChildren(...els);
      if(focused)els.find(el=>el.dataset.id===focused)?.focus({preventScroll:true});
    }
    list.forEach((r,i)=>{
      const el=targets.children[i];
      if(r.kind==='range'){el.value=Math.round(r.value*Number(el.max));el.setAttribute('aria-valuetext',r.id==='limit'?s.chargeTarget+'%':r.id.startsWith('temperature:')?(16+r.value*12).toFixed(1)+' degrees Celsius':r.id==='hue'?el.value+'°':r.id==='eq:pan'?(el.value==50?'Centred':Math.abs(el.value*2-100)+'% '+(el.value>50?'right':'left')):r.id.startsWith('eq:')?(el.value-6)+' dB':el.value+'%');}
      if(r.active!=null)el.setAttribute('aria-pressed',r.active);
    });
  }
  function slotAt(p,full){
    if(p?.panel==='ribbon')return Math.min(5,Math.max(0,Math.floor(p.u*6)));
    if(p?.panel!=='console')return -1;
    if(s.app==='home'&&p.u>=-.03&&p.u<=1.03&&p.v>=0&&p.v<.172)return Math.min(5,Math.max(0,Math.floor(p.u*6)));
    const hit=hitAt(full?focusHit:screenHit,p.u,p.v);
    return hit?.kind==='slot'?Number(hit.id.split(':')[1]):-1;
  }
  let lastTelemetry='';
  function draw(dt,force=false){
    if(s.app==='map'||s.app==='home'||s.app==='assist')map?.tick(dt);
    acc+=dt;
    tickPanorama(s);
    const telemetry=[s.pedestrian,Math.round(s.speed),s.nextTurnMeters,s.assistPhase,s.focusSlot,s.mode].join('/');
    const immediate=force||lastTelemetry!==telemetry;
    const animate=!s.reducedMotion&&(s.app==='climate'&&s.fan||['home','audio'].includes(s.app)&&audio.playing||s.app==='light'||s.app==='assist');
    if(!immediate&&!dirty&&acc<(animate ? .04 : .095)&&s.time-Math.max(s.appAt,s.deckAt,s.focusTime,s.slotFlash?.time??-1)>.65)return;
    if(!immediate&&acc<.032)return;
    lastTelemetry=telemetry;
    dirty=false;acc=0;
    s.clock=quality.capture?'19:42':new Date().toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
    const glassPreview=gesture?.moved&&gesture.key&&parked(s)?slotAt(gesture.last,gesture.full):-1;
    const updated=paintHorizon(canvases,gesture?.moved&&gesture.key?
      {...s,draggingWidget:true,focusSlot:glassPreview,focusPage:0}:s,audio,demo);
    const monitor=s.app==='car'&&s.view!=='showroom'?preview.snapshot():s.app==='light'&&s.view!=='showroom'?preview.cabin():s.app==='assist'&&s.view!=='showroom'?preview.assist():null;
    const drag=gesture?.moved&&gesture.hit?.kind==='pin'?gesture.last:null;
    const dragWidget=gesture?.moved&&gesture.key?{key:gesture.key,index:slotAt(gesture.last,gesture.full),
      u:gesture.last.panel==='ribbon' ? .5 : gesture.last.u,v:gesture.last.panel==='ribbon'?0:gesture.last.v}:null;
    const swipe=gesture?.moved&&gesture.deck&&!gesture.key?Math.max(-1,Math.min(1,(gesture.last.u-gesture.p.u)/gesture.deck.w)):0;
    const coverDrag=gesture?.moved&&gesture.hit?.kind==='record'?Math.max(-1,Math.min(1,(gesture.last.u-gesture.p.u)/gesture.hit.w)):0;
    const options={monitor,drag,dragWidget,swipe,coverDrag,hover,pressed:gesture?.hit?.id,mapError};
    screenHit=paintConsole(canvases.console,s,audio,map,options);
    vehicle.upload(updated);
    if(s.view==='console'){
      const mobile=portrait();
      const zoom=mobile?1.5:Math.max(res,Math.min(2.5,Math.ceil(innerWidth*devicePixelRatio/1440)));
      const w=mobile?1050:1680*zoom,h=mobile?1725:760*zoom;
      if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;}
      if(!mobile&&zoom===res){surface.getContext('2d').drawImage(canvases.console,0,0);focusHit=screenHit;}
      else focusHit=paintConsole(surface,s,audio,map,{...options,portrait:mobile});
      setTargets(focusHit);surface.style.filter='brightness('+s.brightness+')';
    }
    $('#cluster-text').textContent=Math.round(s.speed)+' km/h · '+s.assist+' · '+s.roadName+' '+s.nextTurnMeters+' m';
    $('#velocity').textContent=Math.round(s.speed);
    $('#assist-state').textContent=s.assist;
    $('#assist-detail').textContent=s.pedestrian?'Crosswalk  ·  '+Math.round(s.crossingDistance)+' m':s.leadGap!=null?'Lead vehicle  ·  '+s.leadGap+' m':s.charging?'Connected  ·  '+Math.round(s.soc)+'%':s.routeComplete?'Autostadt':'Driver assistance simulation';
    document.body.dataset.warn=String(s.pedestrian);
    const drive=$('#drive'),start=parked(s)&&!s.charging;
    const label=s.charging?'Disconnect':start?(s.routeComplete?'Replay':'Start drive'):'Park';
    if(drive.dataset.label!==label){drive.dataset.label=label;drive.innerHTML=label+' <span>↗</span>';}
  }
  function locate(e,full){
    if(full){
      const r=targets.getBoundingClientRect();
      return {panel:'console',u:(e.clientX-r.left)/r.width,v:(e.clientY-r.top)/r.height};
    }
    return vehicle.pick(scene.camera,e.clientX,e.clientY);
  }
  function pointer(el,full){
    let repeating,turns=0,lastWheel=0,lastSeat;
    function releaseKey(){
      clearTimeout(repeating);
      vehicle.holdKey(null,false);
    }
    function cancel(){
      releaseKey();gesture=null;invalidate();
    }
    function turn(seat,count){
      if(!count)return;
      vehicle.moveRocker(seat,Math.sign(count),s.time,true);
      const value=s[seat+'Temp']+.5*count;
      activate('temperature:'+seat,(value-16)/12);
    }
    function pressKey(action){
      vehicle.holdKey(action,true);
      vehicle.moveRocker(action.split('-')[0],action.endsWith('-up')?1:-1,s.time);
      const repeat=delay=>{
        if(!gesture||gesture.p.action!==action||gesture.moved||s.view!=='cluster'||document.hidden){
          releaseKey();return;
        }
        activate(action);
        repeating=setTimeout(()=>repeat(140),delay);
      };
      repeat(460);
    }
    function down(e){
      if(!e.isPrimary||e.button!==0)return;
      const p=locate(e,full);
      if(!p)return;
      const hit=p.panel==='console'?hitAt(full?focusHit:screenHit,p.u,p.v):null;
      if(!full&&s.view==='showroom'&&!p.action)return;
      if(!hit&&!p.action&&!p.panel)return;
      const key=hit?.kind==='widget'?hit.id.split(':')[1]:hit?.kind==='slot'?s.slots[slotAt(p,full)]:null;
      const deck=s.app==='home'&&p.panel==='console'&&hit?.kind!=='range'&&(full?focusHit:screenHit).find(t=>t.kind==='deck'&&p.u>=t.x&&p.u<t.x+t.w&&p.v>=t.y&&p.v<t.y+t.h);
      const card=s.app==='home'&&(deck?(s.deck===0?({'app:light':'light','app:energy':'energy','app:quick':'time','app:map':'nav','app:climate':'climate','app:car':'assist','app:assist':'assist','app:audio':'media','app:albums':'media','app:sound':'media'}[hit.id]||null):['light','climate','energy'][s.deck]):hit?.id==='app:audio'&&hit.w>.18?'media':null);
      gesture={p,hit,key,full,deck,card,at:performance.now(),x:e.clientX,y:e.clientY,last:p,id:e.pointerId,moved:false};
      if(full||s.view==='cluster'){
        e.preventDefault();e.stopImmediatePropagation();el.setPointerCapture(e.pointerId);
      }
      if(!full&&s.view==='cluster'&&p.action){
        if(p.action.endsWith('-roll')){
          gesture.seat=p.action.split('-')[0];gesture.detent=e.clientY;
        }else if(/^(driver|passenger)-(up|down)$/.test(p.action)){
          gesture.spring=true;pressKey(p.action);
        }
      }
      if(hit?.kind==='range')activate(hit.id,Math.max(0,Math.min(1,(p.u-hit.x)/hit.w)));
      invalidate();
    }
    function move(e){
      if(!gesture){
        if(full){const p=locate(e,true);const id=hitAt(focusHit,p.u,p.v)?.id||'';if(id!==hover){hover=id;invalidate();}}
        return;
      }
      const {hit,id}=gesture;
      if(e.pointerId!==id)return;
      if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>6)gesture.moved=true;
      if(gesture.spring){
        if(gesture.moved)releaseKey();
        return;
      }
      if(gesture.seat){
        // Keep each temperature step usable even when the rocker is
        // seen from the back seat. Pointer capture extends past its lip.
        const pitch=e.pointerType==='touch'?14:12;
        const steps=Math.trunc((gesture.detent-e.clientY)/pitch);
        if(steps){turn(gesture.seat,steps);gesture.detent-=steps*pitch;}
        return;
      }
      const p=locate(e,full);
      if(gesture.card&&gesture.moved&&!gesture.key){
        const vertical=gesture.y-e.clientY>Math.max(10,Math.abs(e.clientX-gesture.x)*.85);
        if(vertical||p?.panel==='ribbon'||p?.panel==='console'&&p.v<.172)gesture.key=gesture.card;
      }
      if(gesture.key&&p?.panel==='ribbon'){gesture.last=p;invalidate();return;}
      if(!hit)return;
      if(p?.panel!=='console')return;
      if(hit.kind==='range')activate(hit.id,Math.max(0,Math.min(1,(p.u-hit.x)/hit.w)));
      if(hit.kind==='orbit'&&gesture.moved)preview.rotate((p.u-gesture.last.u)/hit.w);
      if(hit.kind==='map'&&gesture.p.v>=.092&&gesture.moved)map?.pan((p.u-gesture.last.u)/hit.w,(p.v-gesture.last.v)/hit.h);
      gesture.last=p;invalidate();
    }
    function up(e){
      if(!gesture||gesture.id!==e.pointerId)return;
      const {hit,p,moved,at,key,deck,card}=gesture,end=locate(e,full),held=performance.now()-at>500;
      if(gesture.seat||gesture.spring){
        if(gesture.seat&&!moved)turn(gesture.seat,p.direction);
        cancel();return;
      }
      gesture=null;invalidate();
      if(!moved){
        if(p.action){
          const action=wheelCommand(s,p.action,held);
          if(action!==p.action)vehicle.press(p.action,s.time);
          activate(action);
        }else if(p.panel==='ribbon'){
          const fields=overview(s,audio);
          const key=fields?.[p.u<.5?0:1];
          const i=fields?s.slots.indexOf(key):slotAt(p,false);
          if(s.pedestrian)return;
          if(fields&&!key){activate('browse:next');return;}
          if(i===-1){activate('app:'+widgets[key][2]);return;}
          if(s.app==='panorama'&&s.selected)activate('slot:'+i);
          else {activate('focus:'+i);if(held&&s.focusSlot===i)activate('focus:open');}
        }else if(p.panel==='cluster')activate('app:quick');
        else if(card&&held&&parked(s)){
          activate('app:panorama');activate('pick:'+card);
        }else if(hit?.kind==='orbit'){preview.rotate(.195);invalidate();}
        else if(hit?.kind==='pin')activate('pin');
        else if(hit?.kind==='map'){
          const i=map?.pick?.((p.u-hit.x)/hit.w,(p.v-hit.y)/hit.h)??-1;
          if(i>=0)activate('place:'+i);
        }else if(hit&&['button','widget','slot','deck','record'].includes(hit.kind))activate(hit.id);
        else if(!full&&!hit&&p.panel)activate('view:console');
      }else if(hit?.kind==='record'&&end?.panel==='console'){
        const dx=(end.u-p.u)/hit.w;
        if(Math.abs(dx)>.12)activate(dx<0?'next':'previous');
      }else if(key){
        const index=slotAt(end,full);
        if(index>=0){
          activate('put:'+index,key);
          if(card&&parked(s)&&full)notify(widgets[key][0]+'   ·   Panorama  0'+(index+1));
        }
      }else if(deck&&end?.panel==='console'){
        const dx=(end.u-p.u)/deck.w;
        if(Math.abs(dx)>.09)activate(dx<0?'deck:next':'deck:prev');
      }else if(s.app==='quick'&&p.panel==='console'&&end?.panel==='console'&&p.v-end.v>.16&&hit?.kind!=='range')activate('back');
      else if(p.panel==='console'&&end?.panel==='console'&&p.v<.092&&end.v-p.v>.11)activate('app:quick');
      else if(hit?.kind==='pin'){
        if(end?.panel==='console'&&end.v<.1&&end.u>=0&&end.u<=1)activate('pin:drag');
      }
    }
    el.addEventListener('pointerdown',down,true);el.addEventListener('pointermove',move);
    el.addEventListener('pointerup',up,true);
    el.addEventListener('pointercancel',cancel);
    el.addEventListener('lostpointercapture',e=>{if(gesture?.id===e.pointerId)cancel();});
    window.addEventListener('blur',cancel);
    el.addEventListener('pointerleave',()=>{hover='';invalidate();});
    el.addEventListener('wheel',e=>{
      const p=locate(e,full);
      if(!full&&s.view==='cluster'&&/^(driver|passenger)-(roll|up|down)$/.test(p?.action)){
        e.preventDefault();e.stopImmediatePropagation();
        const t=performance.now(),seat=p.action.split('-')[0];
        if(t-lastWheel>220||seat!==lastSeat)turns=0;
        lastWheel=t;lastSeat=seat;
        const delta=-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1);
        if(Math.sign(delta)!==Math.sign(turns))turns=0;
        turns+=Math.max(-48,Math.min(48,delta));
        const n=Math.trunc(turns/48);
        if(n){turn(seat,n);turns-=48*n;}
        return;
      }
      if(s.app!=='map'&&s.app!=='home'&&s.app!=='assist')return;
      if(p?.panel!=='console')return;
      if(hitAt(full?focusHit:screenHit,p.u,p.v)?.id==='pan'){
        e.preventDefault();map?.zoom(-Math.sign(e.deltaY)*.45);
      }
    },{passive:false,capture:true});
  }
  pointer(focus,true);pointer(scene.renderer.domElement,false);
  return {canvases,draw,ensureMap,invalidate,get map(){return map;},get hit(){return screenHit;}};
}
