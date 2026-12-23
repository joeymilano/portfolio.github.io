// Estimates for the concept demonstrator, not vehicle telemetry. Positive
// battery power supplies the car. Negative power is recovered at the pack.
export const packKWh=77;
export const recoveryLimit=100;
export const tractionLimit=200;
const mass=2150,rolling=.0093,dragArea=.55,airDensity=1.21;
const inverterEfficiency=.92,recoveryEfficiency=.74;
const sampleSeconds=.5;
export const historySeconds=60;

export function resetMeter(s){
  s.electric={
    used:0,recovered:0,km:0,seconds:0,peak:0,peakRecovery:0,
    samples:[],sampleAge:0,integral:0,instant:0
  };
}

// Integrate the same wheel speeds as the moving road. Separating the pack
// and accessory loads makes a stopped car and a braking car read differently.
export function sampleDrive(s,v0,v1,metres,dt){
  const v=(v1+v0)/2;
  const resistance=mass*9.81*rolling+airDensity*dragArea*v*v/2;
  const wheel=(mass*(v1-v0)/dt+resistance)*v/1000;
  const accessories=.44+.052*s.fan+.065*(s.driverHeat+s.passengerHeat)+
    (s.conditioning&&s.fan ? .46 : 0)+(s.lights ? .1 : 0);
  const battery=(wheel<0?wheel*recoveryEfficiency:wheel/inverterEfficiency)+accessories;
  const m=s.electric;
  const kw=Math.max(-Math.min(recoveryLimit,(100-s.soc)*packKWh*36/dt),Math.min(tractionLimit,battery));
  const kwh=kw*dt/3600;
  m.instant=kw;
  m.km+=metres/1000;m.seconds+=dt;
  m.peak=Math.max(m.peak,kw);m.peakRecovery=Math.max(m.peakRecovery,-kw);
  if(kwh<0)m.recovered-=kwh;else m.used+=kwh;
  m.integral+=kw*dt;m.sampleAge+=dt;
  if(m.sampleAge+1e-8>=sampleSeconds){
    m.samples.push(m.integral/m.sampleAge);
    if(m.samples.length>historySeconds/sampleSeconds)m.samples.shift();
    m.integral=m.sampleAge=0;
  }
  s.power=Math.round(kw)||0;
  s.soc=Math.max(0,Math.min(100,s.soc-kwh/packKWh*100));
  s.range=Math.round(s.soc*5);
}

export function consumption(m){
  return m.km<.10?null:(m.used-m.recovered)*100/m.km;
}
export function wattHours(kWh){
  return kWh>=1?kWh.toFixed(2)+' kWh':Math.round(kWh*1000)+' Wh';
}
export function timeLabel(seconds){
  const m=Math.floor(seconds/60),s=Math.floor(seconds%60);
  return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
