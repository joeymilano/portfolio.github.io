import {finfoldScreen} from './finfold-screen.mjs?v=20261212-optics1';
// Public content and routes sourced from the existing Classic portfolio.
export const deliveryChaos={
 title:{en:'Delivery Chaos',zh:'猫手猫脚'},
 path:'/delivery-chaos',
 image:'/assets/delivery-chaos/card.webp',
 mark:'/assets/delivery-chaos/title-mark.webp',
 description:{en:'Push your luck in a Halloween living room.',zh:'趁主人转身，在万圣节客厅里闯点祸。'}
};
const narrativeCardRoguelike={
 title:{en:'Narrative Card Roguelike',zh:'叙事卡牌肉鸽'},
 path:'/pleasurecontract',
 image:'/images/pc-cg-rooftop.png',
 description:{
  en:'After midnight in Seoul, you owe a debt you can’t explain. Sign for the strongest cards and pay in health every turn.',
  zh:'午夜过后，你在首尔欠了一笔来路不明的债。签契约能拿到最狠的牌，利息是每回合扣血。'
 }
};
export const gameProjects=[deliveryChaos,narrativeCardRoguelike];
export const projects=[['TESSERAX','/tesserax/'],['Elf Robot','/elf-echo/'],['Finfold','/finfold'],['Signals Notebook','/signals'],['CollovGPT','/collov'],['Ctrip Hotel','/ctrip'],['UnifyUX','/unifyux'],['ID.AURA','/vw-id-aura/'],['CALL ME YAO 妖','/yao'],['Bill Vampire','/billvampire'],['WeNeed','/weneed'],['Crypto Copilot','/cryptocopilot'],[narrativeCardRoguelike.title,narrativeCardRoguelike.path],[deliveryChaos.title,deliveryChaos.path],['MissionGet AI Glasses','/missionget-glasses']];
export const tracks=[['3428817825','霓虹梦境 · Neon Dream','Original / 原创'],['3428818648','丝电回路 · Silk Circuit','Original / 原创'],['3413956825','招安不是上岸','2026'],['3413978040','사상 최고가의 여름','2026'],['1873346292','逍遥叹','Cover / 翻唱'],['1969608391','Right Here Waiting For You','Cover / 翻唱'],['2746338489',"Nothing’s Gonna Change My Love For You",'Cover / 翻唱']];
export const copy={en:{work:'Work',resume:'Resume',contact:'Contact',role:'PRODUCT DESIGN / AI / PLAY',loading:'Opening the studio',failure:'The 3D studio could not load. Every project is still here.',ready:'',close:'Back to the room',overview:'That object is unavailable. Explore the room or browse the work.',finfold:'Finfold',music:'Music',books:'The bookshelf',about:'About',writing:'Notes',allwork:'Selected work',open:'Open case study',load:'Load player',external:'Open on NetEase',player:'Use the embedded controls to play. If the player is unavailable, open the track on NetEase.',stopped:'Player closed while you were away. Load it again to listen.',live:'Enter the live video',loadvideo:'Load the music video',booksbody:'A space for a real reading list. The books in this internal preview are neutral props; personal titles and notes are still to come.',aboutbody:'I’m Joey Zhao, a product designer working across enterprise software, AI products, and interactive experiences. Away from product work, I make music and visual experiments.',finfoldbody:'A growth digital employee for small teams: from a brief to research, creation, publishing, and review. Explore the product and design decisions in the full case study.',writingbody:'Notes on AI products, complex systems, and design judgment.',preview:'INTERNAL PREVIEW',video:'Use the video controls to start playback. If the embed is unavailable, open YouTube.',youtube:'Open on YouTube'},zh:{work:'作品',resume:'简历',contact:'联系',role:'产品设计 / AI / 交互创作',loading:'工作室加载中',failure:'三维工作室未能加载。你仍可浏览所有作品。',ready:'',close:'回到工作室',overview:'这个物件暂不可用。可以继续探索或浏览作品。',finfold:'Finfold',music:'音乐',books:'书架',about:'关于我',writing:'笔记',allwork:'精选作品',open:'查看完整案例',load:'加载播放器',external:'在网易云打开',player:'点嵌入播放器上的按钮开始播放。播放器如果用不了，可以去网易云打开这首歌。',stopped:'你离开页面的时候，播放器已经关掉了。重新加载就能接着听。',live:'进入现场影像',loadvideo:'加载音乐视频',booksbody:'这里留给真实的书单。预览版里的书只是占位道具，书名和我的读后感都还没放进来。',aboutbody:'我是赵越，常驻上海的产品设计师，做企业软件、AI 产品和交互体验。不工作的时候，我做音乐，也做视觉上的小实验。',finfoldbody:'给小团队用的增长数字员工。从一个目标出发，做完调研、创作、发布和复盘。产品怎么做、设计怎么定，完整案例里都有。',writingbody:'关于 AI 产品、复杂系统和设计判断的笔记。',preview:'内部预览',video:'点视频上的按钮开始播放。视频加载不出来，可以去 YouTube 看。',youtube:'在 YouTube 打开'}};
// Dates and titles match the published articles' BlogPosting metadata.
export const writing=[
 {slug:'neon-dream-ai-music-notes',date:'2026-08-30',en:'How I Made Neon Dream with AI',zh:'我怎样用 AI 做出《霓虹梦境》'},
 {slug:'silk-circuit-ai-music-notes',date:'2026-08-30',en:'Connecting Eastern Sound to Silk Circuit',zh:'把东方声音接进《丝电回路》'},
 {slug:'seven-eleven-layout-psychology',date:'2026-08-16',en:'The 7-Eleven Layout: How a 30㎡ Store Gets You to Buy Three Extra Things',zh:'7-11 只有 30㎡，凭什么让你每次多买三样？'},
 {slug:'starbucks-cup-perceived-value',date:'2026-08-16',en:'Starbucks Cup Design: How a Paper Cup Convinces You the Price Is Fine',zh:'星巴克的杯子，是怎么说服你「40 块不贵」的？'},
 {slug:'apple-store-invisible-door',date:'2026-07-14',en:'Where Did the Apple Store’s Door Go? The Trade-off Behind an Invisible Door',zh:'苹果店的门去哪了？一扇「看不见的门」背后的设计取舍'}
];
export function writingPath(slug,language){if(!writing.some(article=>article.slug===slug))return language==='zh'?'/writing/':'/en/writing/';return `${language==='zh'?'':'/en'}/writing/${slug}`;}
export function contactPath(kind,language){const subjects={recruiting:{en:'Design role opportunity — Joey Zhao',zh:'设计岗位沟通 — 赵越'},project:{en:'Project collaboration — Joey Zhao',zh:'项目合作 — 赵越'}};return 'mailto:super666joey@gmail.com?subject='+encodeURIComponent(subjects[kind==='recruiting'?'recruiting':'project'][language==='zh'?'zh':'en']);}
export function resumePath(language){return language==='zh'?'/resume/赵越-高级AI产品设计师-简历.pdf':'/resume/Yue-Zhao-Senior-AI-Product-Designer-Resume.pdf';}
Object.assign(copy.en,{recruiting:'Discuss a design role',project:'Discuss a project',problem:'THE PROBLEM',roleLabel:'MY ROLE',decisions:'DESIGN DECISIONS',finfoldProblem:'Small teams rewrite the same product update for each platform, then compare, edit, and save the results across tabs. The work extends beyond generating text.',finfoldRole:'AI product designer leading the experience, information architecture, interface system, and design handoff in collaboration with the team.',finfoldDecisions:'Inputs and channel selection sit together, with a separate space for reviewing drafts. Brand context carries forward, and publishing remains a deliberate decision.',evidence:'Based on the published case study; this preview makes no outcome claims.',product:'Open the product workbench'});
Object.assign(copy.zh,{recruiting:'聊聊设计岗位',project:'聊聊项目合作',problem:'具体问题',roleLabel:'我的职责',decisions:'设计决策',finfoldProblem:'小团队要把同一条产品更新按不同平台改写好几遍，再在几个标签页之间来回比较、编辑、保存。让 AI 把字写出来，只是其中一步。',finfoldRole:'我主导体验设计，定了信息架构、交互和界面系统，再和团队一起把它做出来。',finfoldDecisions:'把素材和平台选择放到同一侧，给草稿留出整块阅读区。品牌资料每一步都带着，发布键留给人自己按。',evidence:'以上内容来自已发布的案例。还没验证过的成果，这份预览里一条都没写。',product:'打开产品工作台'});

Object.assign(copy.en,{booksPreview:"Bookshelf",around:"IN THE STUDIO"});
Object.assign(copy.zh,{booksPreview:"书架",around:"工作室"});

Object.assign(copy.en,{classicExit:"Classic"});
Object.assign(copy.zh,{classicExit:"经典版"});

Object.assign(copy.en,{modeExplore:"EXPLORE",modeClassic:"CLASSIC",browseClassic:"Browse Classic",skip:"Skip to navigation",title:"Joey Zhao | AI Product Designer — Interactive Studio",viewToggle:"Portfolio view",loadingNav:"Explore studio content",hotspotsLabel:"Objects in the studio"});
Object.assign(copy.zh,{modeExplore:"探索",modeClassic:"经典",browseClassic:"浏览经典版",skip:"跳到导航",title:"Joey Zhao 赵越 | AI 产品设计师 — 互动工作室",viewToggle:"作品集视图",loadingNav:"探索工作室内容",hotspotsLabel:"工作室里的物件"});
Object.assign(copy.en,{photography:'Photography',photoUnavailable:'This photograph could not load.',previous:'Previous photograph',next:'Next photograph',writingFull:'All writing',featured:'FEATURED WORK',otherWork:'MORE PROJECTS'});
Object.assign(copy.zh,{photography:'摄影',photoUnavailable:'照片暂时加载不出来。',previous:'上一张照片',next:'下一张照片',writingFull:'全部文章',featured:'精选作品',otherWork:'更多项目'});
export const featuredWork=[
 {title:'TESSERAX',wordmark:true,headline:{en:'Rocket Gripper',zh:'火箭灵巧手'},path:'/tesserax/',image:'/tesserax/media/card.webp',role:{en:'Industrial design · Embodied AI',zh:'工业设计 · 具身智能'},summary:{en:'A flying gripper for firefighting, water rescue, urgent medicine and high-value parcels. Grand Prize in Quantum Computing and second prize at the D-Robotics Hackathon.',zh:'消防灭火、水上救援、急送药品和高价值小件。获量子计算特等奖、地瓜机器人黑客松团队二等奖'}},
 {title:'Elf Robot',headline:{en:'Elf Robot',zh:'Elf机器人'},path:'/elf-echo/',image:'/elf-echo/assets/elf-card-clean.jpg',role:{en:'Industrial design · HRI · Motion',zh:'工业设计 · 人机交互 · 动效'},summary:{en:'A Little More Human. Six real-time optical expressions extend the original ELF campus companion into a new interaction concept.',zh:'A Little More Human. 在原来的 ELF 校园陪伴机器人上，做了六种会实时变化的光学表情。'}},
 {title:'Signals Notebook',headline:{en:'Signals AI for drug discovery',zh:'Signals AI辅助药物研发'},path:'/signals',image:'/images/signals-cover.jpg',role:{en:'Senior Product Designer',zh:'高级产品设计师'},summary:{en:'Two stories about the way back: an AI answer that traces to its source record, and a material that traces to every batch behind it. Tracing time went from about two hours to forty minutes.',zh:'两个关于“往回查”的故事。一个让 AI 的回答能查回原始记录，一个让材料能查回背后的每一批。追溯时间从两小时左右缩到四十分钟。'}},
 {title:'Finfold',path:'/finfold',image:finfoldScreen('en','night'),role:{en:'AI Product Designer',zh:'AI 产品设计师'},summary:{en:'I rewrote one product update seven times to post it everywhere. So I designed a workflow where AI drafts and people decide. Four project honors.',zh:'为了发一条产品更新，我把同一段话改了七遍。于是有了 Finfold，AI 按平台起草，发不发由人拍板。拿了四项荣誉。'}},
 {title:'ID.AURA',path:'/vw-id-aura/',image:'/vw-id-aura/assets/og-cover.jpg',role:{en:'Design & build',zh:'设计与实现'},summary:{en:'Designed and built a Volkswagen electric vehicle HMI concept with showroom, cluster, console, and autonomous modes.',zh:'设计并实现大众电动车 HMI 概念，串联展厅、仪表、控制台与自动驾驶四种模式。'}}
];

Object.assign(copy.en,{music:'Music by Joey',games:'Games by Joey'});
Object.assign(copy.zh,{music:'我的音乐创作',games:'我的游戏'});
Object.assign(copy.en,{discoveryTitle:'STUDIO DETAILS',discoveryHint:'Find the marked objects around the room. Each keeps a small story.',discoveryHidden:'An unseen detail',discovery_monitor:'A light behind the monitor',discovery_arcade:'A playable arcade cabinet',discovery_record:'The record waiting on its player',discovery_books:'A quiet corner of the bookshelf',discovery_portrait:'The maker at the desk',discovery_photography:'A frame on the photo wall',rewardIntro:'You found every detail. This after-hours studio picture is yours to keep in this browser.',guestbookTitle:'A note to this room',guestbookPrivate:'This note stays private on this device. It is not posted or visible to Joey or other visitors.',guestbookPlaceholder:'Leave a thought for yourself…',guestbookSave:'Save on this device',guestbookSaved:'Saved on this device.',guestbookFailed:'This browser could not save the note.',gameFailed:'The game could not load.',gameRetry:'Try loading again'});
Object.assign(copy.zh,{discoveryTitle:'工作室细节',discoveryHint:'寻找房间里的物件，每件都藏着一点故事。',discoveryHidden:'尚未发现的细节',discovery_monitor:'显示器背后的光',discovery_arcade:'可以游玩的街机',discovery_record:'唱机上的那张唱片',discovery_books:'书架安静的一角',discovery_portrait:'伏案创作的人',discovery_photography:'照片墙上的一帧',rewardIntro:'所有细节都找到了。这张深夜工作室画面会留在你的浏览器里。',guestbookTitle:'留给这间房的一句话',guestbookPrivate:'这条便签只保存在当前设备，不会发布，赵越和其他访客也看不到。',guestbookPlaceholder:'留一句话给自己……',guestbookSave:'保存在本机',guestbookSaved:'已保存在本机。',guestbookFailed:'浏览器未能保存便签。',gameFailed:'游戏暂时无法载入。',gameRetry:'重试载入'});
Object.assign(copy.en,{discoveryHint:'Explore the monitor, arcade, record, bookshelf, portrait and photo wall to reveal this room’s details.'});
Object.assign(copy.zh,{discoveryHint:'探索显示器、街机、唱片、书架、人物和照片墙，收集房间里的细节。'});
Object.assign(copy.en,{detailMonitor:'Inspect the monitor edge',detailRecord:'Turn the record sleeve',detailBooks:'Trace a book spine',detailLamp:'Tap the desk lamp',detailPhoto:'Look behind this frame',detailAgain:'Something shifted. Try again.',gameIntro:'Move the frame. Catch the city lights before they fade.',gameStart:'Start 45-second round',gameRestart:'Play again',gameKeys:'Arrow keys / WASD to move · Space or tap to capture',gameTime:'TIME',gameScore:'SCORE',gameBest:'BEST',gameEnd:'Exposure complete',gamePaused:'Paused while this tab is hidden',gameCaught:'Light captured',gameMissed:'Find a light inside the frame',gameCanvas:'Pixel Framing playfield'});
Object.assign(copy.zh,{detailMonitor:'看看显示器边缘',detailRecord:'翻转唱片封套',detailBooks:'沿着书脊摸一摸',detailLamp:'轻点台灯',detailPhoto:'看看画框背后',detailAgain:'有一点变化，再试一次。',gameIntro:'移动取景框，捕捉消逝前的城市灯光。',gameStart:'开始 45 秒挑战',gameRestart:'再玩一次',gameKeys:'方向键 / WASD 移动 · 空格键或点击捕捉',gameTime:'剩余',gameScore:'得分',gameBest:'最高',gameEnd:'曝光完成',gamePaused:'切到其他页面时已暂停',gameCaught:'捕捉成功',gameMissed:'把灯光放进取景框',gameCanvas:'像素取景游戏画面'});
Object.assign(copy.en,{gameCapture:'Capture'});
Object.assign(copy.zh,{gameCapture:'拍摄'});
Object.assign(copy.en,{gameTitle:'PIXEL FRAMING'});
Object.assign(copy.zh,{gameTitle:'像素取景'});

Object.assign(copy.en,{aquarium:'Aquarium',reefLoading:'Entering the reef…',reefRetry:'Reload the reef'});
Object.assign(copy.zh,{aquarium:'鱼缸',reefLoading:'正在潜入海底…',reefRetry:'重新载入海底世界'});
