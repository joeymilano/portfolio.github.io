// 32-unit automotive pictograms. The same contours are rasterised at 4× for
// the in-car glass and the expanded console. Hit areas are independent.
const paths={
  'auto-ambient':'M3 18Q9 21 16 21T29 18 M5 23Q16 28 27 23 M9 14L5 12M13 11L11 6M19 11L21 6M23 14L27 12',
  'auto-music':'M12 24V8L27 4V21 M12 12L27 8 M12 24a4.6 3.4 -22 1 1 -8 2.5a4.6 3.4 -22 1 1 8 -2.5 M27 21a4.6 3.4 -22 1 1 -8 2.5a4.6 3.4 -22 1 1 8 -2.5',
  'auto-navigation':'M16 3L27 28L16 22L5 28Z',
  'auto-home':'M3 15L16 4L29 15M6 13V27H13V19H19V27H26V13',
  'auto-tune':'M4 7H18M24 7H28M4 16H8M14 16H28M4 25H18M24 25H28 M24 7a3 3 0 1 0-6 0a3 3 0 1 0 6 0 M14 16a3 3 0 1 0-6 0a3 3 0 1 0 6 0 M24 25a3 3 0 1 0-6 0a3 3 0 1 0 6 0',
  'auto-view-dashboard':'M4 4h9v9H4zM19 4h9v9h-9zM4 19h9v9H4zM19 19h9v9h-9z',
  'auto-charge':'M4 27V7Q4 4 7 4H18Q21 4 21 7V27M2 27H23M14 9L9 16H15L11 22M21 17H23Q25 17 25 19V21Q25 25 27 25T29 21V12L25 7M26 9L25 12L29 15',
  'auto-plug':'M11 4V11M21 4V11M7 11H25V14Q25 22 16 22T7 14ZM16 22V29',
  'auto-battery-high':'M4 8H25Q27 8 27 10V22Q27 24 25 24H4Q2 24 2 22V10Q2 8 4 8ZM30 14V18M7 13V19M12 13V19M17 13V19M22 13V19',
  'auto-fan':'M18.3 16a2.3 2.3 0 1 1-4.6 0a2.3 2.3 0 1 1 4.6 0 M13 11Q10 6 15 4C24 1 23 8 20 11L18 13 M21 13Q26 10 28 15C31 24 24 23 21 20L19 18 M19 21Q22 26 17 28C8 31 9 24 12 21L14 19 M11 19Q6 22 4 17C1 8 8 9 11 12L13 14',
  'auto-seat':'M6 4Q9 2 11 6L12 9Q12 12 9 12H7L5 7Q4 5 6 4ZM8 15L12 14L16 21H25Q28 21 28 24V26H15Q12 26 11 23Z',
  'auto-seat-heat':'M6 4Q9 2 11 6L12 9Q12 12 9 12H7L5 7Q4 5 6 4ZM8 15L12 14L16 21H25Q28 21 28 24V26H15Q12 26 11 23ZM18 16C21 12 15 11 18 7M23 16C26 12 20 11 23 7M28 16C31 12 25 11 28 7',
  'auto-car-front':'M4 24V17L8 9Q9 7 12 7H20Q23 7 24 9L28 17V24H4ZM5 14Q16 15 27 14M7 18L11 19M21 19L25 18M5 25V27H9V25M23 25V27H27V25M3 13H5M27 13H29',
  'auto-headlights':'M16 8Q29 8 29 16T16 24Q12 16 16 8ZM3 13L10 10M3 19L10 16M3 25L10 22',
  'auto-assist':'M4 24A13 13 0 1 1 28 24M16 8V11M8 11L10 14M5 19H8M24 19H27M23 11L17 19 M18 21a2.6 2.6 0 1 1-5.2 0a2.6 2.6 0 1 1 5.2 0',
  'auto-ac':'M16 3V29M5 9L27 23M5 23L27 9 M12 5L16 9L20 5 M12 27L16 23L20 27 M5 14L10 12L9 7M23 25L22 20L27 18M5 18L10 20L9 25M23 7L22 12L27 14',
  'auto-chevron-left':'M19 7L10 16L19 25',
  'auto-chevron-right':'M13 7L22 16L13 25',
  'auto-menu-down':'M9 13L16 20L23 13',
  'auto-plus':'M5 16H27M16 5V27',
  'auto-minus':'M5 16H27',
  'auto-day':'M22 16a6 6 0 1 1-12 0a6 6 0 1 1 12 0 M16 3V6M16 26V29M3 16H6M26 16H29M7 7L9 9M23 23L25 25M7 25L9 23M23 9L25 7',
  'auto-night':'M27 21A12 12 0 1 1 12 5A12 12 0 0 0 27 21Z',
  'auto-volume-high':'M4 12H9L16 6V26L9 20H4ZM21 11Q25 16 21 21M25 8Q32 16 25 24',
  'auto-volume-off':'M4 12H9L16 6V26L9 20H4ZM21 12L29 20M29 12L21 20',
  'auto-map-marker':'M16 29Q6 18 6 13a10 10 0 0 1 20 0Q26 18 16 29ZM20 13a4 4 0 1 1-8 0a4 4 0 1 1 8 0',
  'auto-map':'M4 7L12 4L20 7L28 4V25L20 28L12 25L4 28ZM12 4V25M20 7V28',
  'auto-heart-outline':'M16 27L5 16C-2 7 10 1 16 10C22 1 34 7 27 16Z',
  'gps-fix':'M26 16a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M16 2V9M16 23V30M2 16H9M23 16H30M18 16a2 2 0 1 1-4 0a2 2 0 1 1 4 0',
  'road-horizon':'M4 26L12 9M28 26L20 9M16 12V15M16 20V25M3 8H29',
  'skip-forward':'M7 6L21 16L7 26ZM25 6V26',
  'skip-back':'M25 6L11 16L25 26ZM7 6V26',
  'play':'M9 5L25 16L9 27Z',
  'pause':'M10 6V26M22 6V26'
};
export function pictogram(name,color){
  const fill=name==='auto-heart';
  const d=paths[fill?'auto-heart-outline':name];
  if(!d)return;
  const stamp=document.createElement('canvas');stamp.width=stamp.height=128;
  const c=stamp.getContext('2d');c.scale(4,4);
  c.lineWidth=name==='pause'?3.6:1.85;
  c.lineCap=c.lineJoin='round';c.strokeStyle=c.fillStyle=color;
  const shape=new Path2D(d);
  if(fill)c.fill(shape);
  c.stroke(shape);
  return stamp;
}
