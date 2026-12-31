/* =============================================
   ASHA GARMENT FACTORY — T-shirt designer
   Photo-realistic preview: the visitor's artwork is laid onto real
   catalogue photos of our men's basics. Each photo has a map
   (/Images/mockups/<file>-map.webp) holding:
     R  fabric shading (170 = average brightness) — folds and shadows
     G  fabric mask — where print is allowed (not arms, collar, buttons)
     B  softened brightness — used to bend the print over the folds
   Everything runs in the browser; the file is never uploaded.
   ============================================= */
(() => {
  const canvas = document.getElementById('tee-canvas');
  const STYLES = window.AGF_MOCKUPS;
  if (!canvas || !STYLES) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  const $ = id => document.getElementById(id);
  const fileInput = $('design-file'), drop = $('designer-drop'), msg = $('designer-msg');
  const removeWhite = $('remove-white'), sizeInput = $('design-size'), sizeOut = $('design-size-out');
  const emptyNote = $('designer-empty'), downloadBtn = $('download-mockup'), useBtn = $('use-design');
  const styleWrap = $('styles'), swatches = $('swatches'), styleNote = $('style-note');
  const placementBtns = [...document.querySelectorAll('#placement button')];

  const CANVAS_H = 1100;        // internal canvas height; width follows the photo
  const SHADE_STRENGTH = 0.85;  // how strongly fabric shading shows through the print
  const BEND = 0.35;            // how far the print bends over folds (canvas px per brightness step)
  const MAX_FILE_MB = 20;
  const MAX_DIM = 1600;

  // Placement presets: width in cm; design centre is `ox` cm right of the
  // chest centre line. Chest prints hang from the style's chest-print line;
  // a left-chest logo is centred `below` cm under the collar on every style.
  const PLACEMENTS = {
    centre: { label: 'centre chest', cm: 22, ox: 0 },
    left:   { label: 'left chest',   cm: 9,  ox: 9.5, below: 10.5 },
    full:   { label: 'full front',   cm: 28, ox: 0 },
  };

  const state = {
    style: 'regular', colour: null, original: null, art: null,
    cm: 22, ox: 0, oy: 0, placement: 'centre', dragging: false, fileName: '',
  };

  // Loaded photo, map pixels and scale for the current colourway
  let view = null;
  const cache = new Map();

  const loadImage = src => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

  async function loadColour(c) {
    if (!cache.has(c.file)) {
      cache.set(c.file, Promise.all([
        loadImage(`/Images/mockups/${c.file}.webp`),
        loadImage(`/Images/mockups/${c.file}-map.webp`),
      ]));
    }
    const [photo, map] = await cache.get(c.file);
    const s = CANVAS_H / c.h;
    const W = Math.round(c.w * s), H = CANVAS_H;
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.imageSmoothingQuality = 'high';
    o.drawImage(map, 0, 0, W, H);
    return { c, photo, W, H, s, map: o.getImageData(0, 0, W, H).data };
  }

  /* ── Geometry (canvas px) ── */
  const pxPerCm = () => view.c.pxcm * view.s;
  function anchor() {
    const st = STYLES[state.style];
    return { x: view.c.cx * view.s, y: (view.c.collar + st.chestTop * view.c.pxcm) * view.s };
  }
  function artBox() {
    if (!state.art || !view) return null;
    const k = pxPerCm(), a = anchor();
    const w = state.cm * k;
    const h = w * state.art.height / state.art.width;
    const cx = a.x + state.ox * k, cy = a.y + state.oy * k;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  /* ── Rendering ── */
  const artCanvas = document.createElement('canvas');
  const artCtx = artCanvas.getContext('2d', { willReadFrequently: true });

  function render(forExport = false) {
    if (!view) return;
    const { W, H, photo, map } = view;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(photo, 0, 0, W, H);

    const box = artBox();
    if (box) {
      // Area of the canvas the print can touch (plus a margin for bending)
      const pad = 6;
      const x0 = Math.max(0, Math.floor(box.x) - pad), y0 = Math.max(0, Math.floor(box.y) - pad);
      const x1 = Math.min(W, Math.ceil(box.x + box.w) + pad), y1 = Math.min(H, Math.ceil(box.y + box.h) + pad);
      const bw = x1 - x0, bh = y1 - y0;
      if (bw > 0 && bh > 0) {
        artCanvas.width = bw; artCanvas.height = bh;
        artCtx.clearRect(0, 0, bw, bh);
        artCtx.imageSmoothingQuality = 'high';
        artCtx.drawImage(state.art, box.x - x0, box.y - y0, box.w, box.h);
        const art = artCtx.getImageData(0, 0, bw, bh).data;
        const base = ctx.getImageData(x0, y0, bw, bh);
        const px = base.data;
        for (let y = 0; y < bh; y++) {
          const gy = y0 + y;
          for (let x = 0; x < bw; x++) {
            const gx = x0 + x;
            const mi = (gy * W + gx) * 4;
            const mask = map[mi + 1] / 255;
            if (mask === 0) continue;
            // Bend: shift the sample along the brightness slope of the fabric
            const l = gx > 0 ? map[mi - 2] : map[mi + 2], r = gx < W - 1 ? map[mi + 6] : map[mi + 2];
            const u = gy > 0 ? map[mi - W * 4 + 2] : map[mi + 2], d = gy < H - 1 ? map[mi + W * 4 + 2] : map[mi + 2];
            const sx = Math.round(x + (r - l) * BEND), sy = Math.round(y + (d - u) * BEND);
            if (sx < 0 || sy < 0 || sx >= bw || sy >= bh) continue;
            const ai = (sy * bw + sx) * 4;
            const a = art[ai + 3] / 255 * mask * 0.97;
            if (a === 0) continue;
            const shade = 1 + (map[mi] / 170 - 1) * SHADE_STRENGTH;
            const pi = (y * bw + x) * 4;
            px[pi]     = px[pi]     * (1 - a) + Math.min(255, art[ai]     * shade) * a;
            px[pi + 1] = px[pi + 1] * (1 - a) + Math.min(255, art[ai + 1] * shade) * a;
            px[pi + 2] = px[pi + 2] * (1 - a) + Math.min(255, art[ai + 2] * shade) * a;
          }
        }
        ctx.putImageData(base, x0, y0);
      }
      if (state.dragging && !forExport) {
        ctx.save();
        ctx.setLineDash([10, 8]); ctx.lineWidth = 3; ctx.strokeStyle = '#c9a96e';
        ctx.strokeRect(box.x, box.y, box.w, box.h);
        ctx.restore();
      }
    }

    if (forExport) {
      const st = STYLES[state.style];
      const text = `${st.name} (${st.code}) · ${state.colour.name} — mockup by Asha Garment Factory · ashagarmentfactory.co.in`;
      ctx.font = '600 20px Outfit, sans-serif';
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.fillRect(0, H - 46, Math.min(W, tw + 36), 46);
      ctx.fillStyle = 'rgba(15,28,46,0.85)';
      ctx.fillText(text, 18, H - 16, W - 36);
    }
  }

  /* ── Loading artwork ── */
  function setMsg(text, isError = false) {
    msg.textContent = text;
    msg.classList.toggle('error', isError);
  }

  function prepareArt() {
    if (!state.original) return;
    const img = state.original;
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * scale);
    c.height = Math.round(img.naturalHeight * scale);
    const cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(img, 0, 0, c.width, c.height);
    if (removeWhite.checked) {
      const data = cx.getImageData(0, 0, c.width, c.height);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const light = Math.min(px[i], px[i + 1], px[i + 2]);
        if (light > 240) px[i + 3] = 0;
        else if (light > 215) px[i + 3] = Math.round(px[i + 3] * (240 - light) / 25);
      }
      cx.putImageData(data, 0, 0);
    }
    state.art = trim(c);
  }

  // Crop away empty (transparent) margins so "22 cm wide" means the artwork itself
  function trim(c) {
    const { width: w, height: h } = c;
    const a = c.getContext('2d').getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (a[(y * w + x) * 4 + 3] > 12) {
          if (x < x0) x0 = x; if (x > x1) x1 = x;
          if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
      }
    }
    if (x1 < 0 || (x0 === 0 && y0 === 0 && x1 === w - 1 && y1 === h - 1)) return c;
    const out = document.createElement('canvas');
    out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(c, -x0, -y0);
    return out;
  }

  function loadFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg)$/.test(file.type)) {
      setMsg('Please choose a JPG or PNG file.', true);
      return;
    }
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      setMsg(`That file is over ${MAX_FILE_MB} MB — please use a smaller version.`, true);
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      state.original = img;
      state.fileName = file.name;
      removeWhite.checked = file.type === 'image/jpeg';
      prepareArt();
      applyPlacement(state.placement || 'centre');
      emptyNote.hidden = true;
      downloadBtn.disabled = useBtn.disabled = false;
      canvas.classList.add('has-art');
      const lowRes = Math.max(img.naturalWidth, img.naturalHeight) < 800;
      setMsg(`✓ ${file.name}` + (lowRes
        ? ' — looks good for a preview; for printing we\'ll need a higher-resolution file.'
        : ''));
      if (typeof track === 'function') track('tshirt_design_upload', { file_type: file.type });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setMsg('Sorry, that image could not be opened. Try saving it again as a PNG or JPG.', true);
    };
    img.src = url;
  }

  fileInput.addEventListener('change', () => loadFile(fileInput.files[0]));
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault(); drop.classList.add('over');
  }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => {
    e.preventDefault(); drop.classList.remove('over');
  }));
  drop.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));
  removeWhite.addEventListener('change', () => { prepareArt(); render(); });

  /* ── Style and colour ── */
  Object.entries(STYLES).forEach(([key, s]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.style = key;
    b.textContent = s.name.replace(' T-Shirt', '');
    b.setAttribute('role', 'radio');
    b.addEventListener('click', () => setStyle(key));
    styleWrap.appendChild(b);
  });

  function setStyle(key) {
    state.style = key;
    const s = STYLES[key];
    [...styleWrap.children].forEach(b => {
      const on = b.dataset.style === key;
      b.classList.toggle('active', on);
      b.setAttribute('aria-checked', on);
    });
    styleNote.textContent = `${s.code} · ${s.fabric}`;
    swatches.innerHTML = '';
    s.colours.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      b.style.setProperty('--swatch', c.second
        ? `linear-gradient(135deg, ${c.swatch} 0 55%, ${c.second} 55% 100%)` : c.swatch);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', c.name);
      b.title = c.name;
      b.addEventListener('click', () => setColour(c));
      swatches.appendChild(b);
    });
    // Keep the same colour when the new style has it
    const same = state.colour && s.colours.find(c => c.name === state.colour.name);
    setColour(same || s.colours[0]);
  }

  let loading = 0;
  async function setColour(c) {
    state.colour = c;
    [...swatches.children].forEach(el => {
      const on = el.title === c.name;
      el.classList.toggle('active', on);
      el.setAttribute('aria-checked', on);
    });
    const ticket = ++loading;
    canvas.classList.add('loading');
    try {
      const v = await loadColour(c);
      if (ticket !== loading) return;   // a newer choice arrived meanwhile
      view = v;
      if (state.placement) applyPlacement(state.placement); else render();
    } catch {
      setMsg('Sorry, that photo could not be loaded. Please try again.', true);
    } finally {
      if (ticket === loading) canvas.classList.remove('loading');
    }
  }

  /* ── Placement and size ── */
  function showSize() {
    sizeOut.textContent = `${state.cm} cm wide`;
  }

  // resetSize: a placement button was clicked, so use that placement's usual size
  function applyPlacement(key, resetSize = false) {
    const p = PLACEMENTS[key];
    state.placement = key;
    if (resetSize) state.cm = p.cm;
    const hCm = state.art ? state.cm * state.art.height / state.art.width : state.cm * 0.6;
    state.ox = p.ox;
    state.oy = p.below !== undefined ? p.below - STYLES[state.style].chestTop : hCm / 2;
    sizeInput.value = state.cm;
    placementBtns.forEach(b => b.classList.toggle('active', b.dataset.place === key));
    showSize();
    render();
  }

  placementBtns.forEach(b => b.addEventListener('click', () => applyPlacement(b.dataset.place, true)));
  sizeInput.addEventListener('input', () => {
    state.cm = +sizeInput.value;
    // Grow from the top edge for chest prints so the design doesn't creep up into the collar
    if (state.placement && state.placement !== 'left') applyPlacement(state.placement);
    else { showSize(); render(); }
  });

  /* ── Dragging (mouse, touch, pen) and arrow keys ── */
  const toCanvas = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * canvas.width / r.width, y: (e.clientY - r.top) * canvas.height / r.height };
  };
  let grab = null;

  const clampOffsets = () => {
    state.ox = Math.max(-30, Math.min(30, state.ox));
    state.oy = Math.max(-12, Math.min(60, state.oy));
  };
  const leavePreset = () => {
    state.placement = null;
    placementBtns.forEach(b => b.classList.remove('active'));
  };

  canvas.addEventListener('pointerdown', e => {
    const box = artBox();
    if (!box) return;
    const p = toCanvas(e);
    const pad = 30;
    if (p.x < box.x - pad || p.x > box.x + box.w + pad || p.y < box.y - pad || p.y > box.y + box.h + pad) return;
    grab = { x: p.x, y: p.y, ox: state.ox, oy: state.oy };
    state.dragging = true;
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
    render();
  });
  canvas.addEventListener('pointermove', e => {
    if (!grab) return;
    const p = toCanvas(e), k = pxPerCm();
    state.ox = grab.ox + (p.x - grab.x) / k;
    state.oy = grab.oy + (p.y - grab.y) / k;
    clampOffsets();
    render();
  });
  const endDrag = () => {
    if (!grab) return;
    grab = null;
    state.dragging = false;
    leavePreset();
    render();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', e => {
    const step = e.shiftKey ? 2 : 0.5;   // cm
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!state.art || !moves[e.key]) return;
    e.preventDefault();
    state.ox += moves[e.key][0];
    state.oy += moves[e.key][1];
    clampOffsets();
    leavePreset();
    render();
  });

  /* ── Download & quote ── */
  function describe() {
    const st = STYLES[state.style];
    const where = state.placement ? `on the ${PLACEMENTS[state.placement].label}` : 'in a custom position';
    return `${st.name} (${st.code}) in ${state.colour.name}, design ${where}, about ${state.cm} cm wide`;
  }

  downloadBtn.addEventListener('click', () => {
    render(true);
    canvas.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${state.colour.file}-mockup-asha-garment-factory.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      if (typeof track === 'function') {
        track('tshirt_mockup_download', { tee_style: state.style, tee_colour: state.colour.name });
      }
    }, 'image/png');
    render();
  });

  useBtn.addEventListener('click', () => {
    const product = $('product'), message = $('message');
    if (product) product.value = 'T-Shirts & Polos';
    if (message) {
      const line = `T-shirt designer: ${describe()} (artwork: ${state.fileName}). ` +
        'I will email/WhatsApp the mockup and artwork file.';
      const rest = message.value.replace(/^T-shirt designer:.*\n*/, '');
      message.value = rest ? `${line}\n\n${rest}` : line;
    }
    $('quote').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => $('name') && $('name').focus({ preventScroll: true }), 600);
  });

  showSize();
  setStyle('regular');
  if (document.fonts) document.fonts.ready.then(() => render());
})();
