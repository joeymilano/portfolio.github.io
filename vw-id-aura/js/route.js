export function haversine([lon1, lat1], [lon2, lat2]) {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function bearingBetween([lon1, lat1], [lon2, lat2]) {
  const toRad = Math.PI / 180, toDeg = 180 / Math.PI;
  const y = Math.sin((lon2 - lon1) * toRad) * Math.cos(lat2 * toRad);
  const x = Math.cos(lat1 * toRad) * Math.sin(lat2 * toRad) -
    Math.sin(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.cos((lon2 - lon1) * toRad);
  return (Math.atan2(y, x) * toDeg + 360) % 360;
}

export function lerpAngle(a, b, t) {
  let diff = ((b - a + 540) % 360) - 180;
  return (a + diff * t + 360) % 360;
}

// Precompute cumulative distance at each vertex, for O(log n)-ish scanning.
export function buildRouteIndex(coords) {
  const cum = [0];
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1] + haversine(coords[i - 1], coords[i]));
  }
  return { coords, local: coords.map(localMetres), cum, total: cum[cum.length - 1] };
}

// progress: 0..1 along the route. Returns { point, bearing, coordsUpTo }.
export function sampleRoute(index, progress) {
  const target = Math.max(0, Math.min(1, progress)) * index.total;
  let i = 1;
  while (i < index.cum.length && index.cum[i] < target) i++;
  i = Math.min(i, index.cum.length - 1);
  const segStart = index.cum[i - 1], segEnd = index.cum[i];
  const segT = segEnd > segStart ? (target - segStart) / (segEnd - segStart) : 0;
  const a = index.coords[i - 1], b = index.coords[i];
  const point = [a[0] + (b[0] - a[0]) * segT, a[1] + (b[1] - a[1]) * segT];
  const bearing = bearingBetween(a, b);
  const coordsUpTo = index.coords.slice(0, i).concat([point]);
  return { point, bearing, coordsUpTo, remaining: index.total - target };
}


// Tangent plane at the last turn onto An der Vorburg. +X east, -Z north.
// This projection is also used for the baked street and building footprints.
export const WOLFSBURG_ORIGIN = [10.790417, 52.427885];
const DEG = Math.PI * 6371000 / 180;
export function localMetres([lon,lat]) {
  return [(lon - WOLFSBURG_ORIGIN[0])*DEG*Math.cos(WOLFSBURG_ORIGIN[1]*Math.PI/180),
          (WOLFSBURG_ORIGIN[1] - lat)*DEG];
}

// Convolve the route centreline with a compact biweight kernel. Integrating
// each segment analytically gives a continuous heading and curvature through
// the turn, including at vertices and when the camera tracks the car.
export function roadFrame(index,distance,lateral=0) {
  const points=index.local,cum=index.cum,radius=10;
  let lo=1,hi=points.length-1;
  while(lo<hi) {
    const m=(lo+hi)>>1;
    if(cum[m]<distance-radius)lo=m+1;else hi=m;
  }
  let x=0,z=0,dx=0,dz=0,weight=0,moment=0;
  for(let i=lo;i<points.length;i++){
    const a=points[i-1],b=points[i],span=cum[i]-cum[i-1];
    if(span<1e-6)continue;
    const t=i===points.length-1?1:Math.min(1,(cum[i]-distance)/radius);
    const t2=t*t;
    const integral=.5+t*(15-10*t2+3*t2*t2)/16;
    const firstMoment=-radius*5/32*(1-t2)**3;
    const w=integral-weight;
    const along=w*(distance-cum[i-1])+firstMoment-moment;
    const vx=(b[0]-a[0])/span,vz=(b[1]-a[1])/span;
    x+=w*a[0]+vx*along;z+=w*a[1]+vz*along;
    dx+=w*vx;dz+=w*vz;
    if(t===1)break;
    weight=integral;moment=firstMoment;
  }
  const yaw=Math.atan2(-dx,-dz);
  return {x:x+lateral*Math.cos(yaw),z:z-lateral*Math.sin(yaw),yaw};
}

// Match actual maneuver vertices. The published route length is 9.6 m
// longer than its sampled line, enough to put an arrow past the intersection.
export function indexManeuvers(index,steps) {
  let start=0;
  return steps.map(step=>{
    let vertex=start,best=Infinity;
    for(let i=start;i<index.coords.length;i++){
      const error=haversine(index.coords[i],step.location);
      if(error<best){vertex=i;best=error;}
      if(error<.05)break;
    }
    start=vertex;
    return {...step,at:index.cum[vertex]};
  });
}
