// Contact times, in seconds on the existing 29 second work cycle. Each
// hand has its own phrasing. The gaps leave the fingers down for reading.
const left=[
 [.46,'F'],[.84,'D'],[1.27,'R'],[1.67,'S'],[2.25,'E'],[2.66,'F'],
 [3.04,'A'],[3.48,'D'],[4.20,'F'],[4.65,'R'],[5.18,'D'],[5.54,'S'],[6.04,'F'],
 [13.86,'D'],[14.23,'F'],[14.67,'E'],[15.06,'S'],[15.71,'R'],[16.18,'A'],
 [16.62,'D'],[17.02,'F'],[17.95,'S'],[18.32,'D'],[18.80,'E'],[19.36,'F'],[19.82,'R'],[20.24,'D'],
 [26.38,'D'],[26.93,'F'],[27.32,'S'],[27.81,'R'],[28.24,'F']
];
const right=[
 [.28,'J'],[.65,'I'],[1.11,'K'],[1.51,'J'],[1.94,' '],[2.46,'L'],[2.86,'U'],
 [3.30,'K'],[3.67,' '],[4.37,'I'],[4.76,'K'],[5.37,'J'],[5.88,'L'],[6.29,' '],
 [14.02,'J'],[14.43,'U'],[14.83,'K'],[15.28,' '],[15.92,'I'],[16.37,'J'],
 [16.85,'L'],[17.21,' '],[17.75,'K'],[18.14,'U'],[18.60,'J'],[19.15,'I'],
 [19.64,'L'],[20.03,'J'],[20.56,';'],[26.61,'J'],[27.11,'L'],[27.62,'K'],[28.04,'U'],[28.54,' ']
];
export const homeKeys=[' FDSA',' JKL;'];
const fingers={' ':0,F:1,R:1,J:1,U:1,D:2,E:2,K:2,I:2,S:3,L:3,A:4,';':4};
const ramp=(x,a,b)=>{
 const t=Math.max(0,Math.min(1,(x-a)/(b-a)));
 return t*t*(3-2*t);
};
function stroke(track,t){
 for(const [at,key] of track){
  const d=t-at;
  if(d<-.141)break;
  if(d>.192)continue;
  const finger=fingers[key];
  const release=finger===0 ? .082 : .061+(at%1)*.014;
  // Prepare, make contact, bottom out, then release the switch before
  // unfolding the finger. Keep the pad over the key throughout travel.
  const reach=ramp(d,-.141,-.022)*(1-ramp(d,.105,.192));
  const touch=ramp(d,-.066,0)*(1-ramp(d,release+.027,.166));
  const travel=ramp(d,0,.032)*(1-ramp(d,release,release+.027));
  const lift=ramp(d,-.141,-.078)*(1-ramp(d,-.078,-.008));
  const rebound=ramp(d,release+.027,.146)*(1-ramp(d,.146,.192));
  return {key,finger,reach,touch,travel,lift:lift*(2.4+1.9*(at%1))+rebound*2.1};
 }
 return 0;
}
export function keystrokes(t){
 return {left:stroke(left,t),right:stroke(right,t)};
}
