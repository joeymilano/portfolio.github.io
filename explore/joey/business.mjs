// Only curated, local portfolio paths are linkable. Never navigate to model output.
export const gallery=[
 ['ai',/finfold|智能体|人工智能|大模型|客服|生成式|内容平台|\bai\b|ai产品|ai助|ai设计|agent|chatbot|copilot/i,'Finfold','/finfold','/explore/assets/finfold/agent-zh-dark.webp','一份更新，十四个平台。哪句话不能让 AI 改？','One launch, fourteen platforms. Which facts must stay put?'],
 ['work',/signals|后台|追溯|企业|工作流|批号|谱系|实验.{0,4}(材料|关系|图|表)|管理系统|saas|b2b|workflow|enterprise|dashboard/i,'Signals Notebook','/signals-lineage','/images/signals-cover.jpg','从一个编号，倒着查清一整条实验记录。','Trace an experiment back from a single ID.'],
 ['system',/unifyux|设计系统|组件|design system/i,'UnifyUX','/unifyux','/images/page15_img1.jpeg','三个产品，怎样让工程师也愿意用同一套组件？','How do three product teams adopt one system?'],
 ['glasses',/missionget|眼镜|可穿戴|穿戴|语音助手|glasses|wearable/i,'MissionGet','/missionget-glasses','/assets/missionget/images/og-cover.jpg','戴着眼镜说完一句，为什么还要掏两次手机？','A voice command should not require two taps on a phone.'],
 ['growth',/携程|酒店|转化|增长|旅行|旅游|ctrip|conversion|growth|hotel/i,'Ctrip Hotel','/ctrip','/images/page16_img1.jpeg','换成视频封面，会帮人选酒店，还是打断比价？','When does video get in the way of comparing hotel prices?'],
 ['robot',/工业设计|硬件|机械|机器人|具身|抓手|tesserax|robot|hardware|industrial/i,'TESSERAX','/tesserax/','/tesserax/media/card.webp','从飞行抓手原型到产品形态。','Turning a flying gripper prototype into a product.'],
 ['auto',/座舱|车载|汽车|车机|aura|cockpit|automotive/i,'ID.AURA','/vw-id-aura/','/vw-id-aura/assets/og-cover.jpg','驾驶中，哪些信息值得占用一眼？','Which information deserves a glance while driving?'],
 ['studio',/网页|官网|网站|互动|品牌|游戏|音乐|数字人|3d|web(site)?|brand|game|music|avatar/i,'Joey’s Studio','/explore/','/explore/assets/poster-arcade1-day-desktop.webp','从房间里的物件出发，做一个能对话的作品集。','An interactive portfolio built around a room and a conversation.'],
 ['essay',/麦当劳|硬椅|椅子|改过主意|改变过看法|mcdonald/i,'McDonald’s','/writing/mcdonalds-seating-business-tradeoffs','/images/writing/mcd-hong-kong-seating.jpg','四地门店的照片，推翻了我讲过的一个故事。','Four cities made me reconsider a story about seating.'],
 ['mirror',/电梯|无障碍|轮椅|elevator|wheelchair|accessibility/i,'Elevator Mirrors','/writing/elevator-mirrors-four-problems','/images/writing/elevator-mirror-concept.jpg','坐着倒出电梯，还能看清门口吗？','Can you see the door while reversing out of a lift?']
]
const order=['essay','mirror','glasses','auto','robot','system','growth','work','studio','ai']
const hiring=/招聘|招人|招一|招个|招募|岗位|职位|入职|入职邀请|全职|工作机会|加入.{0,6}团队|面试|简历|找.{0,6}设计师|\b(hire|hiring|recruit\w*|join our|job|resume|role|full.time|interview)\b/i
const project=/做个|想做|要做|想请|想找|委托|接活|接不接|接单|合作|外包|项目|预算|报价|费用|排期|多少钱|档期|工期|接工作|招标|交付|开发|设计一|设计个|设计师|改版|\b(freelance|project|commission|budget|quote|cost|pricing|proposal|design a|build a|redesign|available for|looking for)\b/i
const services=/能做什么|能做啥|能干什么|擅长|案例|作品集|做过什么|看作品|你会什么|联系|邮箱|what (can|do) you|case stud|portfolio|show your work|contact|email/i
const listen=/想听|听首|放一首|来首|先听|播.{0,3}歌|play (a |some |your )?(song|music|record|something)|listen to/i
const timing=/(上|下|这|本|今|明|个)[个一二两三四五六七八九十\d]*(季度|周|月|年|天)|[\d一二两三四五六七八九十]+个?(天|周|月|号|星期)|上线|交付|截止|deadline|launch|next (month|week)|[\d]+ (weeks?|months?|days?)/i
const money=/预算|万[块元]?|[\d零一二两三四五六七八九十]+[千百元块]|[¥￥$]|\d+\s*(k|rmb|usd|cny)\b|budget/i
const clean=s=>s.replace(/[\r\n\u0000-\u001f]/g,' ').trim().slice(0,160)
export function gameChoice(text,current='sword'){
 if(/仗剑|剑客|水墨|武侠|sword/i.test(text))return 'sword'
 if(/魔都人生|摩都人生|魔都人声|modu ?life|上海.*(1992|一九九二)/i.test(text))return 'modu'
 if(/猫手猫脚|delivery chaos/i.test(text))return 'cat'
 if(/叙事卡牌|肉鸽|roguelike/i.test(text))return 'cards'
 return current
}
export function inquiry(){
 // Ephemeral draft, populated only from visitor statements about the assignment.
 const lead={role:false,subject:'',when:'',budget:'',topic:'',context:'',position:'',assignment:''}
 function hear(raw,voice=false){
  const s=clean(raw).replace(/^(hey |hi )?ai\s*joey[，,。 ]*/i,'')
  if(!s||listen.test(s)&&!/(想做|要做|设计|开发|app|build|design)/i.test(s))return null
  const role=hiring.test(s),commission=project.test(s)
  const id=order.find(k=>gallery.find(row=>row[0]===k)[1].test(s))
  const example=services.test(s)
  const specific=role||commission||example||id&&id!=='studio'
  const estimate=money.test(s)||timing.test(s)
  if(!specific&&(!lead.topic||!estimate))return null
  if(/不(是|想|用)?招|转成项目|项目外包|not hiring/i.test(s))lead.role=false
  else if(role)lead.role=true
  const next=id||lead.topic||'ai'
  const display=!!id||example||!lead.topic
  lead.topic=next
  const statement=/(我们|我司|我有|我的|我打算|我(们)?想|计划|正在|有个|要做|想做|做一个|招一|找一|需要|希望|we |our |i |looking for|need |seeking )/i.test(s)
  if(!/@|https?:|\d{9,}|电话|微信|私密|保密|密码|password|secret|confidential/i.test(s)){
   if(statement&&(role||commission||id)&&!estimate&&!(voice&&/[0-9零一二三四五六七八九十百千万元块¥￥$]/.test(s.replace(/一[个名款位]/g,'')))){
    const note=s.replace(/[，,。]\s*(?:接这样的|怎么|能接|你觉得|可以吗|能做|can you|how would|would you).*$/i,'')
    if(role&&lead.role)lead.position=note
    else if(!lead.subject||id&&lead.assignment!==id||/改成|换成|instead/i.test(s)){
     if(lead.assignment&&lead.assignment!==id){lead.budget='';lead.when=''}
     lead.subject=note;lead.assignment=id||'';lead.context=''
    }else if(note!==lead.subject)lead.context=note
   }
   if(!voice&&estimate&&/(\d|[一二两三四五六七八九十百千万]|这周|下个|下周|明年|月[底末]|next|\$)/i.test(s)){
    if(money.test(s))lead.budget=s
    if(timing.test(s))lead.when=s
    if(statement&&role&&!lead.position)lead.position=s
   }
  }
  return {key:next,display}
 }
 function draft(zh){
  const role=lead.role
  const details=[...new Set([role&&lead.position,lead.subject,lead.context,lead.budget,lead.when].filter(Boolean))]
  const subject=zh?(role?'设计岗位邀请':'设计项目合作'):(role?'Design opportunity':'Design project')
  const opening=zh?(role?'想邀请你聊聊我们团队的设计岗位。':'想和你聊一个设计项目。'):(role?'I’d like to discuss a design role on our team.':'I’d like to discuss a design project.')
  const closing=zh?(role?'想了解你感兴趣的方向和合作方式。':'希望听听你对第一版范围、费用和排期的建议。'):(role?'What kind of work are you interested in?':'Could you suggest a first milestone, fee and timeline?')
  const body=[zh?'Joey，你好！':'Hi Joey,',details.length?details.join('\n'):opening,closing].join('\n\n')
  return {subject,body:body.slice(0,620)}
 }
 return {lead,hear,draft}
}
