// Deterministic shots. The only output is the native WebGL drawing buffer.
// All views share the interactive meshes, controller, lighting and simulation.
import * as THREE from 'three';
import {layout,lightByMode} from './panorama.js';
import {zones,colours} from './controls.js';
const v=a=>new THREE.Vector3(...a),ease=t=>t*t*(3-2*t);
const smooth=(t,a,b)=>ease(Math.max(0,Math.min(1,(t-a)/(b-a))));
export function createStudio({s,demo,vehicle,scene,ui,advance,world,applyPose,pose,navigate}){
  let cursor=-1;
  function setWorld(name,env,view,at){
    const reset=s.scenario!==name||cursor>at;
    if(reset){demo.setScenario(name);cursor=0;s.steer=0;}
    if(cursor<0)cursor=0;
    let dt=at-cursor;
    while(dt>.10000001){demo.tick(.1);dt-=.1;}
    demo.tick(Math.max(0,dt));cursor=at;
    s.reducedMotion=false;s.environment=env;
    if(s.view!==view)navigate(view);else world();
    if(reset&&name==='ARRIVING')ui.map?.center();
    if(reset&&name==='PARKED')ui.map?.overview();
    document.body.dataset.reducedMotion='false';
  }
  async function shot(t,still){
    let p,q,f,at=0,view='showroom',env=0,name='PARKED',look;
    const range=(a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
    const mix=(a,b,k)=>v(a).lerp(v(b),k);
    const move=(a,b,c,d,k,F)=>{p=mix(a,b,k);q=mix(c,d,k);f=F;};
    const orbit=(az,h,r,target,F)=>{
      p=v([Math.cos(az)*r,h,Math.sin(az)*r]);q=v(target);f=F;
    };
    s.doors.FL=false;s.app='home';s.lighting=true;
    s.slots=layout.slice();s.focusSlot=-1;s.focusPage=0;s.slotFlash=null;s.selected=null;
    if(t>=9.48&&t<27){
      s.slots[3]='assist';
      s.slotFlash={time:12.48,index:3};
    }
    for(const z of zones){s.lamps[z].colour=colours[0];s.lamps[z].level=z==='foot'?.5:.84;}
    if(still&&s.bodyStyle==='touring')lightByMode(s,colours,zones);
    if(still?.angle!=null){
      const a=still.angle*Math.PI/180;
      orbit(a,1.42,7.6,[.18*Math.cos(a),.73,.18*Math.sin(a)],29);
      if(still.doors)for(const d of Object.keys(s.doors))s.doors[d]=true;
    }else if(still?.detail){
      view='cluster';s.app=still.detail;
      p=v([-.153,1.059,-.047]);q=v([.56,.929,.112]);f=26;
    }else if(still?.camera){
      look=still.camera;env=still.environment??0;
      view=['driver','center','detail','rearCabin','keys','rightKeys','skyline','craft','dial','mirror','leftMirror','rightMirror','seats','doorTrim','gauges'].includes(look)?'cluster':'showroom';
      if(still.doors)for(const d of Object.keys(s.doors))s.doors[d]=true;
      if(still.lighting===false)s.lighting=false;
      if(still.app)s.app=still.app;
      if(still.colours)zones.forEach((z,i)=>s.lamps[z].colour=colours[still.colours[i]]);
    }else if(t<3.5){
      const u=range(0,3.5);
      orbit(1.02-.5*u,1.63-u*.71,7.42-.38*u,[.24,.69,.12],27.3);
    }else if(t<5.25){
      const u=range(3.5,5.25);
      move([3.22,.78,1.44],[3.46,.89,.98],[2.26,.73,.51],[2.37,.71,.38],u,23);
    }else if(t<8.25){
      const u=smooth(t,5.91,8.26);
      view='cluster';
      const target=pose('driver');
      s.doors.FL=smooth(t,5.25,6.21)*(1-smooth(t,7.69,8.3));
      const path=new THREE.CatmullRomCurve3([...vehicle.descriptor.ingress.map(v),target.p]);
      p=path.getPoint(u);q=v([.16,.96,-.34]).lerp(target.q,u);f=50+u*(target.fov-50);
    }else if(t<11.75){
      const u=range(8.25,11.75);
      view='cluster';s.app=t<10.21?'panorama':'quick';
      if(t>=8.77&&t<9.48)s.selected='assist';
      if(t>=9.48&&t<10.21){s.focusTime=t+3;s.focusSlot=3;}
      for(const [i,z] of zones.entries()){
        s.lamps[z].colour='#'+new THREE.Color(colours[0]).lerp(new THREE.Color(colours[[4,4,3,3][i]]),smooth(t,10.22+i*.1,11.06+i*.1)).getHexString();
      }
      move([-.52,1.245,-.11],[-.202,1.09,-.015],[.56,1.013,.028],[.56,.923,.119],u,45-19*u);
    }else if(t<27){
      name='ARRIVING';env=2;
      if(t<14.75){
        view='cluster';at=1+(t-11.75);look='driver';
      }else if(t<18.5){
        view='autonomous';at=t-10.75;
        const u=range(14.75,18.5);
        move([3.1,2.05,6.3],[2.35,4.36,9.7],[0,.8,-.4],[0,.42,-3.8],u,39);
      }else if(t<21.5){
        view='cluster';at=9.4+t-18.5;look='driver';
      }else if(t<24){
        at=14.6+t-21.5;
        const u=range(21.5,24);
        move([3.24,1.09,3.16],[2.25,1.38,5.56],[0,.7,.36],[.1,.67,-.28],u,43);
      }else{
        view='autonomous';at=21.7+t-24;
        const u=range(24,27);
        move([-2.2,12,8],[.2,14.2,7],[0,.63,-3],[0,.52,-3.4],u,48);
      }
    }else{
      env=2;
      const u=range(27,30);
      orbit(3.79+.34*u,1.01+.43*u,6.65+.93*u,[-.32,.73,-.09],29);
    }
    setWorld(name,env,view,at);
    s.time=3+t;s.startedAt=0;
    s.mode=still?.mode||(t>=10.24&&t<11.75?'gt':'drive'); s.modeAt=s.mode==='gt'?13.24:-9;s.ignition=t<1?1.5*smooth(t,.09,1):1.5;
    if(look){
      const a=pose(look);p=a.p;q=a.q;f=a.fov;
      if(name==='ARRIVING'){
        f=t<18?58:49;
        q.z-=.001;
        q.x=-.28;
      }
    }
    applyPose(p,q,f);
    // Inspect the running gear at a fixed camera pose using the same
    // distance-to-angle update as a drive. Keep subsequent shots independent.
    const distance=s.distance;
    const inspect=Number.isFinite(still?.travel);
    if(inspect)s.distance=s.startDistance+still.travel;
    advance(0,true);
    if(inspect)s.distance=distance;
    if(still?.wait||look==='driver'){
      await ui.map?.settle();
      ui.draw(0,true);
    }
    scene.render(s.time);
    for(const d of Object.keys(s.doors))s.doors[d]=false;
    return {t,at:s.scenarioTime,name,view,app:s.app,slots:s.slots.slice(),mode:s.mode,velocity:s.speed,meters:s.distance,assist:s.assist,position:p.toArray(),target:q.toArray(),fov:f};
  }
  let negative;
  return {shot,async frame(t,still=null,png=false,motion=false){
    const state=await shot(t,still);
    let canvas=scene.renderer.domElement;
    if(motion){
      // Three temporal samples per 180° shutter. Sample within the current
      // frame so a cut can never expose pixels from the following shot.
      if(!negative){negative=document.createElement('canvas');negative.width=canvas.width;negative.height=canvas.height;}
      const film=negative.getContext('2d',{alpha:false});
      film.drawImage(canvas,0,0);
      for(let i=1;i<=2;i++){
        await shot(t+i/96);
        film.globalAlpha=1/(i+1);film.drawImage(canvas,0,0);
      }
      film.globalAlpha=1;
      film.save();
      film.scale(canvas.width/3840,canvas.height/2160);
      film.shadowColor='#000c';film.shadowBlur=18;
      if(t<3.5){
        film.globalAlpha=smooth(t,.1,.62)*(1-smooth(t,2.7,3.34));
        film.fillStyle='#e0f8ff';film.font='500 119px Technor';
        film.fillText('ID.AURA  GT',176,250);
        film.font='600 31px Manrope';film.letterSpacing='8px';
        film.fillText('ELECTRIC GRAND TOURER',182,322);
      }else if(t>=27){
        film.globalAlpha=smooth(t,27.18,27.63);
        film.fillStyle='#eafaff';film.font='500 67px Technor';
        film.fillText('ID.AURA  GT    /    JOEY ZHAO',170,1901);
        film.font='500 33px Manrope';
        film.fillText('“Machina” by Scott Buckley    ·    CC BY 4.0    ·    www.scottbuckley.com.au',172,1980);
        film.fillText('Map data © OpenStreetMap contributors    ·    © OpenMapTiles',172,2030);
      }
      film.restore();
      canvas=negative;
    }
    return {state,render:scene.getRenderSize(),data:canvas.toDataURL(png?'image/png':'image/jpeg',.982).split(',')[1]};
  }};
}
