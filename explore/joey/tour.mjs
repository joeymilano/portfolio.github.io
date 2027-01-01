// Only visitor requests can move the camera. Never execute assistant text or URLs.
export function intent(raw,view){
 const s=raw.toLowerCase().replace(/[ ，。？！、,.!?]/g,'')
 if(/别放|暂停|关掉音乐|停(下|一?下)?(音乐|歌)|停止播放|stop(the)?music|pause/.test(s)&&view==='music'&&!/街机|回去|arcade/.test(s))return 'pause'
 if(/回到(你|桌|人|工作室)|看看你|看着我|回到joey|回桌|回去聊|回到刚才的近景|backto(you|joey|desk)|^(joey|回来|回去)$/.test(s))return 'joey'
 if(/不要听|不想听|别放|别听|不听|don.?tplay/.test(s)&&!/街机|游戏|arcade/.test(s))return view==='music'?'pause':null
 if(/听.{0,12}(歌|曲|音乐|唱片|专辑)|放.{0,8}(歌|音乐|曲|黑胶|唱片)|唱(片)?机|黑胶|听听你写|丝电回路|音乐|唱首|song|recordplayer|music|silkcircuit|playsomething|vinyl/.test(s))return 'music'
 if(/街机|游戏|仗剑天涯|剑客|swordafar|猫手猫脚|叙事卡牌|摩都人生|魔都人生|魔都人声|抽牌|五张牌|arcade|game|modulife|上海.*(1992|一九九二|一九久二)/.test(s)||/(带我|去|回到|台|刚才).{0,8}(接机|街基|阶机|接基|阶级|街鸡)/.test(s))return 'games'
 return null
}
export class Turns{
 constructor(){this.epoch=0;this.items=new Map();this.stale=new Set()}
 interrupt(item){
  if(this.active)this.stale.add(this.active)
  this.active=null;this.epoch++
  if(item)this.items.set(item,this.epoch)
 }
 accepts(item){return !!item&&this.items.get(item)===this.epoch}
 response(id){if(this.stale.has(id))return false;this.active=id;return true}
 acceptsResponse(id){return !!this.active&&(!id||this.active===id)&&!this.stale.has(id)}
}
