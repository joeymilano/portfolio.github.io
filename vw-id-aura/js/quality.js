// The capture renderer maps one viewport pixel to one output pixel, irrespective
// of monitor scaling. Interactive rendering has a separate fill-rate budget.
const limits = {
  HIGH: { dpr: 2, pixels: 5900000, particles: 1 },
  MID: { dpr: 1.5, pixels: 3000000, particles: .6 },
  LOW: { dpr: 1.25, pixels: 1400000, particles: .3 }
};

export function createQuality() {
  const capture = new URLSearchParams(location.search).get('capture') === '1';
  const handheld = /android|iphone|ipad|mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
  const listeners = new Set();
  let tier = capture ? 'HIGH' : handheld ? 'LOW' : navigator.hardwareConcurrency <= 6 ? 'MID' : 'HIGH';
  let warmup = 45, elapsed = 0, frames = 0, strikes = 0;
  function setTier(name) {
    if (capture || !Object.hasOwn(limits,name) || tier === name) return;
    tier = name;
    warmup = 30;
    elapsed = frames = strikes = 0;
    listeners.forEach(listener => listener(limits[tier], tier));
  }
  function sample(dt) {
    if (capture || tier === 'LOW' || !(dt > 0) || dt > .3 || document.hidden) return;
    if (warmup > 0) {warmup--;return;}
    elapsed += dt;
    if (++frames < 50) return;
    const budget = tier === 'HIGH' ? .021 : .031;
    strikes = elapsed/frames > budget ? strikes + 1 : 0;
    elapsed = frames = 0;
    if (strikes >= 2) setTier(tier === 'HIGH' ? 'MID' : 'LOW');
  }
  return {
    capture,
    get tier() { return tier; },
    get dprCap() {
      if (capture) return 1;
      const {dpr, pixels} = limits[tier];
      return Math.min(dpr, Math.sqrt(pixels / Math.max(1,innerWidth * innerHeight)));
    },
    get particleScale() { return limits[tier].particles; },
    // Retain the legacy post-processing API for the older preview entry.
    get ssao() { return tier === 'HIGH'; },
    get dof() { return tier === 'HIGH'; },
    sample, setTier,
    onChange(listener) { listeners.add(listener); return () => listeners.delete(listener); }
  };
}
