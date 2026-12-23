/* ============================================================
   ID.AURA — Console real vector map (Wolfsburg)
   MapLibre GL JS + PMTiles vector basemap baked from real OSM
   data via Planetiler (OpenMapTiles schema). Adaptive map palettes
   authored to match design tokens — no procedural/decorative map
   art. Real baked route (OSRM) + real POIs + real landmark
   massing (actual OSM height tags on VW Kraftwerk chimneys etc,
   extruded — "massing model", not AI/decorative art). Ego marker
   chases the baked route under a pitched camera.
   MapLibre GL JS ships as a UMD bundle (no ESM export), so it is
   loaded as a classic script in index.html and read off
   `window.maplibregl` here — see index.html for the <script> tag.
   Mandatory credit: © OpenStreetMap contributors · © OpenMapTiles
   (rendered as a small on-map label — see assets/ASSET-CREDITS.md).
   Contract: { resize(), setActive(on), draw(), pan(), zoom(), center() }
   ============================================================ */

import { FileSource, PMTiles, Protocol } from 'pmtiles';

const maplibregl = window.maplibregl;
let archiveReady;

async function ensurePmtilesProtocol() {
  // The deployment host answers range requests with HTTP 200. Cache one
  // local 4.8 MiB archive and let FileSource seek within the Blob.
  const url='assets/map/wolfsburg.pmtiles';
  const response=await fetch(url);
  if (!response.ok) throw Error('Map archive unavailable');
  const source=new FileSource(new File([await response.blob()],url));
  const archive=new PMTiles(source);
  await archive.getHeader();
  const protocol = new Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);
  protocol.add(archive);
}

async function loadJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load ${url}: ${res.status}`);
  return res.json();
}

import {buildRouteIndex,sampleRoute,roadFrame} from './route.js';
import {skin} from './skin.js';

// The navigation surface has an independent luminance hierarchy. Drive
// modes can change the cabin, but do not recolour roads or guidance.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const graphite={
  day:false,
  bg:'#111923',homes:'#151e28',work:'#1b2530',rail:'#17202a',retail:'#212832',
  park:'#1a3536',field:'#223939',woods:'#162d30',water:'#0e3645',shore:'#236372',
  edge:'#0a121b',highway:'#cdd0d0',main:'#acb4ba',avenue:'#96a4b1',street:'#798896',lane:'#4e6273',
  roof:'#35495b',tall:'#536577',tower:'#657386',museum:'#577891',track:'#525e6e',
  ink:'#f8fafc',minor:'#dbe4ed',halo:'#08131e',aqua:'#a5ced6',
  route:'#7de6ff',trim:'#0083cf',past:'#647788',window:'#ffe1ae'
};
const silver={
  day:true,
  bg:'#c8d1dc',homes:'#d2dae3',work:'#bfcbd8',rail:'#c1cbd5',retail:'#ccd7df',
  park:'#adc6c2',field:'#bbceca',woods:'#99b9b4',water:'#99bed5',shore:'#779ab6',
  edge:'#98aabd',highway:'#ffffff',main:'#ffffff',avenue:'#f8fcff',street:'#f3f8fe',lane:'#dfe8f0',
  roof:'#bacedf',tall:'#9eb8d0',tower:'#90a9c5',museum:'#799fbd',track:'#8ea1b7',
  ink:'#142b42',minor:'#29415e',halo:'#f3f9ff',aqua:'#305571',
  route:'#149de7',trim:'#0061b0',past:'#7891ab',window:'#e4f5ff'
};
const palette=s=>skin(s).day?silver:graphite;
function buildStyle(p){
  const match=(...args)=>['match',['get','class'],...args];
  const zoom=(...args)=>['interpolate',['exponential',1.65],['zoom'],...args];
  const widths=k=>match(['motorway','trunk'],k*1.5,'primary',k*1.15,['secondary','tertiary'],k*.9,
    ['minor','street','residential'],k*.67,k*.30);
  const width=k=>zoom(11,widths(2*k),14,widths(5*k),16,widths(13.2*k),18,widths(42*k));
  const is=(...names)=>['in',['get','class'],['literal',names]];
  const path=is('path','track','pedestrian','cycleway');
  const vehicle=is('motorway','trunk','primary','secondary','tertiary','minor','residential','street','service','raceway','busway');
  const tunnel=['==',['get','brunnel'],'tunnel'];
  const bridge=['==',['get','brunnel'],'bridge'];
  const roads=['all',vehicle,['!',tunnel]];
  const layers=[{id:'bg',type:'background',paint:{'background-color':p.bg}}];
  function layer(id,type,src,paint,extra={}){
    const source=src==='landmarks'||src==='facades'?{source:src}:{source:'wolfsburg','source-layer':src};
    layers.push({id,type,...source,paint,...extra});
  }
  function fill(id,color,opacity){
    layer(id,'fill',id,{'fill-color':color,'fill-opacity':opacity});
  }
  const round={'line-join':'round','line-cap':'round'};
  function line(id,src,color,width,filter,paint={},extra={}){
    layer(id,'line',src,{'line-color':color,'line-width':width,...paint},{...(filter?{filter}:{}),layout:round,...extra});
  }
  fill('landuse',match('industrial',p.work,'residential',p.homes,['commercial','retail'],p.retail,'railway',p.rail,
    ['grass','recreation_ground','meadow','cemetery','pitch'],p.field,p.bg),.91);
  fill('landcover',match(['wood','forest'],p.woods,['grass','farmland','wetland'],p.field,p.park),.91);
  fill('park',p.park,.9);
  // Polygon edges on a tile boundary aren't banks. Use a second fill to
  // model the shallow offset at the water's edge without outlining the tile.
  layer('bank','fill','water',{'fill-color':p.shore,'fill-translate':[1.5,2.5],
    'fill-translate-anchor':'viewport','fill-opacity':.72});
  layer('water','fill','water',{'fill-color':p.water,'fill-antialias':false});
  line('waterway','waterway',p.water,zoom(10,.6,16,3.2,18,7));
  line('track','transportation',p.track,zoom(12,.55,17,1.7),is('rail','transit'),{'line-opacity':.66});
  line('ties','transportation',p.track,zoom(14,1.8,17,5),is('rail'),{'line-dasharray':[.19,1.35],'line-opacity':.55},{minzoom:15});
  line('path','transportation',p.street,zoom(14,.5,17,1.9),path,{'line-dasharray':[1.4,2],'line-opacity':.64},{minzoom:14});
  line('tunnel','transportation',p.avenue,width(.68),['all',vehicle,tunnel],{'line-dasharray':[.8,.65],'line-opacity':.5});
  const lanes=match(['motorway','trunk'],p.highway,'primary',p.main,['secondary','tertiary'],p.avenue,'service',p.lane,p.street);
  line('road-edge','transportation',p.edge,width(1.24),roads,{'line-opacity':.83});
  line('road-fill','transportation',lanes,width(.95),roads);
  line('express-edge','transportation',p.edge,width(1.22),['all',roads,is('motorway','trunk','primary')]);
  line('express-fill','transportation',lanes,width(1),['all',roads,is('motorway','trunk','primary')]);
  line('bridge-edge','transportation',p.edge,width(1.25),['all',roads,bridge]);
  line('bridge-fill','transportation',lanes,width(.97),['all',roads,bridge]);
  line('median','transportation',p.edge,zoom(14,.2,18,1.8),
    ['all',is('motorway','trunk','primary'),['!',tunnel]],{'line-opacity':.53},{minzoom:14.5});
  const height=['coalesce',['get','render_height'],6];
  // Ground contact is the same vector footprint as the extruded building.
  // A small offset along the display light direction separates adjacent roofs.
  const offset=['interpolate',['linear'],['zoom'],13,['literal',[0,0]],16,['literal',[3,6]],18,['literal',[9,18]]];
  const shadow={'fill-color':p.day?'#314c67':'#061221','fill-opacity':zoom(13,0,15,.14,17,.25),
    'fill-translate':offset,'fill-translate-anchor':'viewport'};
  layer('building-shadow','fill','building',shadow,{minzoom:13.3});
  layer('building-foot','fill','building',{'fill-color':p.roof,'fill-outline-color':p.edge,
    'fill-opacity':zoom(13,0,15,.76)},{minzoom:13.3});
  layer('buildings','fill-extrusion','building',{
    'fill-extrusion-color':['interpolate',['linear'],height,0,p.roof,19,p.tall,70,p.tower],
    'fill-extrusion-height':height,'fill-extrusion-base':['coalesce',['get','render_min_height'],0],
    'fill-extrusion-opacity':zoom(13,0,15,.88,17,.98),'fill-extrusion-vertical-gradient':true
  },{minzoom:13});
  const levels=['to-number',['coalesce',['get','building:levels'],4],4];
  const meters=['to-number',['coalesce',['get','height'],['*',3.3,levels]],12];
  layer('landmarks','fill-extrusion','landmarks',{
    'fill-extrusion-color':['case',['==',['get','building:colour'],'red'],p.tower,
      ['any',['has','museum'],['==',['get','building'],'train_station'],['==',['get','amenity'],'exhibition_centre']],p.museum,
      ['==',['get','building:material'],'glass'],p.shore,p.tall],
    'fill-extrusion-height':meters,'fill-extrusion-base':['to-number',['get','min_height'],0],
    'fill-extrusion-opacity':.97,'fill-extrusion-vertical-gradient':true
  },{minzoom:13});
  layer('facades','fill-extrusion','facades',{
    'fill-extrusion-color':p.window,'fill-extrusion-base':['get','base'],'fill-extrusion-height':['get','top'],
    'fill-extrusion-opacity':zoom(14,0,15,.7,17,.91),'fill-extrusion-vertical-gradient':false
  },{minzoom:14});
  return {
    version:8,transition:{duration:0,delay:0},
    light:{anchor:'viewport',position:[1.25,235,36],intensity:.57},
    sources:{
      wolfsburg:{type:'vector',url:'pmtiles://assets/map/wolfsburg.pmtiles'},
      facades:{type:'geojson',data:{type:'FeatureCollection',features:[]},tolerance:0,maxzoom:17},
      landmarks:{type:'geojson',data:{type:'FeatureCollection',features:[]}}
    },layers
  };
}

// Use a uniform crop rather than stretching a single hidden WebGL viewport
// independently on the physical glass, landscape console and portrait console.
const W=1440,H=960;
function viewport(s,mode,w,h,selected){
  const home=s.app==='home',assist=s.app==='assist',portrait=w<800;
  let u=home&&!portrait ? .65 : .5,v=home ? .575 : .54;
  if(assist){u=portrait?.61:.55;v=portrait?.66:.54;}
  if(mode==='overview'){u=.5;v=.5;}
  if(s.mapList&&(!home||selected)){u=portrait?.88:.26;v=portrait?.61:.54;}
  const scale=Math.max(w*2*Math.max(u,1-u)/W,h*2*Math.max(v,1-v)/H);
  const left=W/2-w*u/scale,top=H/2-h*v/scale;
  const gutter=Math.max(0,(w-1440)/2);
  const rects=home?(portrait?
    [[0,0,w,86],[0,h-168,w,168],[w-101,125,95,338]]:
    [[0,0,w,72],[0,0,gutter+748,h],[w-gutter,0,gutter,h],[w-gutter-88,0,88,175],
     [w-gutter-47,175,47,107],[w-gutter-106,282,140,292],
     [gutter+754,h-264,592,129],[0,h-138,w,138]]):
    [[14,15,portrait?464:514,136],[w-100,15,98,336],[0,h-117,w,117]];
  if(assist){
    // Coordinates relative to the left map, including the glass overhang.
    rects.length=0;
    if(portrait)rects.push([0,0,w,84],[22,105,347,113],[0,h-44,w,44],[592,93,100,98]);
    else rects.push([0,0,256,h],[0,0,w,78],[247,99,427,112],[0,492,w,268],[850,0,w-850,h],[739,103,92,100]);
  }else if(!home&&portrait)rects.push([15,160,420,80]);
  if(s.mapList)rects.push(portrait?[15,250,512,398]:[556,25,512,398]);
  return {w,h,left,top,scale,rects,portrait,home,gutter};
}
// A restrained architectural accent on local landmarks. The illuminated
// bays are schematic, spaced along the actual OSM facade rings and storeys.
// Each row is a volume with a base and a top, so the map itself provides
// perspective, foreshortening and occlusion from every camera bearing.
function facadeBands(landmarks){
  const features=[];
  const accent=new Set(['phaeno','Wolfsburg Hauptbahnhof','Nordkopf Tower','HR:City','ZeitHaus',
    'The Ritz-Carlton','KonzernForum + Eingang','Berliner Haus']);
  for(const f of landmarks.features){
    const p=f.properties,floors=Number(p['building:levels']);
    if(!accent.has(p.name)||!floors||f.geometry.type!=='Polygon')continue;
    const contour=f.geometry.coordinates[0],panes=[];
    const east=111320*Math.cos(contour[0][1]*Math.PI/180),north=111320;
    for(let j=1;j<contour.length;j++){
      const a=contour[j-1],b=contour[j];
      const dx=(b[0]-a[0])*east,dy=(b[1]-a[1])*north;
      const length=Math.hypot(dx,dy);
      if(length<13)continue;
      const count=Math.floor(length/5.2);
      // Map scale needs a minimum pane depth to remain stable when tilted.
      const point=(u,v)=>[a[0]+(u*dx-v*dy)/(length*east),a[1]+(u*dy+v*dx)/(length*north)];
      for(let i=0;i<count;i++){
        const mid=(i+.5)*length/count;
        const ring=[point(mid-1.12,-.57),point(mid+1.12,-.57),point(mid+1.12,.57),point(mid-1.12,.57)];
        ring.push(ring[0]);panes.push([ring]);
      }
    }
    if(!panes.length)continue;
    const storey=(Number(p.height)||3.3*floors)/floors;
    for(let n=floors-1;n>=0;n-=floors>6?3:2){
      features.push({type:'Feature',properties:{base:(n+.21)*storey,top:(n+.78)*storey},
        geometry:{type:'MultiPolygon',coordinates:panes}});
    }
  }
  return {type:'FeatureCollection',features};
}

function landmarkLabels(geojson){
  const keep=['ZeitHaus','Wolfsburg Hauptbahnhof','phaeno','The Ritz-Carlton','Nordkopf Tower','designeroutlets Wolfsburg','KonzernForum + Eingang','Audi-Pavillon','Porsche','Škoda-Pavillon','HR:City'];
  return geojson.features.flatMap(f=>{
    const name=f.properties.name;
    if(!keep.includes(name))return [];
    const bounds=new maplibregl.LngLatBounds();
    const add=q=>Array.isArray(q[0])?q.forEach(add):bounds.extend(q);
    add(f.geometry.coordinates);
    return [{name,point:bounds.getCenter().toArray(),rank:keep.indexOf(name)}];
  }).sort((a,b)=>a.rank-b.rank);
}

// Read real strings and geometry from the local tile archive. Text is drawn
// with the vehicle typeface on the display's native backing store, keeping
// the labels upright on a tilted map without a remote font or glyph server.
function localNames(map){
  const lines=[],points=[];
  const named=['has','name'];
  for(const src of ['transportation_name','water_name','waterway','place']){
    const filter=src==='transportation_name'?
      ['all',named,['in','class','primary','secondary','tertiary','minor','motorway','trunk','path','pedestrian','service','street']]:named;
    for(const f of map.querySourceFeatures('wolfsburg',{sourceLayer:src,filter})){
      const name=f.properties.name,water=src==='water_name'||src==='waterway';
      if(src==='waterway'&&!['river','canal'].includes(f.properties.class))continue;
      const g=f.geometry;
      if(!name||name.length>37)continue;
      if(g.type==='Point'){
        if(src==='place'&&f.properties.rank>13)continue;
        points.push({name,water,point:g.coordinates});
      }else if(g.type==='LineString'||g.type==='MultiLineString'){
        for(const path of g.type==='LineString'?[g.coordinates]:g.coordinates){
          const rank=water?0:f.properties.class==='primary'?1:['minor','path','service'].includes(f.properties.class)?4:2;
          const a=path[0],b=path.at(-1);
          const size=Math.hypot((a[0]-b[0])*.61,a[1]-b[1]);
          if(size>.00047)lines.push({name,path,rank,size,water});
        }
      }
    }
  }
  lines.sort((a,b)=>a.rank-b.rank||b.size-a.size);
  return {points,lines};
}

// The floating panels and route have priority. Reserve their display-space
// extents before placing any lower-priority map symbol or street name.
function overlay(c,map,v,s,index,places,selected,landmarks,names,p){
  const {w,h,rects,scale}=v;
  // A projected point behind a pitched camera folds back across the map
  // after the perspective divide. Clip it in ground coordinates first.
  const center=map.getCenter(),yaw=map.getBearing()*Math.PI/180;
  const worldSize=512*2**map.getZoom()/360;
  const dx=worldSize*Math.sin(yaw),dy=worldSize*Math.cos(yaw)/Math.cos(center.lat*Math.PI/180);
  const clipped=q=>map.getPitch()>0&&(q[0]-center.lng)*dx+(q[1]-center.lat)*dy < -1.05*H;
  const project=q=>{
    if(clipped(q))return [-1e6,-1e6];
    const xy=map.project(q);
    return [(xy.x-v.left)*scale,(xy.y-v.top)*scale];
  };
  const {day,ink,halo,minor}=p;
  const progress=s.progress||0;
  const current=sampleRoute(index,progress),ego=project(current.point);
  const zoom=map.getZoom();
  const pinTargets=[],seen=new Set(),routeBounds=[];
  const fits=(x,y,b,d,extra=0)=>x>b/2+10&&y>d/2+14&&x<w-b/2-10&&y<h-d/2-20&&
    !rects.some(([l,t,r,k])=>x+b/2+extra>l&&x-b/2-extra<l+r&&y+d/2+extra>t&&y-d/2-extra<t+k);
  const reserve=(x,y,b,d)=>rects.push([x-b/2,y-d/2,b,d]);
  const circle=(x,y,r,color,edge,width=2)=>{
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke();}
  };
  function text(name,x,y,size,color,angle=0,bold=false){
    if(!name||seen.has(name))return false;
    c.font=(bold?'650 ':'600 ')+size+'px Manrope, sans-serif';
    const b=c.measureText(name).width+4,d=size+5;
    const ca=Math.cos(angle),sa=Math.sin(angle),u=Math.abs(ca),v=Math.abs(sa);
    const dw=b*u+d*v,dh=d*u+b*v;
    // Also test both axes of the rotated label. Its axis-aligned box alone
    // would suppress road names running alongside a diagonal navigation line.
    if(x<dw/2+8||x>w-dw/2-8||y<dh/2+10||y>h-dh/2-12)return false;
    for(const [l,t,r,k] of rects){
      const dx=(x-l)*2-r,dy=(y-t)*2-k;
      if(Math.abs(dx)>dw+r+6||Math.abs(dy)>dh+k+6)continue;
      if(Math.abs(dx*ca+dy*sa)<=b+r*u+k*v+6&&Math.abs(dy*ca-dx*sa)<=d+k*u+r*v+6)return false;
    }
    c.save();c.translate(x,y);c.rotate(angle);c.strokeStyle=halo;c.lineWidth=bold?2.8:2.4;
    c.strokeText(name,0,0);c.fillStyle=color;c.fillText(name,0,0);c.restore();
    reserve(x,y,dw+6,dh+5);seen.add(name);return true;
  }
  c.lineCap='round';c.lineJoin='round';c.textAlign='center';c.textBaseline='middle';
  reserve(...ego,zoom<14?50:68,zoom<14?50:68);
  const [ex,ey]=project(index.coords.at(-1));
  const path=(pts,remaining)=>{
    if(pts.length<2)return;
    const line=new Path2D(),markers=[];
    let prev=null,offset=111;
    for(const point of pts){
      if(clipped(point)){prev=null;continue;}
      const xy=project(point),[x,y]=xy;
      if(!prev){line.moveTo(x,y);prev=xy;continue;}
      const dx=x-prev[0],dy=y-prev[1],d=Math.hypot(dx,dy);
      if(!d)continue;
      line.lineTo(x,y);
      // Protect the entire projected segment, even between distant vertices.
      // Limit sampling to the visible display when the map is pitched.
      if(Math.min(prev[0],x)<w+20&&Math.max(prev[0],x)>-20&&Math.min(prev[1],y)<h+20&&Math.max(prev[1],y)>-20){
        const n=Math.min(120,Math.ceil(d/20));
        for(let i=1;i<=n;i++)routeBounds.push([x-(i-1)*dx/n-13,y-(i-1)*dy/n-13,26,26]);
        if(remaining&&zoom>14){
          for(let t=offset;t<d&&t<offset+145*24;t+=145){
            markers.push([prev[0]+t*dx/d,prev[1]+t*dy/d,Math.atan2(dy,dx)]);
          }
        }
      }
      offset=((offset-d)%145+145)%145;
      prev=xy;
    }
    const base=clamp((zoom-10)*1.62,5,13)+(v.portrait?2:0);
    function stroke(col,d){c.strokeStyle=col;c.lineWidth=d;c.stroke(line);}
    if(!remaining){
      stroke(halo+'80',base*.68+2);stroke(p.past,base*.68);
    }else{
      c.save();
      c.shadowColor=day?'#13376955':'#007ee3ae';c.shadowBlur=day?5:10;
      stroke(day?'#f6fdff':'#02172f',base+5);c.restore();
      stroke(p.trim,base+2.7);stroke(p.route,base);
      for(const [x,y,a] of markers){
        if(Math.hypot(x-ex,y-ey)<32||Math.hypot(x-ego[0],y-ego[1])<52)continue;
        c.save();c.translate(x,y);c.rotate(a);
        c.strokeStyle=day?'#fff':'#065aab';c.lineWidth=2.4;
        c.beginPath();c.moveTo(-2,-3);c.lineTo(2,0);c.lineTo(-2,3);c.stroke();c.restore();
      }
    }
  };
  path(current.coordsUpTo,false);
  path([current.point,...index.coords.slice(current.coordsUpTo.length-1)],true);
  // Keep the pin's ground point at the route endpoint. Collapse to a ring
  // if the upper half of the pin would run into a floating control.
  const large=fits(ex,ey-22,43,54);
  if(large||fits(ex,ey,22,22)){
    const r=large?14:10,y=large?ey-22:ey;
    c.save();c.translate(ex,y);
    c.shadowColor='#0319329b';c.shadowBlur=7;c.shadowOffsetY=3;
    if(large){
      c.beginPath();c.moveTo(0,22);c.bezierCurveTo(-4,17,-14,9,-14,0);
      c.arc(0,0,r,Math.PI,2*Math.PI);c.bezierCurveTo(14,9,4,17,0,22);
      c.fillStyle=p.trim;c.fill();c.strokeStyle='#e4fbff';c.lineWidth=1.8;c.stroke();
      c.shadowBlur=c.shadowOffsetY=0;
      circle(0,0,6.5,'#f4fdff');
    }else{
      circle(0,0,r,p.trim,'#fff',2.5);circle(0,0,5,p.route);
    }
    c.restore();
    reserve(ex,large?ey-20:ey,2*r+4,large?53:23);
    const size=v.portrait?23:20;
    const labelY=large?y:y+7;
    text('Autostadt',ex+80,labelY,size,ink,0,true)||text('Autostadt',ex-80,labelY,size,ink,0,true)||
      text('Autostadt',ex,y-r-23,size,ink,0,true);
  }
  rects.push(...routeBounds);
  // Measure the ground at the scale bar's own screen row. A pitched map
  // cannot use a fixed metres-per-pixel value taken at its optical centre.
  if(v.home){
    const x=w-v.gutter-(v.portrait?87:60),y=h-(v.portrait?87:161);
    const ground=dx=>map.unproject([v.left+(x+dx)/scale,v.top+y/scale]);
    const m=ground(-35).distanceTo(ground(35));
    const step=10**Math.floor(Math.log10(m));
    const meters=step*(m/step>=5?5:m/step>=2?2:1);
    const d=35*meters/m;
    if(Number.isFinite(d)){
      c.save();
      c.lineWidth=2.5;c.strokeStyle=ink;c.shadowBlur=4;c.shadowColor=halo;
      c.beginPath();c.moveTo(x-d,y-6);c.lineTo(x-d,y);c.lineTo(x+d,y);c.lineTo(x+d,y-6);c.stroke();
      c.font='600 '+(v.portrait?19:16)+'px Manrope, sans-serif';c.fillStyle=ink;
      const label=meters>=1000?meters/1000+' km':meters+' m';
      c.strokeStyle=halo+'c0';c.lineWidth=2.6;c.strokeText(label,x,y-19);c.fillText(label,x,y-19);
      c.restore();reserve(x,y-12,79,43);
    }
  }
  const pins=places.map((f,i)=>({i,f,xy:project(f.geometry.coordinates)}));
  // Rank by distance to the actual position, rather than filling the
  // overview with a single type of amenity from the head of the archive.
  const [lon,lat]=current.point,cosLat=Math.cos(lat*Math.PI/180);
  for(const pin of pins){
    const [u,v]=pin.f.geometry.coordinates;
    pin.distance=pin.i===selected?-1:Math.hypot((u-lon)*cosLat,v-lat);
  }
  pins.sort((a,b)=>a.distance-b.distance);
  for(const {i,f,xy} of pins){
    let [x,y]=xy;
    const active=i===selected,charger=f.properties.amenity==='charging_station';
    if(s.mapList&&!active&&s.mapList!==f.properties.amenity)continue;
    const r=active?24:v.portrait?21:zoom<14?14:15;
    if(!active&&(!fits(x,y,2*r,2*r,v.home&&!v.portrait?9:18)||pinTargets.length>=(v.home?5:9)))continue;
    const color=charger?(day?'#116482':'#86dffa'):(day?'#385e81':'#c0d8ef');
    const symbol=day?'#ffffff':'#102b44';
    if(active&&Math.hypot(ego[0]-x,ego[1]-y)<65){
      c.strokeStyle=color;c.lineWidth=3;
      c.beginPath();c.moveTo(x,y);c.lineTo(x,y-87);c.stroke();
      y-=87;
    }
    if(active){circle(x,y,r+13,color+'33',color,2);circle(x,y,r+3,halo);}
    c.save();c.translate(x,y);c.scale(r/18,r/18);
    c.shadowColor='#0319327b';c.shadowBlur=7;c.shadowOffsetY=3;
    c.beginPath();
    if(charger)c.arc(0,0,18,0,2*Math.PI);
    else c.roundRect(-17,-17,34,34,10);
    c.fillStyle=color;c.fill();c.shadowBlur=c.shadowOffsetY=0;
    c.strokeStyle=halo;c.lineWidth=active?3:2.3;c.stroke();
    c.fillStyle=symbol;
    if(charger){
      c.beginPath();c.moveTo(2,-11);c.lineTo(-8,2);c.lineTo(-2,2);c.lineTo(-4,12);
      c.lineTo(9,-3);c.lineTo(2,-3);c.lineTo(5,-11);c.fill();
    }else{
      c.font='800 21px Manrope, sans-serif';c.fillText('P',0,.5);
    }
    c.restore();reserve(x,y,2*r+16,2*r+16);pinTargets.push({i,x,y,r:r+(v.portrait?18:14)});
    if(active){
      const name=f.properties.name;
      text(name,x,y-r-32,22,ink,0,true)||text(name,x,y+r+32,22,ink,0,true);
    }
  }
  if(selected<0){
    if(s.turnAt>s.distance&&s.turnAt-s.distance<125&&s.turnDirection==='left'){
      const [a,b]=project(sampleRoute(index,s.turnAt/index.total).point);
      text(s.roadName,a+122,b,v.portrait?22:18,ink,0,true);
    }
  }
  for(const f of landmarks){
    if(zoom<14.6&&f.rank>3)continue;
    const [x,y]=project(f.point);
    const station=f.name==='Wolfsburg Hauptbahnhof';
    const museum=f.name==='ZeitHaus'||f.name==='phaeno';
    const name=station?'Wolfsburg Hbf':f.name;
    const size=zoom<14?16:v.portrait?21:17;
    if((station||museum)&&zoom>14.2&&fits(x,y,33,33,4)){
      c.save();c.translate(x,y);
      c.scale(.85,.85);circle(0,0,15,halo,minor,1.4);
      c.lineWidth=2.1;c.strokeStyle=ink;
      c.beginPath();
      if(museum){
        c.moveTo(-9,-3);c.lineTo(0,-8);c.lineTo(9,-3);c.closePath();
        for(const x of [-6,0,6]){c.moveTo(x,0);c.lineTo(x,5);}
        c.moveTo(-8,8);c.lineTo(8,8);
      }else{
        c.roundRect(-7,-9,14,14,3);
        c.moveTo(-6,-2);c.lineTo(6,-2);
        for(const dir of [-1,1]){c.moveTo(4*dir,5);c.lineTo(7*dir,9);}
      }
      c.stroke();c.restore();reserve(x,y,32,32);
      c.font='700 '+size+'px Manrope, sans-serif';
      const gap=c.measureText(name).width/2+31;
      text(name,x-gap,y,size,ink,0,true)||text(name,x+gap,y,size,ink,0,true)||
        text(name,x,y-41,size,ink,0,true)||text(name,x,y+41,size,ink,0,true);
    }else text(name,x,y-4,size,ink,0,true);
  }
  for(const f of names.points){
    const [x,y]=project(f.point);
    text(f.name,x,y,f.water?16:18,f.water?p.aqua:ink);
  }
  const l=v.home&&!v.portrait?v.gutter+706:0,r=w-v.gutter;
  const t=v.home?73:0,bottom=h-(v.home?124:116);
  let placed=0;
  for(const {name,path,water,rank} of names.lines){
    if(placed>=12)break;
    if(seen.has(name)||clipped(path[0])||clipped(path.at(-1)))continue;
    const a=project(path[0]),b=project(path.at(-1)),dx=b[0]-a[0],dy=b[1]-a[1];
    const dist=Math.hypot(dx,dy);
    const size=(v.portrait?19:15.5)+(rank<=1?1.5:0),span=name.length*size*.52+12;
    if(dist<span||Math.max(a[0],b[0])<0||Math.max(a[1],b[1])<0||Math.min(a[0],b[0])>w||Math.min(a[1],b[1])>h)continue;
    const angle=Math.atan2(dy*Math.sign(dx),Math.abs(dx));
    if(Math.abs(angle)>1.17)continue;
    // A long road often continues under the dashboard or off the screen.
    // Centre its name on the visible part of the real segment.
    const left=dx?(l-a[0])/dx:0,right=dx?(r-a[0])/dx:1;
    const top=dy?(t-a[1])/dy:0,base=dy?(bottom-a[1])/dy:1;
    const start=Math.max(0,Math.min(left,right),Math.min(top,base));
    const finish=Math.min(1,Math.max(left,right),Math.max(top,base));
    if((finish-start)*dist<span*.86)continue;
    if(path.length>2){
      const m=project(path[Math.floor(path.length/2)]);
      if(Math.abs((m[0]-a[0])*dy-(m[1]-a[1])*dx)/dist>21)continue;
    }
    const offset=water?0:size*.73;
    const options=(finish-start)*dist>span*1.55?[.5,.31,.69]:[.5];
    for(const fraction of options){
      const at=start+(finish-start)*fraction;
      const x=a[0]+at*dx+Math.sin(angle)*offset;
      const y=a[1]+at*dy-Math.cos(angle)*offset;
      if(text(name,x,y,size,water?p.aqua:minor,angle)){placed++;break;}
    }
  }
  // Heading is measured on the same continuous tangent as the physical car.
  const heading=-roadFrame(index,progress*index.total).yaw-map.getBearing()*Math.PI/180;
  c.save();c.translate(...ego);
  c.rotate(Math.atan2(Math.sin(heading),Math.cos(heading)*Math.cos(map.getPitch()*Math.PI/180)));
  // The direction marker is a folded arrow aligned with the projected
  // vehicle tangent. A pale leading edge stays distinct from the blue route.
  const hero=zoom<14?.78:v.portrait?1.18:1;
  c.scale(hero,hero);
  c.shadowColor='#00142fc4';c.shadowBlur=8;c.shadowOffsetY=4;
  c.beginPath();c.moveTo(0,-26);c.lineTo(21,18);c.lineTo(0,11);c.lineTo(-21,18);c.closePath();
  c.lineWidth=3.5;c.strokeStyle='#062448';c.stroke();
  c.shadowBlur=c.shadowOffsetY=0;
  const blade=c.createLinearGradient(0,-24,0,20);
  blade.addColorStop(0,'#ffffff');blade.addColorStop(1,'#84ecff');
  c.fillStyle=blade;c.fill();
  c.beginPath();c.moveTo(0,-26);c.lineTo(0,10);c.lineTo(21,18);c.closePath();
  c.fillStyle='#42c9ff';c.fill();
  c.beginPath();c.moveTo(-21,18);c.lineTo(0,5);c.lineTo(21,18);c.lineTo(0,11);c.closePath();
  c.fillStyle='#198ad5';c.fill();
  c.beginPath();c.moveTo(-20,17);c.lineTo(0,-25);c.lineTo(20,17);
  c.strokeStyle='#e4fbff';c.lineWidth=1.25;c.stroke();
  c.restore();
  return pinTargets;
}

export async function createConsoleMap(container,{getNavigation,onError,onChange}){
  archiveReady ||= ensurePmtilesProtocol().catch(e=>{archiveReady=null;throw e;});
  const [fc,pois,landmarks]=await Promise.all([
    loadJSON('assets/map/route-wolfsburg.geojson'),loadJSON('assets/map/pois.geojson'),
    loadJSON('assets/map/landmarks.geojson'),archiveReady
  ]);
  const index=buildRouteIndex(fc.features[0].geometry.coordinates);
  const bounds=index.coords.reduce((b,p)=>b.extend(p),new maplibregl.LngLatBounds());
  const places=pois.features.filter(f=>['parking','charging_station'].includes(f.properties.amenity)&&f.properties.name);
  const labels=landmarkLabels(landmarks);
  const s=getNavigation();
  let paint=palette(s);
  const style=buildStyle(paint);style.sources.landmarks.data=landmarks;
  style.sources.facades.data=facadeBands(landmarks);
  const capture=new URLSearchParams(location.search).get('capture')==='1';
  container.style.width=W+'px';container.style.height=H+'px';
  const map=new maplibregl.Map({container,style,attributionControl:false,interactive:false,
    center:sampleRoute(index,s.progress||0).point,zoom:15.4,pitch:44,bearing:0,fadeDuration:0,
    canvasContextAttributes:{preserveDrawingBuffer:true,antialias:true},preserveDrawingBuffer:true,
    pixelRatio:capture?2:document.body.dataset.quality==='LOW'?1:1.5,maxZoom:18,minZoom:11.8});
  let ready=false,mode='follow',selected=-1,lastProgress=-1,elapsed=0;
  let names={lines:[],points:[]},layout=null,pins=[],auto=true;
  let lastApp='',lastList='',nameStamp=0,namesKey='',queued=false,homeZoom=15.28;
  // MapLibre queues its own animation frame. Flush a changed transform before
  // taking a snapshot, so the projected route cannot lead the tiles by a frame.
  map.on('move',()=>queued=true);
  map.on('render',()=>queued=false);
  function refreshNames(){
    const p=map.getCenter();
    const key=[Math.round(map.getZoom()*2),p.lng.toFixed(3),p.lat.toFixed(3)].join('|');
    nameStamp=performance.now();
    if(key===namesKey&&names.lines.length)return;
    namesKey=key;names=localNames(map);
  }
  function showPlace(point){
    const portrait=innerHeight>=innerWidth&&s.view==='console';
    const w=portrait?664:1286,h=portrait?852:557;
    const v=viewport(s,mode,w,h,true);
    const ego=sampleRoute(index,s.progress||0).point;
    const center=[(point[0]+ego[0])/2,(point[1]+ego[1])/2];
    // The available area beside a portrait place sheet is a narrow strip.
    // Orient its longitudinal axis through both locations on that display.
    const east=(point[0]-ego[0])/360;
    const north=(point[1]-ego[1])/(360*Math.cos(center[1]*Math.PI/180));
    const bearing=portrait?Math.atan2(east,north)*180/Math.PI:0;
    const extent=portrait?Math.hypot(east,north)/205:
      Math.max(Math.abs(east)/361,Math.abs(north)/157);
    const zoom=clamp(-Math.log2(extent*v.scale*512),11.8,18);
    map.jumpTo({center,bearing,pitch:0,zoom});
  }
  function focusPlace(){
    // The expanded location view should compare the two positions together,
    // with neither the driver's arrow nor the selected pin behind a control.
    const portrait=innerHeight>=innerWidth&&s.view==='console';
    const w=portrait?664:1286,h=portrait?852:557;
    const v=viewport(s,mode,w,h,false);
    const point=places[selected].geometry.coordinates,ego=sampleRoute(index,s.progress||0).point;
    const b=new maplibregl.LngLatBounds();b.extend(point);b.extend(ego);
    const padding={
      left:Math.ceil(v.left+135/v.scale),right:Math.ceil(W-v.left-(w-158)/v.scale),
      top:Math.ceil(v.top+(portrait?314:212)/v.scale),bottom:Math.ceil(H-v.top-(h-178)/v.scale)
    };
    const camera=map.cameraForBounds(b,{padding,bearing:0,maxZoom:17.6});
    if(camera)map.jumpTo({...camera,pitch:0});
  }
  function overview(){
    auto=false;mode='overview';selected=-1;
    const portrait=innerHeight>=innerWidth&&s.view==='console',home=s.app==='home';
    const w=home?(portrait?700:1680):(portrait?664:1286);
    const h=home?(portrait?660:760):(portrait?852:557);
    const v=viewport(s,mode,w,h,false);
    const pad=(start,n)=>Math.max(0,Math.round(start+n/v.scale));
    const padding={left:pad(v.left,home&&!portrait?853:61),right:pad(v.left,home&&!portrait?246:119),
      top:pad(v.top,home?135:168),bottom:pad(v.top,home?243:153)};
    const camera=map.cameraForBounds(bounds,{padding,bearing:0});
    if(camera)map.jumpTo({...camera,pitch:0});
    onChange?.();
  }
  function follow(zoom){
    mode='follow';selected=-1;
    const progress=s.progress||0;
    const {point}=sampleRoute(index,progress);
    const heading=roadFrame(index,index.total*progress).yaw;
    const look=roadFrame(index,Math.min(index.total,index.total*progress+112)).yaw;
    // A short look-ahead lets the upcoming junction lead into clear space.
    const bearing=-(heading+.61*Math.atan2(Math.sin(look-heading),Math.cos(look-heading)))*180/Math.PI;
    map.jumpTo({center:point,bearing,pitch:46,...(zoom!=null?{zoom}:{})});
    lastProgress=progress;
  }
  function center(){
    auto=false;
    if(s.app==='home')homeZoom=15.28;
    follow(s.app==='home'?homeZoom:15.65);onChange?.();
  }
  map.on('error',e=>onError?.(e.error?.message||'Map unavailable'));
  map.on('render',()=>{if(ready)onChange?.();});
  map.on('load',()=>{ready=true;if(mode==='follow')follow();onChange?.();});
  map.on('idle',()=>{
    if(!ready)return;
    refreshNames();onChange?.();
  });
  function tick(dt){
    if(!ready)return;
    elapsed+=dt;
    const next=palette(s);
    if(paint!==next){
      paint=next;
      for(const layer of buildStyle(paint).layers)for(const [key,value] of Object.entries(layer.paint)){
        if(key.includes('color'))map.setPaintProperty(layer.id,key,value);
      }
      queued=true;
    }
    if(lastList&&s.app==='map'&&!s.mapList&&selected>=0)focusPlace();
    lastList=s.mapList;
    if(lastApp!==s.app){
      lastApp=s.app;
      if(s.app==='home'||s.app==='assist')follow(homeZoom);
      else if(auto&&s.app==='map'){overview();auto=true;}
    }
    if(dt>0&&elapsed<.066)return;
    elapsed=0;
    if(mode==='follow'&&lastProgress!==s.progress)follow();
    if(performance.now()-nameStamp>2200){
      refreshNames();
    }
  }
  function draw(c,x,y,w,h){
    if(!ready)return false;
    if(queued)map.redraw();
    if(selected>=0&&s.mapList&&places[selected]?.properties.amenity!==s.mapList)selected=-1;
    const v=viewport(s,mode,w,h,selected>=0);
    const canvas=map.getCanvas(),rx=canvas.width/W,ry=canvas.height/H;
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();
    c.imageSmoothingQuality='high';
    c.drawImage(canvas,v.left*rx,v.top*ry,w*rx/v.scale,h*ry/v.scale,0,0,w,h);
    pins=overlay(c,map,v,s,index,places,selected,labels,names,paint);
    if(!v.home){
      const underlay=c.createLinearGradient(0,h-45,0,h);
      underlay.addColorStop(0,paint.halo+'00');underlay.addColorStop(1,paint.halo+'e8');
      c.fillStyle=underlay;c.fillRect(0,h-45,w,45);
    }
    c.restore();layout=v;
    return true;
  }
  // Allow callers awaiting the full dashboard to capture its very first
  // frame with a populated map. The 3D showroom is already usable meanwhile.
  if(!ready)await new Promise(resolve=>{
    const timer=setTimeout(done,1800);
    function done(){clearTimeout(timer);map.off('load',done);resolve();}
    map.on('load',done);
  });
  return {get ready(){return ready;},get mode(){return mode;},tick,draw,overview,places,center,
    pan(dx,dy){
      if(!layout)return;
      selected=-1;mode='free';auto=false;
      map.panBy([-dx*layout.w/layout.scale,-dy*layout.h/layout.scale],{duration:0});
    },
    zoom(n){
      if(mode==='overview'){mode='free';auto=false;}
      map.jumpTo({zoom:clamp(map.getZoom()+n,11.8,18)});
      if(s.app==='home'&&mode==='follow')homeZoom=map.getZoom();
    },
    show(f){
      if(!f?.geometry?.coordinates)return;
      mode='free';auto=false;
      selected=places.findIndex(p=>p===f||p.properties.osm_id===f.properties.osm_id);
      if(selected<0)map.jumpTo({center:f.geometry.coordinates,zoom:16,pitch:32,bearing:0});
      else if(s.mapList)showPlace(f.geometry.coordinates);
      else focusPlace();
    },
    pick(u,v){
      if(!layout)return -1;
      return pins.find(p=>Math.hypot(p.x-u*layout.w,p.y-v*layout.h)<=p.r)?.i??-1;
    },
    async settle(){
      if(queued)map.redraw();
      if(!ready||!map.loaded())await new Promise(resolve=>{
        const timer=setTimeout(done,1800);
        function done(){clearTimeout(timer);map.off('idle',done);resolve();}
        map.on('idle',done);
      });
    },
    destroy(){ready=false;map.remove();}
  };
}
