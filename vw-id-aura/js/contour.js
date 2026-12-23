// The parked wallpaper is drawn once at panel resolution. The same lines
// continue across the two physical glass panels in the welcome state.
const fields=new Map();
export function contourArt(wide=false){
  if(fields.has(wide))return fields.get(wide);
  const canvas=document.createElement('canvas');
  const w=canvas.width=wide?3072:1800,h=canvas.height=wide?276:960;
  const c=canvas.getContext('2d');
  const night=c.createLinearGradient(0,0,0,h);
  night.addColorStop(0,wide?'#000000':'#140f12');
  night.addColorStop(.53,wide?'#0d0807':'#39251c');
  night.addColorStop(1,wide?'#020202':'#090a0e');
  c.fillStyle=night;c.fillRect(0,0,w,h);
  function glow(x,y,r,b){
    const pool=c.createRadialGradient(x*w,y*h,0,x*w,y*h,r*w);
    pool.addColorStop(0,b);pool.addColorStop(1,'rgba(190,93,32,0)');
    c.fillStyle=pool;c.fillRect(0,0,w,h);
  }
  glow(.53,.69,.31,wide?'#ef8a4725':'#edab6154');
  glow(.78,.27,.22,wide?'#fb985618':'#bc60294f');
  glow(.13,.41,.23,wide?'#ffb55714':'#ffb5573f');
  c.globalCompositeOperation='lighter';
  // Lines are tightly spaced near the crest and open out on the flanks.
  // Several crests intersect behind the clock, leaving the left text clear.
  function ribbon(count,z,phase,amplitude,alpha){
    const light=c.createLinearGradient(0,0,w,0);
    for(const [t,colour] of [[0,'#b87751'],[.24,'#643621'],[.41,'#f59146'],[.54,'#ffdfae'],[.61,'#a45737'],[.83,'#f5b671'],[1,'#9c542f']])light.addColorStop(t,colour);
    for(let i=0;i<count;i++){
      const f=i/(count-1),t=f*f;
      c.globalAlpha=alpha*(.18+.8*(1-f))*(i%6===0?1:.62);
      c.lineWidth=(i%6===0?1.7:.94)*(wide?.75:1);
      c.strokeStyle=light;c.beginPath();
      for(let u=0;u<=420;u++){
        const x=u/420;
        const crest=.36*Math.sin(x*6.32+phase)+.24*Math.cos(x*12.2+phase*1.21+.77*f)+.046*Math.sin(29*x-.2*f);
        const y=z+amplitude*crest+t*(.1+.21*Math.sin(6.5*x+phase))+.052*f;
        c.lineTo(x*w,y*h);
      }
      c.stroke();
    }
  }
  ribbon(wide?24:68,wide?.784:.44,-1.57,.395,.7);
  ribbon(wide?13:46,wide?.896:.586,1.032,.36,.48);
  ribbon(wide?8:22,wide?.873:.731,2.03,.27,.36);
  c.globalCompositeOperation='source-over';c.globalAlpha=1;
  fields.set(wide,canvas);
  return canvas;
}
