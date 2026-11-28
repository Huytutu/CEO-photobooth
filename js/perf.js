// Frame pacing for the booth. Load it as a plain <script> in <head>.
// Picture quality is the same on every device. On weak devices (integrated / mobile GPU, phones,
// tablets, few cores, little memory) the 3D views are drawn at 30 fps instead of 60: the camera
// only delivers 30 new frames a second anyway, so the live mirror and the booth screen look the same.
// Override with ?q=lite or ?q=full (remembered), or clear it with ?q=auto.
(() => {
  const qs = new URLSearchParams(location.search).get('q');
  const KEY = 'boothQuality';
  try { if (qs === 'auto') localStorage.removeItem(KEY); else if (qs === 'lite' || qs === 'full') localStorage.setItem(KEY, qs); } catch {}
  let saved = null; try { saved = localStorage.getItem(KEY); } catch {}

  const gpuName = (() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const ext = gl && gl.getExtension('WEBGL_debug_renderer_info');
      const name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '';
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return String(name);
    } catch { return ''; }
  })();
  const weakGpu = /intel|mali|adreno|powervr|videocore|swiftshader|llvmpipe|software|microsoft basic/i.test(gpuName) && !/arc /i.test(gpuName);
  const mobile = /android|iphone|ipad|mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 1100);
  const fewCores = (navigator.hardwareConcurrency || 4) <= 4;
  const lowMem = (navigator.deviceMemory || 8) <= 4;
  const lite = saved ? saved === 'lite' : weakGpu || mobile || fewCores || lowMem;

  const PERF = {
    lite, gpuName, auto: !saved,
    fpsCap: lite ? 30 : 60,
    // A page calls PERF.frameTick(now) once per drawn frame. If a device detected as strong still
    // can't hold ~35 fps for a few seconds, it switches to the 30 fps pace (now and on later visits).
    _t0: 0, _n: 0, _last: 0,
    frameTick(now) {
      if (this.lite || !this.auto) return;
      if (!this._t0) { this._t0 = now; this._last = now; return; }
      const dt = now - this._last; this._last = now;
      if (dt > 500) { this._t0 = now; this._n = 0; return; }   // tab was hidden or a load stalled: start over
      this._n++;
      const span = now - this._t0;
      if (span < 4000) return;
      const fps = this._n * 1000 / span; this._t0 = now; this._n = 0;
      if (fps < 35) { this.lite = true; this.fpsCap = 30; try { localStorage.setItem(KEY, 'lite'); } catch {} }
    },
  };
  window.PERF = PERF;
})();
