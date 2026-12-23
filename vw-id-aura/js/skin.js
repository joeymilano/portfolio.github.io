// A single UI for all drive profiles. Profile colour belongs to the cabin,
// artwork to Media. Polarity follows the environment unless explicitly set.
export const finishes={
  contour:{name:'Contour',glow:'#ffd49b'},
  dune:  {name:'Dune',  glow:'#e4d4bb'},
  orchid:{name:'Iris',  glow:'#b7bfdb'},
  jade:  {name:'Grove', glow:'#8aced0'},
  ember: {name:'Ember', glow:'#f4a07f'}
};
export const modeFinishes={drive:'dune',energy:'jade',pure:'orchid',gt:'ember'};
export const wallpapers=['orchid','dune','contour','jade','ember'];
export const automaticFinish=s=>s.bodyStyle==='touring'&&s.mode==='drive'?'contour':modeFinishes[s.mode]||'dune';
const profiles={
  drive: {glow:'#86d7ff',action:'#79cafa',day:'#00639a',tint:'#172534'},
  pure:  {glow:'#e9d9bc',action:'#e5cda8',day:'#805324',tint:'#262522'},
  energy:{glow:'#76edc4',action:'#6ae4bc',day:'#00694f',tint:'#112a29'},
  gt:    {glow:'#ff8059',action:'#ff9770',day:'#ae3716',tint:'#302023'}
};
export const profile=mode=>profiles[mode]||profiles.drive;
const amber={glow:'#ffca8e',action:'#ffcb94',day:'#86400d',tint:'#30231e'};
const graphite={bg:'#080e17',slab:'#101b28',chip:'#203042',ink:'#f6f9ff',muted:'#b1c3d6',accent:'#78c9ff',gold:'#ffd397'};
const silver={bg:'#e5eaef',slab:'#f6f9fc',chip:'#d5dfe9',ink:'#101b27',muted:'#425569',accent:'#005895',gold:'#914008'};
export function skin(s){
  const id=Object.hasOwn(finishes,s.finish)?s.finish:automaticFinish(s);
  const day=s.theme==='day'||(s.theme!=='night'&&s.environment===1&&s.scenario!=='NIGHT');
  const {glow,action,day:deep,tint}=s.bodyStyle==='touring'&&s.mode==='drive'?amber:profile(s.mode);
  return {id,day,name:finishes[id].name,glow,tint,...(day?silver:graphite),accent:day?deep:action};
}
