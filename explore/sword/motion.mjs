// All coordinates refer to the painted masters. A motion changes drawing, never
// deforms a silhouette. Right to left is a reflection of the whole sword plane.
import {clamp,dashDuration,turnDuration,bladeTime,riseTime,touchTime,flourishTime,wheelTime,followTime} from './duel.mjs?v=20261230-print1';

export const masterPlates=['peak-strike','peak-flight','peak-footwork'];
const soloPlates=['pivot','draw','retreat','recoil','sprint','spring','soaring','dive','rush','poise','wheel','watch','peak-watch'];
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
 // sprint
 [16,16,359,357,198,248,179,177,24,351],
 [382,18,640,357,557,609,175,167,27,351],
 [743,15,1006,357,916,970,172,169,25,351],
 [1106,18,1380,357,1282,1343,161,175,27,350],
 [6,380,303,719,198,254,517,175,388,712],
 [365,380,720,683,559,615,522,153,389,673],
 [735,380,1078,719,918,976,532,175,389,710],
 [1098,380,1381,715,1291,1346,532,169,390,704],
 [19,742,285,1082,198,256,904,168,750,1075],
 [368,739,648,1083,557,616,893,177,747,1075],
 [725,739,1026,1077,922,990,892,175,747,1068],
 [1093,740,1448,1051,1285,1356,894,157,750,1042],
 // spring
 [16,15,353,351,199,268,162,173,22,343],
 [382,14,650,348,555,632,156,170,21,340],
 [731,32,1057,344,916,1034,143,160,42,337],
 [1106,5,1414,356,1288,1392,125,179,13,347],
 [46,365,329,722,213,309,498,181,372,717],
 [381,378,685,715,545,664,525,171,384,705],
 [725,409,1060,709,880,1036,576,156,418,701],
 [1087,442,1435,706,1260,1414,626,138,450,697],
 [15,756,311,1084,174,285,913,163,764,1076],
 [387,747,668,1082,562,565,894,169,756,1075],
 [748,735,1062,1086,928,995,884,178,743,1078],
 [1105,724,1407,1086,1291,1356,881,187,731,1079],
 // soaring
 [14,33,313,354,209,278,181,165,41,350],
 [372,10,660,354,559,642,159,175,19,348],
 [745,8,1033,350,936,1002,145,173,16,340],
 [1106,0,1407,345,1297,1380,132,172,4,335],
 [13,355,324,723,219,296,484,184,357,718],
 [375,355,699,694,574,661,480,170,363,685],
 [736,361,1106,660,938,1022,487,147,370,651],
 [1104,362,1404,672,1300,1384,492,154,370,661],
 [15,725,330,1073,219,296,866,174,732,1063],
 [376,708,686,1072,556,645,882,179,714,1063],
 [734,719,1028,1085,920,1001,889,181,726,1076],
 [1102,720,1384,1085,1287,1361,911,185,727,1077],
 // dive
 [40,12,345,362,232,267,183,179,19,358],
 [394,10,703,334,572,637,125,157,17,323],
 [756,8,1062,358,948,1015,60,177,15,351],
 [1118,0,1414,362,1308,1358,20,186,8,359],
 [18,363,351,722,201,332,392,185,369,717],
 [366,364,730,715,531,717,500,176,373,706],
 [720,371,1093,691,884,1073,600,161,379,683],
 [1104,377,1436,730,1252,1416,652,181,383,724],
 [8,748,355,1073,181,337,1011,164,755,1065],
 [365,735,711,1073,529,694,1046,172,744,1064],
 [736,749,1038,1077,890,1010,985,164,755,1068],
 [1090,732,1433,1077,1270,1256,920,178,738,1067],
 // rush
 [10,8,359,361,198,247,180,177,16,355],
 [379,20,655,358,556,635,139,169,27,351],
 [746,24,1036,357,919,1004,124,168,32,349],
 [1094,37,1426,356,1270,1407,143,162,45,349],
 [5,389,352,716,187,336,491,166,396,705],
 [353,391,724,715,540,713,484,166,399,705],
 [725,394,1086,715,888,1075,514,167,402,707],
 [1089,398,1447,715,1247,1428,596,160,406,705],
 [5,757,346,1083,180,326,995,166,765,1074],
 [376,754,660,1083,553,613,931,170,761,1074],
 [733,749,1018,1082,920,972,905,172,757,1073],
 [1095,744,1448,1086,1295,1348,908,178,752,1080],
 // poise
 [14,19,382,360,209,364,124,176,27,355],
 [392,8,686,360,563,592,130,181,15,356],
 [766,3,1038,361,927,939,103,186,9,356],
 [1124,0,1392,361,1294,1352,41,188,6,357],
 [48,362,320,721,212,223,490,189,365,717],
 [401,362,716,721,576,700,435,188,366,717],
 [765,364,1046,721,928,1012,554,186,369,717],
 [1134,362,1388,721,1300,1348,519,188,367,717],
 [44,724,304,1086,209,268,891,189,730,1081],
 [407,724,665,1086,571,630,890,189,730,1081],
 [763,724,1028,1086,933,995,892,189,731,1081],
 [1126,724,1389,1086,1296,1357,893,189,731,1081],
 // wheel
 [11,0,328,359,208,281,164,177,7,354],
 [365,0,716,346,552,536,96,174,7,335],
 [730,0,1077,349,925,878,51,174,7,334],
 [1108,0,1441,357,1238,1149,51,177,7,349],
 [0,358,360,715,218,217,523,176,364,706],
 [368,353,714,718,550,553,469,178,362,710],
 [726,357,1084,717,905,870,500,177,369,709],
 [1123,357,1445,714,1222,1192,526,176,370,706],
 [10,718,350,1086,202,321,838,175,728,1079],
 [366,716,717,1086,552,699,845,176,728,1078],
 [735,715,1075,1086,898,1036,852,174,725,1076],
 [1089,715,1448,1086,1244,1106,832,175,724,1081],
 // watch
 [19,2,303,365,184,247,149,188,11,357],
 [374,11,670,365,542,619,114,183,20,355],
 [734,19,1061,364,905,994,100,178,29,356],
 [1092,43,1443,366,1262,1355,138,166,53,356],
 [13,380,304,724,178,269,459,176,389,716],
 [352,407,671,721,524,502,554,159,419,716],
 [692,430,1074,723,883,1044,619,146,446,716],
 [1084,414,1437,724,1243,1410,580,156,427,716],
 [13,735,316,1081,172,249,887,174,746,1072],
 [343,736,691,1081,529,575,892,175,746,1072],
 [714,731,1056,1080,889,862,885,177,743,1072],
 [1083,726,1436,1080,1257,1148,828,179,737,1071],
 // peak-watch
 [6,0,290,371,177,249,154,189,8,363],
 [349,7,674,371,540,619,112,185,20,364],
 [701,20,1056,369,900,996,104,179,32,362],
 [1069,42,1442,369,1263,1360,139,166,57,361],
 [5,373,310,722,170,282,449,176,381,712],
 [336,386,667,720,517,513,556,164,401,712],
 [681,416,1079,719,871,1051,617,148,429,708],
 [1080,391,1438,721,1255,1377,539,159,406,712],
 [4,728,316,1086,167,249,899,178,739,1075],
 [330,735,693,1086,522,587,901,174,751,1075],
 [702,737,1070,1086,890,870,894,176,749,1075],
 [1072,732,1448,1086,1252,1411,841,178,745,1076],
];

// The summit master leads with a raised guard rather than resting at the hip.
const silver=[
 [7,353],[16,352],[32,352],[50,351],[384,712],[385,710],[388,712],[417,710],[788,1070],[779,1068],[752,1070],[740,1074],
 [8,369],[5,277],[15,291],[2,368],[421,698],[414,697],[441,697],[417,699],[727,1072],[744,1070],[786,1072],[833,1069],
 [20,351],[19,351],[20,353],[23,353],[388,713],[388,714],[388,714],[389,714],[758,1067],[756,1070],[757,1067],[761,1073],
];
export function masterPose(n){
 if(n>=192)return n+12;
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
 const [top,sole]=master&&n<60?silver[n-24]:hero||n>=60?[topA,soleA]:[topB,soleB];
 const scale=size/(sole-top),h=bottom-y;
 const reverse=n>=66&&n<=71||n>=92&&n<=95||n===182||n===183||n===187||n===190||n===191||n===202||n===203||n===214;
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
// A running point opens from the elbow. A point after landing starts
// close to the water. Both arrive on the same contact beat as a standing cut.
const runningPoint=[
 [0,156,.255],[.053,157,.11],[.144,158,-.12],[.205,159,-.068],
 [.246,160,-.045],[.279,161,-.044],[.393,162,.035],[.48,163,.193],
 [.555,164,.19],[.65,165,.24],[.76,157,.286],[.846,130,.384],[.934,131,.581],[1,176,.741]
];
const lowPoint=[
 [0,125,.27],[.053,126,.219],[.123,128,.16],[.182,158,-.115],...runningPoint.slice(4)
];
const dive=[
 [0,144,-.182,2],[.027,145,-.45,21],[.059,146,-.974,2],[.109,147,-1.49],[.165,148,-.967],
 [.242,149,-.051,9],[.28,149,.298,6],[.332,150,.387,8],[.365,151,.273],
 [.426,152,.167],[.518,153,.034],[.581,152,.143],[.659,154,.174],[.718,128,.351],
 [.806,155,.395],[.894,131,.594],[1,176,.74]
];
const salute=[
 [0,175,.591],[.105,172,-.368],[.201,170,-1.094],[.328,171,-1.687],
 [.462,170,-1.233],[.53,169,-.737],[.587,168,-.157],[.647,173,.123],
 [.735,174,.667],[.843,175,.79],[.93,176,.729],[1,177,.735]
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
const running=[108,130,109,110,115,111,113,114,130,109,116,117,118,119];
const breathing=[176,177,178,179,178,177];
const standing=[20,21,22,23,22,21];
const idleAngle=(hero,pole)=>hero?.737:pole?-.19:-.38;
function track(keys,k){
 let i=0;
 while(i+1<keys.length&&keys[i+1][0]<=k)i++;
 const [begin,n,angle,lift=0]=keys[i],next=keys[i+1];
 const alpha=next?clamp((k-begin)/(next[0]-begin),0,1):0;
 return {n,angle:angle+(next?next[2]-angle:0)*alpha,lift};
}
// Start with the old facing. Cross the vertical as the leading wrist
// passes in front of the face, then commit the new side of the sword.
function wheel(t,dir,air,cut=false,plant=false){
 if(!air){
  const n=plant&&t<.175?129:t<.31?184:t<.46?186:t<.683?185:187;
  const angle=t<.56?.242-t*3.24:-1.57+(t-.56)*4.15;
  return {n,angle,dir:t<.56?-dir:dir};
 }
 const n=t<.222?180:t<.46?181:t<.74?182:183;
 const angle=t<.46?-.236-t*2.9:-1.57+(t-.46)*(cut?.858:2.85);
 return {n,angle,dir:t<.46?-dir:dir,lift:n===180?4:n===183?1:8};
}
function slash(blade,hero,pole){
 const k=clamp(bladeTime(blade),0,1);
 let keys=arts[blade.type]||slashes[blade.side];
 if(pole)keys=spear;
 else if(hero){
  if(blade.deflected)keys=blade.side===1?deflectHigh:deflectLow;
  else if(blade.plunge)keys=dive;
  else if(blade.stroke==='rise')keys=blade.entry==='link'?linkUp:rise;
  else if(blade.stroke==='pierce')keys=blade.entry==='land'?lowPoint:runningPoint;
  else if(blade.stroke==='fall')keys=blade.type==='reply'?guardCut:draw;
  else if(blade.entry==='pivot'&&['cut','reply'].includes(blade.type))keys=backhand;
  else if(blade.type==='cut'){
   if(blade.entry==='run')keys=runningPoint;
   else if(blade.entry==='land')keys=lowPoint;
   else if(!blade.side)keys=blade.entry==='guard'?guardCut:blade.entry==='link'?linkDown:draw;
   else if(blade.entry==='link')keys=blade.side===1?linkUp:linkPoint;
  }
 }
 const start=blade.turnStart||0;
 const frame=blade.reverse&&k<.181?wheel(start+(1-start)*k/.181,blade.dir,true,true):
  blade.turnBack&&k<.19?wheel(start+(1-start)*k/.19,blade.dir,false,true,blade.entry==='land'):track(keys,k);
 if(hero&&blade.runningOut&&!blade.deflected&&blade.type!=='end'&&k>.746){
  frame.n=k<.84?165:k<.937?166:167;frame.angle=.226+.04*(1-k);
 }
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
// Against a high crossing, lower the blade and follow the eyes across
// the centreline. Its on-screen length shortens as it faces the lens.
function watch(a,pole){
 if(a.swivel){
  const u=clamp(1-a.swivel/followTime,0,1);
  const n=200+Math.min(3,Math.floor(u*4));
  return {n,dir:u<.5?-a.dir:a.dir,angle:pole?.042:.158,
   projection:.117+.883*Math.abs(Math.cos(Math.PI*u))};
 }
 const winding=a.phase==='wind';
 const ready=winding?wind(a,pole):{n:25,angle:idleAngle(false,pole)};
 // Lead with the eyes, then sink through the extended hand. Unfold
 // into the real wind-up before release, even if the jumper stays high.
 const weight=clamp(Math.min((a.gaze-.055)/.304,(a.clearance-12)/68,
  winding?(a.time-.009)/.142:1),0,1);
 if(!weight)return ready;
 const low=winding&&a.move===1&&a.time<.29;
 let n=192+(a.gaze<.39?0:a.gaze<.59?1:a.gaze<.75?2:3);
 if(a.duck>.18)n=a.duck<.32?196:a.duck<.49?195:a.duck<.73?199:198;
 if(low&&weight>.72)n=a.duck<.4?199:198;
 if(weight<.72){
  if(ready.n===2||ready.n===29)n=weight<.18?ready.n:weight<.43?29:28;
  else if(ready.n===32)n=weight<.24?32:weight<.51?197:40;
  else if(weight<.43)n=ready.n;
 }
 return {n,guardHeight:clamp(a.clearance-29,66,pole?138:157),
  guardWeight:weight,angle:ready.angle,watchAngle:low?.09:-.28};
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
 if(a.runTime<.063)return {n:a.runTime<.026?131:a.runTime<.047?130:120,angle:.668-.4*a.runTime/.063};
 // Distance selects the support leg. Lift only the two split drawings,
 // keeping the head on a shallow arc while the long robe clears the heel.
 const u=phase%1;
 const i=u<.076?0:u<.183?1:u<.344?2:u<.538?3:u<.707?4:u<.841?5:6;
 const n=running[i+7*Math.floor(phase)];
 return {n,angle:.221+.084*Math.cos(2*Math.PI*(u+.168))+.024*Math.sin(phase*Math.PI),
  lift:i===6?(n===113?24:21)+3.3*Math.sin((u-.841)*Math.PI/.159):0};
}
function kneel(fall){
 if(fall<.075)return {n:44,angle:-1.13};
 if(fall<.17)return {n:10,angle:-.73};
 if(fall<.283)return {n:45,angle:.58};
 if(fall<.486)return {n:46,angle:.12};
 return {n:47,angle:.025};
}
function alight(a){
 const k=1-a.alight/touchTime;
 if(k<.126)return {n:124,angle:.344};
 if(k<.26)return {n:125,angle:.319};
 if(k<.386)return {n:126,angle:.214};
 if(k<.513)return {n:127,angle:.178};
 if(k<.624)return {n:126,angle:.203};
 if(k<.776)return {n:128,angle:.237};
 if(a.run)return {n:k<.889?121:166,angle:.247};
 return {n:k<.91?130:131,angle:.28+(k-.776)*2.01};
}
function glide(a){
 const up=a.vz;
 const t=1-a.launch/riseTime;
 if(a.launch>0){
  if(!a.air){
   if(t<.35)return {n:139,lift:18,angle:.166};
   if(t<.69)return {n:137,lift:5,angle:-.04};
   return {n:135,angle:-.201};
  }
  if(t<.27)return {n:121,angle:.24};
  if(t<.631)return {n:122,angle:.088,lift:-a.z};
  return {n:132,angle:-.106,lift:-Math.min(a.z,8)};
 }
 // Lead with the knee, then let the far leg uncurl into the wind. The
 // shorter foreshortened drawings share an eye line with the outstretched leg.
 const angle=-.126-.205*Math.sin(a.flight*5.2)+.296*clamp(-up/530,0,1);
 if(up>678)return {n:132,lift:4,angle};
 if(up>522)return {n:123,angle};
 if(up>417)return {n:133,lift:5,angle};
 if(up>295)return {n:134,angle};
 if(up>192)return {n:135,angle};
 if(up>101)return {n:137,lift:10,angle};
 if(up>36)return {n:136,angle};
 if(up> -30)return {n:138,lift:33,angle};
 if(up> -97)return {n:139,lift:27,angle};
 if(up> -205)return {n:140,lift:8,angle};
 if(up> -363)return {n:141,lift:10,angle};
 if(up> -517)return {n:142,lift:4,angle};
 return {n:143,angle:.344};
}
function landing(a){
 if(a.settle>.084)return {n:43,angle:.21};
 if(a.settle>.042)return {n:40,angle:.25};
 return {n:25,angle:.41};
}
function dodge(a){
 const t=clamp(1-a.dash/dashDuration,0,1);
 if(a.z>0){
  if(a.passing&&t>.55){
   const u=(t-.55)/.45;
   const n=u<.225?188:u<.501?189:u<.742?190:183;
   return {n,dir:n<190?a.dashDir:-a.dashDir,lift:10,
    angle:n<190?-.2-u*.79:n===190?-2.53-(u-.501)*1.66:-1.96+3.7*(u-.742)};
  }
  return {n:t<.18?137:t<.69?112:t<.877?138:140,
   lift:t<.18?6:t<.69?7:t<.877?28:4,angle:.16-.31*Math.sin(Math.PI*t)};
 }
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
 if(hero&&a.pivot&&!a.guard&&a.z>0){
  const k=1-a.pivot/turnDuration;
  return {n:k<.22?183:k<.445?146:k<.66?145:137,lift:k<.445?3:k<.66?19:6,angle:-1.095+1.225*k};
 }
 if(hero&&a.pivot&&!a.guard&&a.z<=0){
  const k=1-a.pivot/turnDuration;
  return {n:k<.17?93:k<.34?66:k<.54?71:k<.76?27:25,angle:-1.014+1.75*k};
 }
 if(a.phase==='slash')return slash({t:a.duration-a.time,duration:a.duration,side:a.move,target:a.target},false,pole);
 if(!hero&&!a.run&&!a.z&&a.crack<.79&&(a.swivel||a.gaze>.055&&a.clearance>12))return watch(a,pole);
 if(a.phase==='wind')return wind(a,pole);
 if(a.crack>.79)return {n:a.crack>1.052?44:a.crack>.921?10:45,angle:a.crack>.921?pole?-2.25:-1.42:.61};
 if(hero&&a.wheel&&!a.guard)return wheel(1-a.wheel/wheelTime,a.dir,a.z>0&&!a.heelTurn,false,a.heelTurn);
 if(hero&&a.z>0){
  const frame=glide(a);
  if(a.guard)frame.angle=-.954;
  return frame;
 }
 if(a.z>0)return airborne(a);
 if(hero&&a.alight>0&&!a.guard)return alight(a);
 if(hero&&a.after>0)return track(salute,1-a.after/flourishTime);
 if(hero&&a.coast>0){
  const k=1-a.coast/.162;
  return {n:k<.265?120:k<.49?121:k<.715?130:131,angle:.227+.509*k};
 }
 if(a.settle>0&&!a.guard)return landing(a);
 if(a.run)return move(a,hero,pole);
 if(a.guard||a.riposte>1.035){
  const k=clamp(a.guardAge/.121,0,1);
  return {n:k<.33?25:k<.69?26:27,angle:.19-k*1.31};
 }
 if(a.lower>0)return {n:a.lower>.067?26:25,angle:base-1.71*a.lower/.125};
 if(!hero&&a.phase==='recover'&&a.time>.29)return {n:a.time>.45?27:25,angle:base+.12};
 const idle=(hero?breathing:standing)[Math.floor(time*6.2+(hero?0:2))%standing.length];
 return {n:idle,angle:base+.026*Math.sin(time*2.65+a.dir)};
}
