// All coordinates refer to the painted masters. A motion changes drawing, never
// deforms a silhouette. Right to left is a reflection of the whole sword plane.
import {clamp,dashDuration,turnDuration} from './duel.mjs?v=20261230-flow1';

export const masterPlates=['peak-strike','peak-flight','peak-footwork'];
const soloPlates=['pivot','draw','retreat','recoil'];
export const poses=['ebony','ivory','stride','stride-white','strike','strike-white',
 'flight','flight-white','footwork','footwork-white',...masterPlates,...soloPlates];
// Crop, root X, knuckles XY, world height, top/sole of black and white coats.
// The two prints have slightly different transparent margins. Use the soles
// and a common height for each pair, preserving the original X:Y proportions.
const drawings=[
 // Stride and wind
 [11, 20, 351, 341, 192, 262, 162, 170, 34, 334, 32, 335],
 [375, 24, 640, 341, 550, 609, 165, 166, 38, 334, 36, 335],
 [733, 24, 1009, 347, 898, 972, 166, 172, 38, 341, 36, 341],
 [1086, 29, 1439, 322, 1256, 1332, 164, 158, 42, 316, 41, 316],
 [16, 388, 351, 704, 189, 246, 524, 169, 400, 697, 401, 698],
 [394, 391, 638, 703, 551, 603, 524, 166, 404, 696, 403, 697],
 [746, 390, 1012, 704, 904, 971, 518, 172, 402, 698, 402, 698],
 [1083, 390, 1448, 685, 1264, 1340, 515, 158, 403, 679, 402, 677],
 [31, 726, 291, 1079, 194, 262, 887, 190, 739, 1073, 738, 1073],
 [385, 727, 654, 1079, 556, 624, 886, 190, 740, 1073, 739, 1073],
 [737, 726, 1016, 1079, 918, 986, 886, 190, 740, 1073, 738, 1073],
 [1120, 726, 1379, 1079, 1280, 1349, 886, 190, 740, 1073, 738, 1073],
 // Cut, guard, coil and thrust
 [8, 0, 266, 362, 166, 226, 148, 189, 11, 355, 8, 356],
 [362, 9, 657, 359, 529, 604, 132, 181, 27, 350, 21, 353],
 [723, 26, 1046, 358, 884, 1006, 118, 174, 43, 348, 38, 352],
 [1098, 46, 1431, 357, 1266, 1364, 133, 162, 60, 349, 58, 351],
 [6, 378, 297, 719, 161, 270, 441, 176, 395, 712, 390, 713],
 [376, 378, 659, 717, 516, 630, 406, 178, 392, 709, 390, 711],
 [696, 386, 1085, 718, 885, 1062, 448, 172, 400, 710, 398, 712],
 [1077, 415, 1448, 716, 1245, 1423, 605, 151, 433, 703, 427, 710],
 [7, 784, 297, 1076, 158, 161, 925, 150, 798, 1069, 796, 1070],
 [338, 776, 679, 1074, 500, 651, 931, 154, 791, 1066, 788, 1068],
 [723, 747, 1059, 1076, 891, 1030, 826, 171, 761, 1069, 759, 1070],
 [1096, 733, 1425, 1080, 1260, 1399, 762, 181, 746, 1073, 745, 1074],
 // Lightness, dash, stagger and kneel
 [9, 0, 324, 373, 191, 299, 64, 188, 19, 364, 11, 367],
 [356, 0, 725, 280, 551, 700, 81, 145, 10, 270, 6, 274],
 [728, 5, 1078, 293, 903, 1050, 275, 150, 21, 286, 17, 287],
 [1088, 0, 1434, 372, 1267, 1356, 154, 190, 13, 365, 5, 366],
 [3, 411, 322, 703, 154, 295, 570, 146, 428, 695, 423, 697],
 [348, 407, 702, 703, 488, 681, 541, 147, 427, 695, 419, 697],
 [689, 435, 1096, 701, 871, 1080, 548, 132, 455, 691, 447, 695],
 [1096, 407, 1436, 703, 1267, 1410, 631, 145, 428, 695, 419, 697],
 [4, 718, 361, 1076, 181, 305, 778, 184, 735, 1068, 730, 1070],
 [369, 734, 697, 1074, 551, 642, 823, 176, 750, 1066, 746, 1068],
 [713, 776, 1069, 1076, 890, 1041, 1037, 151, 795, 1067, 788, 1070],
 [1067, 819, 1411, 1073, 1255, 1374, 1056, 125, 841, 1064, 831, 1067],
 // Measured advance and passing poses
 [26, 11, 333, 358, 207, 256, 121, 188, 26, 349, 23, 352],
 [389, 11, 642, 357, 562, 614, 123, 184, 28, 350, 23, 351],
 [755, 11, 992, 360, 906, 967, 119, 188, 26, 350, 23, 354],
 [1114, 14, 1372, 359, 1276, 1327, 121, 189, 29, 350, 26, 353],
 [20, 376, 334, 721, 207, 263, 482, 187, 392, 713, 388, 715],
 [393, 378, 654, 723, 568, 621, 486, 184, 393, 714, 390, 717],
 [751, 379, 1000, 722, 918, 977, 482, 188, 394, 714, 391, 716],
 [1102, 379, 1418, 720, 1282, 1342, 484, 189, 396, 712, 391, 714],
 [1, 751, 303, 1074, 204, 258, 898, 166, 767, 1066, 763, 1068],
 [371, 747, 663, 1077, 545, 617, 892, 170, 768, 1068, 759, 1071],
 [734, 747, 1025, 1074, 918, 972, 904, 167, 770, 1066, 759, 1068],
 [1102, 752, 1395, 1077, 1273, 1347, 895, 170, 770, 1068, 764, 1071],
 // Low pass, turn on a planted heel and the reverse hand.
 [19, 38, 304, 333, 175, 279, 220, 146, 50, 321],
 [352, 46, 708, 335, 527, 695, 221, 139, 62, 320],
 [709, 81, 1078, 323, 898, 1055, 249, 116, 95, 310],
 [1094, 60, 1442, 333, 1264, 1417, 269, 132, 76, 321],
 [18, 381, 323, 707, 178, 243, 563, 158, 395, 695],
 [371, 381, 704, 708, 543, 632, 558, 158, 396, 695],
 [735, 386, 1070, 707, 898, 792, 535, 158, 399, 693],
 [1105, 367, 1441, 709, 1261, 1211, 393, 167, 381, 695],
 [22, 737, 349, 1075, 184, 113, 763, 166, 753, 1061],
 [350, 758, 721, 1073, 551, 370, 863, 156, 774, 1058],
 [729, 761, 1085, 1071, 920, 754, 962, 153, 779, 1055],
 [1097, 758, 1437, 1071, 1261, 1222, 948, 159, 774, 1058],
 // Draw, extend, drive the point down and settle.
 [43, 0, 286, 365, 189, 200, 172, 192, 11, 354],
 [372, 8, 658, 364, 536, 539, 161, 184, 24, 354],
 [733, 18, 1058, 365, 912, 935, 125, 177, 32, 354],
 [1108, 17, 1418, 364, 1263, 1373, 96, 176, 33, 354],
 [8, 367, 309, 721, 168, 265, 400, 178, 382, 712],
 [366, 366, 689, 722, 527, 672, 399, 178, 382, 711],
 [691, 381, 1086, 724, 879, 1073, 476, 167, 399, 711],
 [1086, 381, 1447, 720, 1254, 1426, 577, 163, 400, 709],
 [6, 757, 352, 1085, 168, 320, 1008, 156, 777, 1072],
 [364, 759, 676, 1082, 527, 626, 961, 161, 773, 1071],
 [726, 735, 1051, 1083, 907, 888, 887, 177, 748, 1071],
 [1101, 721, 1359, 1085, 1286, 1310, 884, 191, 731, 1073],
 // Retreat with eyes on the opponent. The last row bridges the change of guard.
 [29, 70, 313, 363, 167, 288, 176, 146, 88, 349],
 [367, 53, 699, 362, 549, 623, 128, 152, 69, 348],
 [705, 21, 1020, 366, 879, 965, 108, 164, 40, 353],
 [1060, 0, 1396, 324, 1243, 1345, 66, 144, 21, 295],
 [14, 400, 328, 729, 180, 285, 478, 158, 419, 717],
 [360, 406, 731, 720, 544, 602, 498, 152, 425, 706],
 [734, 423, 1034, 720, 896, 1006, 619, 139, 446, 705],
 [1072, 422, 1422, 720, 1264, 1389, 530, 145, 444, 705],
 [18, 735, 357, 1085, 162, 97, 897, 164, 754, 1071],
 [362, 744, 697, 1085, 522, 408, 898, 161, 771, 1071],
 [716, 748, 1051, 1085, 869, 777, 847, 163, 769, 1072],
 [1065, 735, 1433, 1085, 1244, 1106, 825, 165, 753, 1072],
 // High recoil, body hit, and a rising impact. For the travelling duelists.
 [10, 3, 344, 365, 181, 316, 114, 166, 18, 355],
 [371, 11, 693, 367, 541, 629, 68, 165, 25, 355],
 [700, 3, 1057, 366, 898, 969, 46, 166, 24, 355],
 [1063, 0, 1424, 366, 1264, 1278, 25, 171, 14, 355],
 [3, 365, 341, 720, 180, 298, 543, 164, 375, 708],
 [362, 368, 682, 718, 539, 653, 556, 158, 386, 706],
 [720, 385, 1038, 718, 895, 1009, 602, 148, 406, 706],
 [1067, 376, 1405, 724, 1240, 1377, 568, 158, 394, 710],
 [10, 721, 345, 1085, 182, 318, 796, 171, 735, 1074],
 [351, 721, 710, 1079, 545, 660, 779, 164, 737, 1063],
 [707, 736, 1040, 1084, 891, 1009, 862, 157, 753, 1070],
 [1061, 777, 1429, 1085, 1252, 1399, 1029, 139, 794, 1072],
];

// The summit master leads with a raised guard rather than resting at the hip.
const silver=[
 [7,353],[16,352],[32,352],[50,351],[384,712],[385,710],[388,712],[417,710],[788,1070],[779,1068],[752,1070],[740,1074],
 [8,369],[5,277],[15,291],[2,368],[421,698],[414,697],[441,697],[417,699],[727,1072],[744,1070],[786,1072],[833,1069],
 [20,351],[19,351],[20,353],[23,353],[388,713],[388,714],[388,714],[389,714],[758,1067],[756,1070],[757,1067],[761,1073],
];
export function masterPose(n){
 if(n>=96)return [26,45,44,44,40,43,46,40,44,44,45,46][n-96];
 if(n>=24)return n;
 return ({2:29,3:34,9:42,10:45})[n]??24;
}
export function plate(n,hero,master=false){
 if(n>=60)return soloPlates[Math.floor(n/12)-5];
 if(master)return masterPlates[Math.floor(n/12)-2];
 return poses[2*Math.floor(n/12)+(hero?0:1)];
}
export function registerMotion(n,hero,master=false){
 const [x,y,right,bottom,root,fx,fy,size,topA,soleA,topB,soleB]=drawings[n-12];
 const [top,sole]=master?silver[n-24]:hero||n>=60?[topA,soleA]:[topB,soleB];
 const scale=size/(sole-top),h=bottom-y;
 const reverse=n>=66&&n<=71||n>=92&&n<=95;
 const v=master&&n===26?110:fy;
 return {x,y,width:right-x,h,height:h*scale,scale,pad:(bottom-sole)*scale,reverse,
  left:(reverse?root-right:x-root)*scale,grip:[(reverse?root-fx:fx-root)*scale,(v-bottom)*scale]};
}


// Each key sets a drawing and the continuous angle of the physical blade.
// Contact falls at 28% of a cut. The return takes longer than the cutting edge.
const down=[
 [0,24,.70],[.06,25,.08],[.115,28,-.9],[.175,29,-1.37],[.222,30,-.77],
 [.268,3,.02],[.36,3,.39],[.46,31,.38],[.57,33,.34],[.7,40,.23],[.81,25,.25],[.93,24,.52],[1,24,.73]
];
const rise=[
 [0,24,.47],[.074,25,.37],[.135,32,.38],[.217,33,.22],[.265,3,-.025],
 [.365,34,-.4],[.466,35,-.85],[.57,29,-1.25],[.68,28,-.93],[.78,26,-.42],
 [.87,25,.02],[.95,24,.54],[1,24,.73]
];
const pierce=[
 [0,24,.62],[.072,25,.21],[.13,32,-.1],[.205,27,-.065],[.25,41,-.062],
 [.31,42,-.075],[.46,42,-.07],[.56,41,-.02],[.66,40,.12],[.78,27,.22],
 [.89,25,.37],[.951,24,.58],[1,24,.73]
];
const draw=[
 [0,72,.736],[.045,73,.385],[.09,74,-.247],[.128,75,-.892],
 [.175,76,-1.42],[.218,77,-.94],[.265,78,-.075],[.31,78,.211],
 [.387,79,.46],[.514,80,.31],[.614,81,.244],[.697,40,.174],
 [.779,27,.063],[.88,25,.35],[.955,24,.582],[1,24,.73]
];
// A meeting of edges folds the wrist back. Recover on the same side of
// the guard instead of completing a full cut through the other blade.
const deflectLow=[
 [0,27,-.85],[.465,26,-1.045],[.538,25,-.58],[.602,27,-.17],
 [.651,40,.12],[.728,40,.19],[.82,27,.12],[.91,25,.36],[1,24,.73]
];
const deflectHigh=[
 [0,27,-.85],[.463,26,-.86],[.538,28,-1.06],[.625,29,-1.24],
 [.709,28,-1.05],[.803,26,-.55],[.909,25,.21],[1,24,.73]
];
const guardCut=[
 [0,27,-1.09],[.056,26,-1.16],[.117,28,-1.3],...draw.slice(4)
];
const linkDown=[
 [0,40,.16],[.055,27,-.14],[.119,28,-.87],...draw.slice(4)
];
const counter=[
 [0,26,-.86],[.069,28,-1.32],[.121,76,-1.83],[.178,77,-1.51],[.219,30,-.87],
 [.259,34,-.196],[.277,3,.20],[.362,3,.36],[.423,41,.4],[.512,31,.324],
 [.607,33,.203],[.735,40,.117],[.827,27,-.19],[.916,25,.158],[1,24,.73]
];
const backhand=[
 [0,93,-1.014],[.039,94,-1.19],[.076,95,-1.495],[.127,67,-1.83],
 [.165,68,-1.665],[.206,29,-1.24],[.241,30,-.572],[.277,69,.205],[.376,69,.317],
 [.459,70,.35],[.56,70,.25],[.625,33,.18],[.74,71,.035],
 [.832,27,-.22],[.922,25,.13],[1,24,.73]
];
// A rising blade starts at the bottom of the previous sweep. The thrust
// folds the high guard at the elbow without returning to an idle stance.
const linkUp=[
 [0,81,.26],[.075,40,.31],[.144,33,.175],[.219,41,.068],[.264,3,.018],
 [.366,34,-.381],[.474,35,-.901],[.574,29,-1.27],[.69,28,-1.14],
 [.795,26,-.519],[.91,25,.147],[1,24,.73]
];
const linkPoint=[
 [0,29,-1.18],[.062,28,-.853],[.138,26,-.483],[.201,27,-.167],
 [.252,3,-.066],[.28,41,-.068],[.382,42,-.08],[.47,42,-.046],
 [.565,41,-.045],[.678,40,.19],[.793,27,.1],[.911,25,.316],[1,24,.73]
];
const dive=[
 [0,37,-.76,41],[.067,8,-.33,5],[.14,38,.73,42],[.205,38,.78,31],
 [.278,31,.38],[.37,43,.226],[.49,43,.18],[.60,33,.21],
 [.735,40,.34],[.807,27,.11],[.916,25,.35],[1,24,.73]
];
const summit=[
 [0,27,-1.05],[.054,28,-1.34],[.10,2,-2.28],[.152,29,-1.48],[.20,30,-.77],
 [.238,34,-.15],[.275,3,-.046],[.335,41,-.077],[.41,42,-.096],[.495,9,-.13],
 [.592,42,-.09],[.665,41,-.045],[.748,33,.084],[.795,40,.14],
 [.87,27,.21],[.91,25,.28],[.958,24,.51],[1,24,.73]
];
const spear=[
 [0,27,.04],[.105,26,.045],[.19,34,-.092],[.262,3,-.045],[.42,41,-.01],
 [.57,40,-.025],[.71,27,-.09],[.865,25,-.18],[1,24,-.19]
];
const slashes=[down,rise,pierce];
const arts={reply:counter,sky:dive,end:summit};
const running=[12,13,56,57,14,15,16,17,58,59,18,19];
const standing=[20,21,22,23,22,21];
const idleAngle=(hero,pole)=>hero?.737:pole?-.19:-.38;
function track(keys,k){
 let i=0;
 while(i+1<keys.length&&keys[i+1][0]<=k)i++;
 const [begin,n,angle,lift=0]=keys[i],next=keys[i+1];
 const alpha=next?clamp((k-begin)/(next[0]-begin),0,1):0;
 return {n,angle:angle+(next?next[2]-angle:0)*alpha,lift};
}
function slash(blade,hero,pole){
 const k=clamp(blade.t/blade.duration,0,1);
 let keys=arts[blade.type]||slashes[blade.side];
 if(pole)keys=spear;
 else if(hero){
  if(blade.entry==='pivot'&&['cut','reply'].includes(blade.type))keys=backhand;
  else if(blade.type==='cut'){
   if(blade.deflected)keys=blade.side===1?deflectHigh:deflectLow;
   else if(!blade.side)keys=blade.entry==='guard'?guardCut:blade.entry==='link'?linkDown:draw;
   else if(blade.entry==='link')keys=blade.side===1?linkUp:linkPoint;
  }
 }
 const frame=track(keys,k);
 if(pole){
  frame.angle+=[-.058,.168,-.017][blade.side]*Math.min(1,(1-k)*3);
 }else if(!hero){
  // The opponent has already wound up and recovers with his point raised.
  if(k<.18){
   frame.n=blade.side===0?k<.08?2:29:blade.side===1?32:27;
   frame.angle=[-2.15,.46,-.14][blade.side];
  }
  frame.angle-=1.10*clamp((k-.76)/.24,0,1);
 }
 return {...frame,blade,k};
}
function wind(a,pole){
 const k=1-a.time/a.duration;
 if(pole){
  return {n:k<.19?25:k<.45?26:27,angle:-.19+(.19+[.06,.24,-.02][a.move])*Math.min(1,k*1.55)};
 }
 const key=a.move===0?[25,26,28,29,2]:a.move===1?[25,27,40,32,32]:[25,26,27,27,27];
 return {n:key[Math.min(4,Math.floor(k*7))],angle:-.38+[-1.77,.84,.24][a.move]*Math.min(1,k*1.88)};
}
function move(a,hero,pole){
 const baseline=idleAngle(hero,pole);
 const phase=a.step-2*Math.floor(a.step/2);
 if(a.run===.5){
  const lift=a.guard?-.97:baseline;
  return {n:48+Math.floor(phase*4),angle:lift+.043*Math.sin(phase*Math.PI*2)};
 }
 const u=phase%1;
 const i=u<.12?0:u<.28?1:u<.45?2:u<.64?3:u<.797?4:5;
 const flight=i===5;
 return {n:running[i+6*Math.floor(phase)],angle:.22+.06*Math.cos(2*Math.PI*phase),
  lift:flight?17+4*Math.sin((u-.8)*Math.PI*5):0};
}
function kneel(fall){
 if(fall<.075)return {n:44,angle:-1.13};
 if(fall<.17)return {n:10,angle:-.73};
 if(fall<.283)return {n:45,angle:.58};
 if(fall<.486)return {n:46,angle:.12};
 return {n:47,angle:.025};
}
function landing(a){
 if(a.settle>.084)return {n:43,angle:.21};
 if(a.settle>.042)return {n:40,angle:.25};
 return {n:25,angle:.41};
}
function dodge(a){
 const t=clamp(1-a.dash/dashDuration,0,1);
 if(a.retreat){
  const thresholds=[.082,.204,.336,.483,.605,.728,.862,1.01];
  const i=thresholds.findIndex(k=>k>t);
  return {n:84+i,dir:-a.dashDir,angle:[-.52,-.74,-.56,-.21,-.13,-.22,.105,-.48][i],
   lift:[0,2,12,35,14,1,0,0][i]};
 }
 if(a.passing&&t>.674){
  if(t<.782)return {n:64,angle:-.24-(t-.674)*6.95};
  if(t<.876)return {n:65,angle:-.99-(t-.782)*11.68};
  // Cross vertical while the moving hand passes behind the torso.
  if(t<.95)return {n:92,dir:-a.dashDir,angle:-1.93+(t-.876)*8.5};
  return {n:93,dir:-a.dashDir,angle:-1.3+(t-.95)*5.72};
 }
 if(!a.passing&&t>.65){
  return {n:t<.782?63:t<.91?40:25,angle:.037+(t-.65)*1.17};
 }
 return {n:t<.093?60:t<.245?61:t<.526?62:63,angle:.24-.475*t,lift:a.z?0:4.2*Math.sin(Math.PI*t/.674)};
}
function airborne(a){
 if(a.vz>400)return {n:36,angle:-.98};
 if(a.vz>175)return {n:8,angle:-.71};
 if(a.vz> -162)return {n:37,lift:42,angle:-.31+.0012*(175-a.vz)};
 if(a.vz> -316)return {n:8,angle:.097};
 return {n:39,angle:.34};
}
function recoil(a,time,pole){
 const {kind,born,duration}=a.reaction;
 const elapsed=time-born;
 if(elapsed>=duration||!a.hp&&elapsed>.203)return;
 const k=elapsed/duration;
 const row=kind==='lift'?[104,105,105,106,107,107]:kind==='body'?[100,101,102,102,103,100]:[96,97,98,99,98,97];
 const n=row[Math.min(5,Math.floor(k*6))];
 const angle=[-.46,-.67,-.92,-1.22,.15,.36,.44,.3,-.55,-.26,-.37,.052][n-96];
 return {n,angle:pole?angle*.37:angle};
}
// Root translation and weapon transforms are shared by the body, reflections,
// afterimages and hit sparks. Pose choice is independent of the display clock.
export function stance(a,hero,time,pole=false){
 const base=idleAngle(hero,pole);
 if(!hero&&a.reaction&&!a.bind){
  const impact=recoil(a,time,pole);
  if(impact)return impact;
 }
 if(!a.hp)return pole&&a.fall<.17?{n:44,angle:-2.32}:kneel(a.fall);
 if(a.bind&&time<a.bind.until){
  const far=Math.abs(a.bind.x-a.x)>100;
  const n=a.bind.attacking?far?34:hero?27:26:far?26:25;
  return {n,bind:a.bind,dir:a.bind.dir};
 }
 if(a.stun)return a.stun>.114?{n:44,angle:pole?-2.35:-1.17}:{n:45,angle:pole?.45:.76};
 if(a.dash)return dodge(a);
 if(a.swing)return slash(a.swing,hero,pole);
 if(hero&&a.pivot&&!a.guard&&a.z<=0){
  const k=1-a.pivot/turnDuration;
  return {n:k<.17?93:k<.34?66:k<.54?71:k<.76?27:25,angle:-1.014+1.75*k};
 }
 if(a.phase==='slash')return slash({t:a.duration-a.time,duration:a.duration,side:a.move,target:a.target},false,pole);
 if(a.phase==='wind')return wind(a,pole);
 if(a.crack>.79)return {n:a.crack>1.052?44:a.crack>.921?10:45,angle:a.crack>.921?pole?-2.25:-1.42:.61};
 if(a.z>0&&!a.guard)return airborne(a);
 if(a.settle>0&&!a.guard)return landing(a);
 if(a.run)return move(a,hero,pole);
 if(a.guard||a.riposte>1.035){
  const k=clamp(a.guardAge/.121,0,1);
  return {n:k<.33?25:k<.69?26:27,angle:.19-k*1.31};
 }
 if(a.lower>0)return {n:a.lower>.067?26:25,angle:base-1.71*a.lower/.125};
 if(!hero&&a.phase==='recover'&&a.time>.29)return {n:a.time>.45?27:25,angle:base+.12};
 const idle=standing[Math.floor(time*6.2+(hero?0:2))%standing.length];
 return {n:idle,angle:base+.026*Math.sin(time*2.65+a.dir)};
}
