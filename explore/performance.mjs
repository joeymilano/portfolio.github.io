export function shouldRender(now,last,idle,force=false){return force||now-last>=1000/(idle?30:60)-1;}

// Carry the unused fraction of a frame into the next refresh. Without this,
// a 90 Hz panel would render every second callback and be capped at 45 fps.
export function renderClock(now,last,idle,force){
 const interval=1000/(idle?30:60);
 return force||now-last>=interval*2?now:last+interval;
}

export function isIdle({now,lastInput,cameraDistance,lookDistance,transitioning,lightMix}){
 return now-lastInput>=2000&&cameraDistance<.005&&lookDistance<.005&&!transitioning&&(lightMix<=.001||lightMix>=.999);
}

export function qualityProfile(level,mobile){
 if(mobile)return [{ratio:1.5,shadowSize:1024,shadowUpdates:true},{ratio:1,shadowSize:1024,shadowUpdates:true},{ratio:1,shadowSize:1024,shadowUpdates:false}][Math.max(0,Math.min(2,level))];
 return [{ratio:2,shadowSize:2048,shadowUpdates:true},{ratio:1.5,shadowSize:2048,shadowUpdates:true},{ratio:1,shadowSize:2048,shadowUpdates:true},{ratio:1,shadowSize:1024,shadowUpdates:true},{ratio:1,shadowSize:1024,shadowUpdates:false}][Math.max(0,Math.min(4,level))];
}

export function advanceQuality(state,fps,maxLevel,eligible=true){
 if(!eligible)return state;
 let {level,low,high}=state;
 if(fps<45){low++;high=0;if(low>=2){level=Math.min(maxLevel,level+1);low=0;}}
 else if(fps>58){high++;low=0;if(high>=3){level=Math.max(0,level-1);high=0;}}
 else low=high=0;
 return {level,low,high};
}

// Keep the handheld budget when a phone is turned sideways. Layout and the
// camera can still respond to the full width independently of the GPU budget.
export function compactRenderer(width,height,coarse){
 return width<700||(coarse&&Math.min(width,height)<700);
}

export function renderRatio(width,height,dpr,profile,mobile){
 // Keep at least one pixel per CSS pixel on large monitors. On a Retina panel,
 // bound the multisampled back buffer before the first quality sample arrives.
 const pixelBudget=mobile?1_400_000:4_000_000;
 return Math.min(dpr,profile.ratio,Math.max(1,Math.sqrt(pixelBudget/Math.max(1,width*height))));
}

// A camera move changes the visible pixels but not the directional shadow map.
// Sample small movements (breathing, typing) less often. Keep a moving light
// or an opening book in sync on every frame and always capture the final pose.
export function shadowDue(now,previous,{moving,settling,animate,mobile}){
 return moving||settling||(animate&&now-previous>=(mobile?125:100)-1);
}
