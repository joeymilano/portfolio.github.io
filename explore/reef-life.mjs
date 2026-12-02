// The three dive sites are imagined habitats. Each entry pairs its field plate
// with an in-world silhouette, scale and swimming rhythm.
export const sites = [
  {key:'lagoon', en:'Anemone Garden', zh:'海葵花园', depth:6, residents:['clown','tang','yellow','copper']},
  {key:'wreck', en:'The Sunken Brig', zh:'沉船花礁', depth:18, residents:['idol','emperor','parrot','gramma']},
  {key:'grotto', en:'The Blue Grotto', zh:'蓝光海窟', depth:32, residents:['lion','box','cardinal','fire']}
];

export const species = {
  clown: ['Clownfish','眼斑双锯鱼','Amphiprion ocellaris', 'Three white bands curve around its orange flanks. Look for the narrow black edging.', '橙红色身体上绕着三道白带。仔细看，每道白带都有一道细黑边。',.82,1.12],
  tang: ['Palette surgeonfish','蓝刺尾鱼','Paracanthurus hepatus','Follow the black curve along its blue flank all the way to the bright yellow tail.', '顺着宝蓝色身体上的黑纹看过去，尽头是一把亮黄色的尾扇。',1.06,1.08],
  yellow: ['Yellow tang','黄高鳍刺尾鱼','Zebrasoma flavescens','Its tall dorsal and anal fins open into a single lemon-yellow sail.', '背鳍和臀鳍上下舒展开，侧面看去，整条鱼像一面柠檬黄的小帆。',.91,.93],
  copper: ['Copperband butterflyfish','镊口鱼','Chelmon rostratus','A dark eyespot near the dorsal fin balances the long, delicate snout.', '背鳍后方藏着一枚假眼。真正的眼睛在另一头，紧挨着细长的吻。',1.04,.86],
  idol: ['Moorish idol','角镰鱼','Zanclus cornutus','A slender white streamer trails above the black, white and gold bars.', '黑、白、金三色纹带上方，一缕细长的背鳍飘在身后。',1.12,.87],
  emperor: ['Emperor angelfish','皇帝神仙鱼','Pomacanthus imperator','Fine yellow and blue lines follow the curve of its body almost to the tail.', '蓝底上的金色细线从鳃后起笔，沿着身体的弧度一路画向尾鳍。',1.21,.80],
  parrot: ['Stoplight parrotfish','绿鹦鲷','Sparisoma viride','Look for the blunt beak at the front of its broad, brightly coloured head.', '它的头宽而圆，嘴巴向前凸起，像一枚短短的鸟喙。',1.26,.70],
  gramma: ['Royal gramma','皇家拟雀鲷','Gramma loreto','Violet gives way to gold halfway along this little reef fish.', '前半身是紫罗兰色，游动时露出的后半截却是一抹金黄。',.67,1.26],
  lion: ['Red lionfish','蓑鲉','Pterois volitans','Its striped pectoral fins spread like fans beneath a crown of long dorsal spines.', '条纹胸鳍向两侧展开，像一对折扇，背上则竖着一排长棘。',1.34,.51],
  box: ['Yellow boxfish','黄箱鲀','Ostracion cubicum','Black dots scatter across the boxy yellow body of this juvenile.', '这条幼鱼的身体方方正正，鲜黄的底色上散落着黑色圆点。',.76,.79],
  cardinal: ['Banggai cardinalfish','邦盖天竺鲷','Pterapogon kauderni','White pinpricks shimmer between bold black bars and along its forked tail.', '银白色小点落在黑色竖纹之间，一直延伸到分叉的尾鳍。',.80,.73],
  fire: ['Fire goby','火焰虾虎鱼','Nemateleotris magnifica','A pale face, flame-coloured tail and raised dorsal pennant make this slim fish easy to spot.', '乳白色的头、火焰色的尾，还有一根高高举起的小旗，是认出它的三个线索。',.84,1.22]
};
