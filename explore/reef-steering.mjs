import * as T from 'three';

const clamp=T.MathUtils.clamp,tau=Math.PI*2;
const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const steer=new T.Vector3(),probe=new T.Vector3(),closest=new T.Vector3(),delta=new T.Vector3(),wish=new T.Vector3();
const approach=(a,b,step)=>a+clamp(b-a,-step,step);

// Cruise speed (body lengths per second), preferred range and schooling affinity.
const habits={
  clown:[.66,1.35,.16],tang:[.92,2.85,.45],yellow:[.78,2.3,.40],copper:[.60,1.95,.12],
  idol:[.76,2.45,.38],emperor:[.64,2.35,.12],parrot:[.72,2.65,.22],gramma:[.53,1.35,.10],
  lion:[.36,1.55,.04],box:[.53,1.65,.12],cardinal:[.46,1.25,.55],fire:[.69,1.60,.23]
};

export function initSwimmer(f){
  const [pace,range,social]=habits[f.key];
  f.cruise=pace*(.66+.51*f.scale);f.range=range;f.social=social;
  f.approachAngle=f.seed;f.territory=f.body.position.clone();f.yaw=f.seed*2.24;f.pitch=0;f.turn=0;
  f.speed=f.cruise*.65;f.velocity=new T.Vector3();f.passSide=f.n%2?-1:1;
  f.avoidAngle=0;f.sensorTime=0;f.stalled=0;f.detour=0;f.exit=new T.Vector3();f.nearby=[];f.gait={value:new T.Vector2(f.seed*3,.5)};
  f.body.rotation.order='YXZ';f.body.rotation.y=f.yaw;
}

function nearestWater(p,r,hulls,peers,shoal,self){
  let gap=Infinity;
  for(const {world} of hulls)gap=Math.min(gap,world.distanceToPoint(p)-r);
  for(const other of peers){
    if(other!==self)gap=Math.min(gap,p.distanceTo(other.body.position)-r-other.radius);
  }
  for(const s of shoal)gap=Math.min(gap,p.distanceTo(s.position)-r-s.radius);
  return gap;
}

const normal=new T.Vector3(),candidate=new T.Vector3(),escape=new T.Vector3();
function slideSphere(point,center,span){
  normal.subVectors(point,center);const d=normal.length();
  if(d>=span)return;
  if(d<1e-8)normal.set(0,1,0);else normal.multiplyScalar(1/d);
  point.addScaledVector(normal,span-d);
}
function advance(f,peers,nearby,hulls,floor,dt){
  const p=f.body.position,r=f.radius;
  candidate.copy(probe);
  // Contact is a sliding constraint. Preserve tangential travel when a fin
  // sweeps by or two neighbours meet. The extra margin begins the turn early.
  for(let pass=0;pass<4;pass++){
    for(const h of hulls){
      const box=h.sweep??h.world;
      box.clampPoint(candidate,closest);
      slideSphere(candidate,closest,r+.16);
    }
    for(const s of nearby)slideSphere(candidate,s.position,r+s.radius+.055);
    for(const other of peers)if(other!==f)slideSphere(candidate,other.body.position,r+other.radius+.025);
    if(candidate.y<floor(candidate.x,candidate.z,r,candidate.y)+r){
      // Slide along the available component at a ledge or under an
      // overhang. Keep the swimmer's existing height when that is clear.
      const y=candidate.y;
      if(p.y>=floor(candidate.x,candidate.z,r,p.y)+r)candidate.y=p.y;
      else if(y>=floor(candidate.x,p.z,r,y)+r)candidate.z=p.z;
      else if(y>=floor(p.x,candidate.z,r,y)+r)candidate.x=p.x;
      else if(y>=floor(p.x,p.z,r,y)+r)candidate.set(p.x,y,p.z);
      else candidate.copy(p);
    }
    candidate.y=Math.min(10.65-r,candidate.y);
  }
  normal.subVectors(candidate,p);
  const travel=normal.length(),limit=(2.2+f.cruise)*dt;
  if(travel>limit)normal.multiplyScalar(limit/travel);
  // A segment shortened at a steep ledge must also lie in open water.
  candidate.copy(p).add(normal);
  if(candidate.y<floor(candidate.x,candidate.z,r,candidate.y)+r)candidate.copy(p);
  // Ease out of the comfort margin. At the body's actual boundary the
  // collision constraint still takes priority over acceleration.
  normal.subVectors(candidate,p).multiplyScalar(1/dt).sub(f.velocity).clampLength(0,3.1*dt);
  probe.copy(p).addScaledVector(f.velocity,dt).addScaledVector(normal,dt);
  if(probe.y+r<=10.65&&probe.y>=floor(probe.x,probe.z,r,probe.y)+r&&nearestWater(probe,r,hulls,peers,nearby,f)>=0)candidate.copy(probe);
  f.velocity.subVectors(candidate,p).multiplyScalar(1/dt);p.copy(candidate);
}

export function swimResidents(peers,floor,hulls,silver,time,dt,food,foodTime){
  if(!dt)return;
  const bedFloor=floor.bed??floor;
  for(const f of peers){
    const p=f.body.position,r=f.radius,seed=f.seed;
    const phase=time*(.14+.036*f.cruise)+seed;
    const feeding=foodTime>0&&f.seat>=0;
    const interest=feeding?clamp((5.6-foodTime-f.seat*.14)*1.4,0,1)*Math.min(1,foodTime):0;
    const rhythm=.69+.26*Math.sin(time*.49+seed)+.12*Math.sin(time*.97-seed);
    wish.set(f.territory.x+f.range*Math.sin(phase)+.57*Math.sin(phase*1.72+seed),
      f.territory.y+.37*Math.sin(phase*1.33+seed),
      f.territory.z+f.range*.65*Math.cos(phase)+.26*Math.sin(phase*2-seed));
    let speed=f.cruise*rhythm;
    if(interest){
      const a=f.approachAngle+f.passSide*.24*(5.6-foodTime),orbit=.29+.78*r+.06*f.seat;
      probe.set(food.x+orbit*Math.cos(a),food.y+.25*Math.sin(a+seed),food.z+orbit*Math.sin(a));
      wish.lerp(probe,interest);
      speed+=interest*f.cruise*(.16+.64*Math.min(1,p.distanceTo(wish)/2));
    }
    let preferredBed=floor(wish.x,wish.z,r+.20,wish.y);
    // A grazing or feeding target can be on the far side of the traffic
    // channel. Keep the approach on the accessible side of the reef.
    for(let n=0;preferredBed>wish.y+1.4&&n<4;n++){
      wish.lerp(f.territory,.32);preferredBed=floor(wish.x,wish.z,r+.20,wish.y);
    }
    wish.y=Math.max(wish.y,Math.min(7.2,bedFloor(wish.x,wish.z,r+.20,wish.y)+r+.74));
    const distance=p.distanceTo(wish);
    steer.subVectors(wish,p).multiplyScalar(1/Math.max(.45,distance));
    speed*=.44+.56*Math.min(1,distance/.95);
    // Look beyond the nose. Neighbours on crossing courses give way before
    // their bodies meet. Same-species companions weakly align while cruising.
    for(const other of peers){
      if(other===f)continue;
      delta.subVectors(p,other.body.position);
      probe.copy(f.velocity).sub(other.velocity);
      const lead=clamp(-delta.dot(probe)/(probe.lengthSq()+.015),0,1.3);
      delta.addScaledVector(probe,lead);
      const d=delta.length(),span=r+other.radius+.12;
      if(d<span+1.05){
        const pressure=Math.max(0,1-(d-span)/1.05);
        steer.addScaledVector(delta,Math.min(3,pressure*pressure*1.65)/Math.max(.08,d));
        speed*=1-.14*clamp(pressure,0,1);
      }else if(!interest&&other.key===f.key&&d<3.2){
        steer.addScaledVector(other.velocity,f.social*(1-d/3.2));
      }
    }
    // Only nearby silver fish participate in local steering and the nose probe.
    const nearby=f.nearby;nearby.length=0;
    for(const s of silver){
      if(Math.abs(p.x-s.position.x)>r+3||p.distanceToSquared(s.position)>(r+3)**2)continue;
      nearby.push(s);delta.subVectors(p,s.position);
      const d=delta.length(),gap=d-r-s.radius;
      if(gap<1)steer.addScaledVector(delta,(1-gap)*.65/Math.max(.1,d));
    }
    escape.set(0,0,0);
    for(const h of hulls){
      h.world.clampPoint(p,closest);delta.subVectors(p,closest);
      const d=delta.length(),gap=d-r;
      if(h.future){
        probe.copy(p).addScaledVector(f.velocity,1.4);h.future.clampPoint(probe,closest);
        normal.subVectors(probe,closest);const predicted=normal.length();
        if(predicted<r+1.35){
          if(predicted<.01){h.future.getCenter(closest);normal.subVectors(p,closest);}
          const urgency=clamp((r+1.35-predicted)/1.05,0,2);
          const box=h.future;
          // A fish caught over a rock cannot dive under a passing wing. Peel
          // away along the nearer open flank while there is room to turn.
          if(p.y<box.max.y&&box.min.y-floor(p.x,p.z,r+.20,p.y)<2*r+.72){
            const left=Math.abs(p.x-box.min.x),right=Math.abs(box.max.x-p.x);
            const back=Math.abs(p.z-box.min.z),front=Math.abs(box.max.z-p.z);
            if(Math.min(left,right)<Math.min(back,front))normal.set(left<right?-1:1,.14,0);
            else normal.set(0,.14,back<front?-1:1);
          }
          normal.normalize();steer.addScaledVector(normal,2.8*urgency);speed+=.30*urgency;
          escape.addScaledVector(normal,urgency*.60);
        }
      }
      if(gap<2.1){
        const force=clamp(1-gap/2.1,0,1.5);
        steer.addScaledVector(delta,2.8*force*force/Math.max(.06,d));
        steer.x+=.40*force*f.passSide*delta.z/Math.max(.06,d);
        steer.z-=.40*force*f.passSide*delta.x/Math.max(.06,d);
        speed+=.55*force*f.cruise;
      }
    }
    const forward=Math.max(.65,.5+f.speed);
    probe.set(p.x+Math.cos(f.yaw)*forward,p.y,p.z-Math.sin(f.yaw)*forward);
    const bed=bedFloor(probe.x,probe.z,r+.22,probe.y);
    const closeBed=bedFloor(p.x,p.z,r+.23,p.y);
    const buffer=Math.max(closeBed,bed)+r+.88-p.y;
    if(buffer>0){
      const left=bedFloor(p.x-.52,p.z,r,p.y),right=bedFloor(p.x+.52,p.z,r,p.y);
      const back=bedFloor(p.x,p.z-.52,r,p.y),front=bedFloor(p.x,p.z+.52,r,p.y);
      steer.x+=clamp(left-right,-1.6,1.6)*Math.min(1.6,buffer);
      steer.z+=clamp(back-front,-1.6,1.6)*Math.min(1.6,buffer);
      steer.y+=clamp(buffer*2.8,0,3.2);
    }
    if(floor.trafficNormal){
      const gap=floor.trafficNormal(p,r,normal);
      if(gap<1.35)steer.addScaledVector(normal.normalize(),2.4*(1-gap/1.35)**2);
    }
    if(p.y>7.8)steer.y-=1.4*(p.y-7.8);
    let yaw=Math.atan2(-steer.z,steer.x);
    let pitch=clamp(Math.atan2(steer.y,Math.max(.3,Math.hypot(steer.x,steer.z))),-.64,.68);

    // Retain a passing side between sonar sweeps to avoid left/right hunting.
    f.sensorTime-=dt;
    if(f.sensorTime<=0){
      f.sensorTime=.16+.035*Math.abs(Math.sin(seed));
      let best=-Infinity;
      for(const turn of [0,.62*f.passSide,-.62*f.passSide,1.24*f.passSide,-1.24*f.passSide,2.02*f.passSide,-2.02*f.passSide]){
        const a=yaw+turn,reach=.73+speed*.91;
        probe.set(p.x+Math.cos(a)*reach,p.y+Math.sin(pitch)*reach,p.z-Math.sin(a)*reach);
        const clearance=Math.min(probe.y-floor(probe.x,probe.z,r,probe.y)-r,nearestWater(probe,r,hulls,peers,nearby,f));
        const score=clamp(clearance,-1.6,.48)*2.7-.27*Math.abs(turn)-.14*Math.abs(turn-f.avoidAngle);
        if(score>best){best=score;f.avoidAngleNext=turn;}
        if(turn===0&&clearance>=.48)break;
      }
      f.avoidAngle=f.avoidAngleNext;
    }
    yaw+=f.avoidAngle;
    f.detour=Math.max(0,f.detour-dt);
    if(f.stalled>1.15&&!f.detour){
      // Commit to a clear lane instead of repeatedly braking at the same ledge.
      let best=-Infinity;
      for(let j=0;j<10;j++)for(const slope of [0,-.42,.42]){
        const a=f.yaw+j*tau/10;
        delta.set(Math.cos(a)*Math.cos(slope),Math.sin(slope),-Math.sin(a)*Math.cos(slope));
        let room=Infinity;
        for(const reach of [.45,1.25]){
          probe.copy(p).addScaledVector(delta,reach);
          room=Math.min(room,probe.y-floor(probe.x,probe.z,r,probe.y)-r,10.65-probe.y-r,nearestWater(probe,r,hulls,peers,nearby,f));
        }
        const score=Math.min(.9,room)-.07*Math.abs(angleDiff(a,f.yaw));
        if(score>best){best=score;f.exit.copy(delta);}
      }
      f.detour=1.85;f.stalled=0;
    }
    if(f.detour){
      yaw=Math.atan2(-f.exit.z,f.exit.x);pitch=Math.asin(f.exit.y);
      speed=Math.max(speed,.72*f.cruise);
    }
    let error=angleDiff(yaw,f.yaw);const rate=1.42/(.76+.32*f.scale);
    if(Math.abs(error)>3.0)error=Math.abs(error)*Math.sign(f.turn||f.passSide);
    f.turn=approach(f.turn,clamp(error*2.0,-rate,rate),dt*2.35);
    f.yaw+=f.turn*dt;f.pitch=approach(f.pitch,pitch,.64*dt);
    speed*=1-.48*Math.min(1,Math.abs(error)/1.8);
    const cy=Math.cos(f.yaw),sy=Math.sin(f.yaw),cp=Math.cos(f.pitch);
    delta.set(cy*cp,Math.sin(f.pitch),-sy*cp);
    // Keep a stopping distance. Final contact can shorten this step but
    // cannot relocate a fish or reverse its heading.
    const braking=.24+.5*f.speed;
    probe.copy(p).addScaledVector(delta,braking);
    const nose=Math.min(probe.y-floor(probe.x,probe.z,r,probe.y)-r,nearestWater(probe,r,hulls,peers,nearby,f));
    if(nose<.12)speed*=clamp((nose+.26)/.38,.04,1);
    f.speed=approach(f.speed,speed,dt*(speed<f.speed?1.7:1.05));
    delta.multiplyScalar(f.speed).add(escape.clampLength(0,.85));
    normal.copy(delta).sub(f.velocity).clampLength(0,(2.0+escape.length()*1.8)*dt);
    probe.copy(p).addScaledVector(f.velocity,dt).addScaledVector(normal,dt);
    advance(f,peers,nearby,hulls,floor,dt);
    f.stalled=f.velocity.lengthSq()<.0025?f.stalled+dt:0;
    const horizontal=Math.hypot(f.velocity.x,f.velocity.z);
    const heading=horizontal>.12?Math.atan2(-f.velocity.z,f.velocity.x):f.yaw;
    const bankYaw=f.yaw+.60*angleDiff(heading,f.yaw);
    f.body.rotation.y+=clamp(angleDiff(bankYaw,f.body.rotation.y)*(1-Math.exp(-dt*5)),-dt*rate,dt*rate);
    f.body.rotation.z=T.MathUtils.damp(f.body.rotation.z,f.pitch,4,dt);
    f.body.rotation.x=T.MathUtils.damp(f.body.rotation.x,-.19*f.turn,3.2,dt);
    const effort=clamp(f.speed/f.cruise+.19*Math.abs(f.turn),.12,1.65);
    f.gait.value.x+=dt*(2.25+3.8*effort)/(Math.sqrt(f.scale)*.5+.5);
    f.gait.value.y=T.MathUtils.damp(f.gait.value.y,.22+.51*effort,3,dt);
  }
}
