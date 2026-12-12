import {colours,drawCells,readPrint,storePrint} from './pixel-print.mjs?v=20261212-computer1';

// A little clownfish from the aquarium as a starting point.
const fish=[
 '0000000000000000','0000000000006600','0000000000000600','0000011111000000',
 '0000133333100000','0001111111110011','0013351335131131','0133513335131531',
 '0131513335131531','0133512235131131','0013351335110011','0001111111000000',
 '0000012210000000','0000001100000000','0066000000000000','0000000000000000'
].join('');

const css=`
.pixel-app{width:100%;height:100%;background:#1e2225;color:#f7f3e9;container:paint / size;font:14px/1.45 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
.pixel-inner{height:100%;display:flex;align-items:center;justify-content:center;gap:7cqw;padding:4cqh 4cqw;
 background:radial-gradient(circle at 20% 30%,#41444533,transparent 55%),radial-gradient(#faf6eb13 1px,transparent 1px) 0 0/14px 14px}
.pixel-inner canvas{touch-action:none;cursor:crosshair;display:block;width:min(47cqw,78cqh,560px);aspect-ratio:1;box-shadow:0 15px 50px #100e1045;border:5px solid #fffaf0;border-radius:5px}
.palette-panel{width:min(33cqw,270px);display:flex;flex-direction:column;gap:min(3.4cqh,24px)}
.palette-panel h2{margin:0;font:500 clamp(18px,3cqw,31px)/1.2 Georgia,"Songti SC",serif}
.palette-panel p{margin:6px 0 0;font-size:13px;color:#b9bbbc}
.inks,.draw-tools{display:grid;gap:8px;grid-template-columns:repeat(6,minmax(0,1fr))}
.pixel-app button{display:grid;place-items:center;border:1px solid #ffffff24;cursor:pointer;background:#34393c;color:inherit;font:inherit;border-radius:7px;min-height:37px}
.inks button{aspect-ratio:1;width:100%;min-height:0}
.inks button[aria-pressed=true]{outline:2px solid #f3ebd8;outline-offset:2px;box-shadow:inset 0 0 0 2px #14171b5c}
.draw-tools{grid-template-columns:repeat(3,1fr)}
.pixel-app :focus-visible{outline:2px solid #f9c78d;outline-offset:3px}
.pixel-app button:disabled{cursor:default;opacity:.38}
.pixel-app button:hover:not(:disabled){filter:brightness(1.15)}
.pixel-app .print{background:#f3d09a;color:#25201b;min-height:44px;font-weight:600}
.pixel-app .take{color:#d1cbc2;min-height:24px;border:0;background:transparent;font-size:13px}
.pixel-app [hidden]{display:none!important}
@container paint (aspect-ratio < 1){
 .pixel-inner{flex-direction:column;gap:min(3cqh,22px);padding-bottom:max(2cqh,env(safe-area-inset-bottom))}
 .pixel-inner canvas{width:min(82cqw,51cqh)}
 .palette-panel{width:min(82cqw,410px);gap:1.7cqh}
 .palette-panel h2{display:none}
 .palette-panel p{margin:0;text-align:center}
 .inks button{height:min(5cqh,50px);aspect-ratio:auto}
}
@container paint (height < 420px){
 .palette-panel{gap:2.8cqh;width:min(40cqw,230px)}
 .palette-panel h2{display:none}
 .palette-panel p{font-size:12px;margin:0}
 .pixel-app .print,.draw-tools button{min-height:32px;font-size:12px}
 .inks,.draw-tools{gap:6px}
 .inks button{height:min(10cqh,31px);aspect-ratio:auto}
}
`;

export function mountPaint(host,{lang,close}){
 const zh=lang==='zh';
 const node=document.createElement('div');node.className='pixel-app';
 const label=zh?'像素画板':'Pixel art';
 node.innerHTML=`<style>${css}</style><div class="pixel-inner">
  <canvas width="640" height="640" aria-label="${label}" tabindex="0"></canvas>
  <div class="palette-panel">
   <div><h2>${zh?'画一张小卡片':'Make a tiny print'}</h2><p>${zh?'选颜色，画完摆到房间的书架上。':'Pick a colour and put your art on the shelf.'}</p></div>
   <div class="inks"></div>
   <div class="draw-tools"><button class="undo">${zh?'撤销':'Undo'}</button><button class="clear">${zh?'清空':'Clear'}</button><button class="fish">${zh?'小丑鱼':'Fish'}</button></div>
   <button class="print">${zh?'摆到书架上':'Put on shelf'}</button>
   <button class="take">${zh?'从书架取下':'Take off shelf'}</button>
  </div></div>`;
 host.append(node);
 const get=s=>node.querySelector(s);
 const canvas=get('canvas'),ctx=canvas.getContext('2d'),history=[];
 const saved=readPrint();
 let art=saved||fish,ink=3,drag=null,focus=-1;
 const names=zh?['纸白','墨黑','朱红','橙色','金黄','雪白','薄荷绿','松绿','天空蓝','靛蓝','粉色','棕色']:
  ['Paper','Ink','Red','Orange','Gold','White','Mint','Teal','Sky','Indigo','Pink','Brown'];
 function choose(i){
  ink=i;
  Array.from(get('.inks').children).forEach((el,n)=>el.setAttribute('aria-pressed',String(n===i)));
 }
 for(const [i,c] of colours.entries()){
  const b=document.createElement('button');
  b.title=names[i];b.setAttribute('aria-label',b.title);
  b.style.background=c;b.onclick=()=>choose(i);
  get('.inks').append(b);
 }
 function redraw(){
  drawCells(ctx,art,0,0,40);
  ctx.fillStyle='rgba(64,60,46,.135)';
  for(let i=1;i<16;i++){ctx.fillRect(i*40,0,1,640);ctx.fillRect(0,i*40,640,1);}
  if(focus>=0){ctx.lineWidth=4;ctx.strokeStyle='#f47b41';ctx.strokeRect(focus%16*40+2,(focus>>4)*40+2,36,36);}
  get('.undo').disabled=!history.length;
  get('.print').disabled=art==='0'.repeat(256);
 }
 function saveStep(){
  if(art!==history.at(-1))history.push(art);
  if(history.length>80)history.shift();
 }
 function put(x,y){
  const k=x+16*y;art=art.slice(0,k)+ink.toString(16)+art.slice(k+1);
 }
 function stroke(e){
  const rect=canvas.getBoundingClientRect();
  const cell=t=>Math.min(15,Math.max(0,Math.floor(16*t)));
  const x=cell((e.clientX-rect.left)/rect.width),y=cell((e.clientY-rect.top)/rect.height);
  const dx=x-(drag?.x??x),dy=y-(drag?.y??y),n=Math.max(Math.abs(dx),Math.abs(dy),1);
  for(let i=0;i<n;i++)put(x-Math.round(i*dx/n),y-Math.round(i*dy/n));
  drag={id:e.pointerId,x,y};redraw();
 }
 canvas.onpointerdown=e=>{
  if(drag||e.button!==0)return;
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
  focus=-1;saveStep();stroke(e);
 };
 canvas.onpointermove=e=>{if(drag?.id===e.pointerId)stroke(e)};
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onfocus=()=>{focus=119;redraw()};
 canvas.onblur=()=>{focus=-1;redraw()};
 canvas.onkeydown=e=>{
  const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-16,ArrowDown:16};
  if(e.key in steps)focus=Math.max(0,Math.min(255,focus+steps[e.key]));
  else if(e.key===' '||e.key==='Enter'){saveStep();put(focus%16,focus>>4);}
  else return;
  e.preventDefault();redraw();
 };
 get('.undo').onclick=()=>{art=history.pop()||art;redraw()};
 get('.clear').onclick=()=>{saveStep();art='0'.repeat(256);redraw()};
 get('.fish').onclick=()=>{saveStep();art=fish;redraw()};
 function display(value){
  storePrint(value);close();
  window.dispatchEvent(new CustomEvent('studio:print',{detail:value}));
 }
 get('.print').onclick=()=>display(art);
 get('.take').hidden=!saved;get('.take').onclick=()=>display(null);
 choose(ink);redraw();
 return ()=>node.remove();
}
