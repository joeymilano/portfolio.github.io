// The stream starts on the same glasses, chin and skyline as the last WebGL frame.
export function portraitShot(aspect) {
 const portrait=aspect<1;
 return portrait
 ? {eye:[.903,1.464,1.203],look:[1.14,1.285,.27]}
 : {eye:[1.001,1.412,.952],look:[1.137,1.325,.27]};
}

// Views are expressed in room metres. Both cameras stay on the aisle side of the desk.
export function tourShot(target,aspect){
 const tall=aspect<1
 if(target==='games')return tall
 ? {eye:[-1.91,1.29,.07],look:[-2.65,.78,-1.65]}
 : {eye:[-1.82,1.34,-.12],look:[-2.42,.76,-1.71]}
 if(target==='music')return tall
 ? {eye:[-1.43,2.14,2.79],look:[-1.96,.96,1.6]}
 : {eye:[-1.43,1.72,2.4],look:[-1.81,.96,1.58]}
}
