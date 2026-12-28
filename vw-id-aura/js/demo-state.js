import {packKWh,resetMeter,sampleDrive} from './drivetrain.js';
import {buildRouteIndex,indexManeuvers,roadFrame} from './route.js?v=gt4k';

// Scenario selection is the only operation that starts a new trip.
export const SCENARIOS = {
  PARKED: {speed:0, soc:82, charging:false, night:false},
  CHARGING: {speed:0, soc:38, charging:true, night:false},
  COMMUTE: {progress:.02, speed:56, soc:82, charging:false, night:false},
  'HIGHWAY-PILOT': {progress:.25, speed:108, soc:66, charging:false, night:false},
  ARRIVING: {progress:.91, speed:24, soc:76, charging:false, night:false},
  NIGHT: {progress:.5, speed:44, soc:72, charging:false, night:true}
};
const DT=1/60, PACK=packKWh, CHARGE_CURVE=[[55,148],[70,112],[100,72]];
const ARRIVAL_SPEED=SCENARIOS.ARRIVING.speed/3.6;
const BRAKE_AT=4, STOP_AT=7.2, WALK_AT=7.3, CLEAR_AT=15;
const FRONT=2.48, STOP_GAP=5.5, ARRIVAL_LEAD=80;
const STOP_TRAVEL=ARRIVAL_SPEED*(BRAKE_AT+(STOP_AT-BRAKE_AT)/2);
const WALK_LENGTH=11.1;
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const ease=x=>x*x*(3-2*x);

export function createDemoState() {
  const state={
    mode:'drive',view:'showroom',time:0,environment:0,
    chargeTarget:80,chargePower:0,chargeMinutes:0,chargedKwh:0,
    driverTemp:21.5,passengerTemp:21.5,sync:true,fan:2,
    driverHeat:0,passengerHeat:0,vent:'face',ambience:'#8db4c7',
    lights:true,paint:'#165566',bodyStyle:'fastback',reducedMotion:false,
    roadName:'Wolfsburg',turnTitle:'Continue',turnDirection:'straight',
    turnKind:'continue',remainingKm:4.2,nextTurnMeters:0,etaMin:9
  };
  let route=null,steps=[],duration=544.3,accumulator=0,ticks=0;
  let total=4255.9824,lastTurn=3948.2761;
  const arrivalStart=()=>Math.max(0,lastTurn-ARRIVAL_LEAD);
  function configureRoute(feature,maneuvers){
    route=buildRouteIndex(feature.geometry.coordinates);
    steps=indexManeuvers(route,maneuvers);
    duration=feature.properties.duration||duration;
    total=route.total;
    lastTurn=steps.filter(s=>s.modifier?.includes('left')).at(-1)?.at??total*.93;
    // The asset may arrive after launch. Never rewind a running scenario.
    const travel=state.distance-state.startDistance;
    locateStart();
    state.distance=state.startDistance+travel;
    navigation();
  }
  function locateStart(){
    const selected=SCENARIOS[state.scenario];
    state.startDistance=state.scenario==='ARRIVING'||selected.speed===0
      ?arrivalStart():selected.progress*total;
    state.distance=state.startDistance;
    state.crossingAt=arrivalStart()+STOP_TRAVEL+FRONT+STOP_GAP;
    state.turnAt=lastTurn;
  }
  function navigation(){
    const s=state;
    s.distance=clamp(s.distance,0,total);
    s.progress=s.distance/total;
    s.remainingKm=(total-s.distance)/1000;
    s.routeComplete=s.distance>=total;
    s.etaMin=s.routeComplete?0:Math.max(1,Math.ceil(duration*(1-s.progress)/60));
    s.crossingDistance=s.crossingAt-s.distance-FRONT;
    s.leadGap=s.leadDistance===null||s.leadDistance>total||s.leadDistance-s.distance>135||
      (s.leadDistance>lastTurn+6&&s.distance<lastTurn-6)
      ?null:Math.round(Math.max(0,s.leadDistance-s.distance-FRONT-2.32));
    if(!route)return;
    const next=steps.find(step=>step.at>s.distance+.01)??steps.at(-1);
    if(!next)return;
    s.nextTurnMeters=Math.round(Math.max(0,next.at-s.distance));
    s.roadName=next.maneuver==='arrive'?'Autostadt':next.name||'Wolfsburg';
    s.turnKind=next.maneuver;
    s.turnDirection=next.modifier?.includes('left')?'left':next.modifier?.includes('right')?'right':'straight';
    s.turnTitle=s.routeComplete?'You have arrived':next.maneuver==='arrive'?'Destination ahead':
      next.maneuver.includes('roundabout')?'At the roundabout':
      s.turnDirection==='straight'?'Continue straight':'Turn '+s.turnDirection;
    s.heading=roadFrame(route,s.distance).yaw;
  }
  function charge(dt){
    const s=state;
    let minutes=0,power=0;
    if(s.charging){
      for(const [boundary,kw] of CHARGE_CURVE){
        const limit=Math.min(boundary,s.chargeTarget);
        if(limit<=s.soc)continue;
        const added=Math.min(kw*dt/3600,(limit-s.soc)*PACK/100);
        s.soc=Math.min(limit,s.soc+added*100/PACK);
        s.chargedKwh+=added;
        dt=Math.max(0,dt-added*3600/kw);
        if(!dt)break;
      }
      let from=s.soc;
      for(const [boundary,kw] of CHARGE_CURVE){
        const to=Math.min(boundary,s.chargeTarget);
        if(to<=from)continue;
        if(!power)power=kw;
        minutes+=(to-from)*PACK/100/kw*60;
        from=to;
      }
      s.assist=power?'Charging':'Charge limit reached';
    }
    s.chargePower=power;
    s.chargeMinutes=Math.ceil(minutes);
    s.range=Math.round(s.soc*5);
  }
  function setScenario(name){
    if(!Object.hasOwn(SCENARIOS,name))return false;
    const config=SCENARIOS[name];
    Object.assign(state,config,{
      scenario:name,scenarioTime:0,chargedKwh:0,trip:12.4,power:Math.round(config.speed*.28),
      pedestrian:false,pedestrianX:4.4,pedestrianTravel:0,crossingTime:0,
      assist:config.speed?'Following route':'Parked',
      assistPhase:config.speed?'cruise':config.charging?'charging':'parked',
      leadDistance:null
    });
    resetMeter(state);
    if(config.night)state.environment=2;
    accumulator=0;ticks=0;
    locateStart();
    if(config.speed)state.leadDistance=state.distance+62;
    navigation();charge(0);
    return true;
  }
  function setView(name){state.view=name;}
  function temperature(zone,delta){
    const key=zone==='driver'?'driverTemp':'passengerTemp';
    state[key]=clamp(state[key]+delta,16,28);
    if(zone==='driver'&&state.sync)state.passengerTemp=state.driverTemp;
    if(zone==='passenger'&&state.passengerTemp!==state.driverTemp)state.sync=false;
  }
  function step(){
    const s=state,c=SCENARIOS[s.scenario];
    s.time+=DT;
    s.scenarioTime=++ticks*DT;
    if(c.speed===0){charge(DT);return;}
    if(s.routeComplete)return;
    const old=s.speed/3.6;
    const remaining=total-s.distance;
    const untilTurn=(steps.find(t=>t.at>s.distance)?.at??total)-s.distance;
    const nominal=c.speed/3.6;
    let target=Math.min(nominal,Math.sqrt(6*remaining),Math.sqrt(45+5*untilTurn));
    // One fixed crossing in the world, independent of which display is open.
    const untilArrival=arrivalStart()-s.distance;
    if(untilArrival>0)target=Math.min(target,Math.sqrt(ARRIVAL_SPEED**2+5*untilArrival));
    const inSequence=untilArrival<=.001&&s.distance<lastTurn&&s.startDistance<=arrivalStart();
    let v=old+clamp(target-old,-3.2*DT,1.75*DT);
    if(inSequence||s.crossingTime>0)s.crossingTime=Math.round((s.crossingTime+DT)*60)/60;
    if(inSequence){
      const t=s.crossingTime;
      s.pedestrian=t>=BRAKE_AT&&t<CLEAR_AT;
      const walk=clamp((t-WALK_AT)/(CLEAR_AT-WALK_AT),0,1);
      s.pedestrianTravel=WALK_LENGTH*walk;
      s.pedestrianX=4.4-s.pedestrianTravel;
      if(t<CLEAR_AT){
        v=ARRIVAL_SPEED*(1-ease(clamp((t-BRAKE_AT)/(STOP_AT-BRAKE_AT),0,1)));
      }
      s.assistPhase=s.pedestrian?(t<STOP_AT?'braking':'yielding'):
        t>=CLEAR_AT&&t<CLEAR_AT+4?'resuming':'cruise';
      s.assist=s.pedestrian?(t<STOP_AT?'Slowing for pedestrian':'Yielding to pedestrian'):
        s.assistPhase==='resuming'?'Resuming route':'Following route';
    }
    const distance=Math.min(remaining,(old+v)*.5*DT);
    s.distance+=distance;
    s.speed=v*3.6;
    s.trip+=distance/1000;
    sampleDrive(s,old,v,distance,DT);
    s.leadDistance+=DT*(nominal+1.25+Math.sin(s.scenarioTime*.25)*.8);
    navigation();
    if(s.routeComplete){
      s.speed=0;s.power=0;s.electric.instant=0;s.leadGap=null;s.assist='Arrived';s.assistPhase='arrived';
    }
  }
  function tick(dt){
    if(!Number.isFinite(dt)||dt<0)return;
    accumulator+=Math.min(.1,dt);
    while(accumulator>=DT-1e-10){step();accumulator-=DT;}
    if(state.charging)charge(0);
  }
  setScenario('PARKED');
  return {state,setScenario,setView,temperature,tick,configureRoute,get route(){return route;}};
}
export {CHARGE_CURVE,PACK};
