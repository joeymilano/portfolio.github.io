// Colour changes act on the actual upholstery and its baked occlusion. Keep
// the original maps, perforation shader and brushed-metal clear coat intact.
const trim={
  'Leather • graphite':'#372a28',
  'Leather • chalk':'#f2e6d1',
  'Saddle leather':'#c5aa86',
  'Porcelain leather':'#e7d7bd',
  'Smoked leather':'#241c1a',
  'Raised stitching':'#efce98',
  'Seam':'#9b7252',
  'Wool inlay':'#7e6453',
  'Silk aluminium':'#f1cba0',
  'American walnut':'#d8b593'
};
export function upholstery(){
  const originals=new Map();
  return function apply(root,touring){
    root.traverse(o=>{
      const role=o.userData.materialRole;
      if(!o.isMesh||!trim[role])return;
      const m=o.material;
      if(!originals.has(m))originals.set(m,m.color.clone());
      if(touring)m.color.set(trim[role]);
      else m.color.copy(originals.get(m));
    });
  };
}

// The ribbing is modelled in the high-resolution door. Below that tier,
// matched UV stations retain the same light paths on a lighter surface.
export function flutedInsert(o){
  const m=o.material=o.material.clone();
  m.emissiveIntensity=0;
  m.color.set('#604539');m.metalness=.36;m.roughness=.36;m.envMapIntensity=.52;
  const ribs={value:o.userData.ribs};
  m.customProgramCacheKey=()=>'touring-prism-1';
  m.onBeforeCompile=shader=>{
    shader.uniforms.ribs=ribs;
    shader.vertexShader='varying vec2 contour;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      contour=vec2(uv.x,1.-uv.y);
    `);
    shader.fragmentShader='varying vec2 contour; uniform float ribs;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec2 pos=clamp(contour,0.,1.);
      float phase=pos.x*ribs;
      float fade=1.-smoothstep(.13,.60,fwidth(phase));
      float facet=.5+.5*fade*cos(6.2831853*phase);
      float chamfer=pow(facet,5.);
      // A shaped lower light pipe feeds four caustics. Diminishing the
      // top edge keeps the band below the reflecting line of the windows.
      float arc=.38+.157*sin(5.9*pos.x-1.8)+.09*sin(10.45*pos.x+1.54);
      float wave=pos.y-.72*arc;
      float band=.105*exp(-24.*abs(wave))+.18*exp(-30.*abs(pos.y-arc))
         +.102*exp(-35.*abs(pos.y-1.32*arc))+.073*exp(-40.*abs(pos.y-1.6*arc));
      float taper=smoothstep(.0,.07,pos.x)*smoothstep(0.,.07,1.-pos.x);
      float wash=exp(-4.7*pos.y)*(.65+.43*smoothstep(.18,.62,arc));
      float glow=(.006+.84*wash+band)*(.61+.33*facet+.63*chamfer);
      totalEmissiveRadiance*=taper*glow;
      diffuseColor.rgb*=(.44+.58*facet)*(.45+wash);
    `);
  };
  return m;
}
