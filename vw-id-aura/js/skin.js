// A single UI for all drive profiles. Profile colour belongs to the cabin,
// artwork to Media. Polarity follows the environment unless explicitly set.
export const finishes={
  dune:  {name:'Dune',  glow:'#e4d4bb'},
  orchid:{name:'Iris',  glow:'#b7bfdb'},
  jade:  {name:'Grove', glow:'#8aced0'},
  ember: {name:'Ember', glow:'#f4a07f'}
};
export const modeFinishes={drive:'dune',energy:'jade',pure:'orchid',gt:'ember'};
const graphite={bg:'#080e17',slab:'#101b28',chip:'#203042',ink:'#f6f9ff',muted:'#b1c3d6',accent:'#78c9ff',gold:'#ffd397'};
const silver={bg:'#e5eaef',slab:'#f6f9fc',chip:'#d5dfe9',ink:'#101b27',muted:'#425569',accent:'#005895',gold:'#914008'};
export function skin(s){
  const id=Object.hasOwn(finishes,s.finish)?s.finish:modeFinishes[s.mode]||'dune';
  const day=s.theme==='day'||(s.theme!=='night'&&s.environment===1&&s.scenario!=='NIGHT');
  return {id,day,name:finishes[id].name,glow:'#5bbcff',...(day?silver:graphite)};
}
