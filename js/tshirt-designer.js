/* =============================================
   ASHA GARMENT FACTORY — T-shirt designer
   Upload a JPG/PNG and preview it on a t-shirt.
   Everything runs in the browser; the file is never uploaded.
   ============================================= */
(() => {
  const canvas = document.getElementById('tee-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;

  const $ = id => document.getElementById(id);
  const fileInput = $('design-file'), drop = $('designer-drop'), msg = $('designer-msg');
  const removeWhite = $('remove-white'), sizeInput = $('design-size'), sizeOut = $('design-size-out');
  const emptyNote = $('designer-empty'), downloadBtn = $('download-mockup'), useBtn = $('use-design');
  const placementBtns = [...document.querySelectorAll('#placement button')];

  const COLOURS = [
    ['White', '#f4f4f2'], ['Black', '#1c1c1e'], ['Navy', '#1d2a44'], ['Heather Grey', '#a7a9ac'],
    ['Maroon', '#6b1f2e'], ['Bottle Green', '#1f4a36'], ['Royal Blue', '#2850a8'], ['Mustard', '#d9a531'],
    ['Sand', '#d8c7a5'], ['Red', '#b3242c'],
  ];

  // Print area (canvas px). 400 px ≈ 36 cm on an adult size M tee.
  const MAX_PRINT_W = 400;
  const CM_PER_PX = 0.09;
  const PLACEMENTS = {
    centre: { label: 'centre chest', x: 500, y: 420, size: 55 },
    left:   { label: 'left chest',   x: 625, y: 330, size: 22 },
    full:   { label: 'full front',   x: 500, y: 540, size: 92 },
  };
  const MAX_FILE_MB = 20;
  const MAX_DIM = 1600; // downscale large artwork for speed

  const state = {
    colour: COLOURS[0], original: null, art: null,
    x: 500, y: 420, size: 55, placement: 'centre', dragging: false, fileName: '',
  };

  /* ── T-shirt shape ── */
  const tee = new Path2D(
    'M385 95 C430 185 570 185 615 95 L760 130 L955 360 L840 445 L775 370 ' +
    'C780 600 785 820 792 1030 Q500 1058 208 1030 C215 820 220 600 225 370 ' +
    'L160 445 L45 360 L240 130 Z');
  const insideCollar = new Path2D('M385 95 Q500 132 615 95 C570 185 430 185 385 95 Z');
  const neckRib = new Path2D('M385 95 C430 185 570 185 615 95');

  const isDark = hex => {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 140;
  };

  function stroke(path, style, width) {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke(path);
  }

  function artBox() {
    if (!state.art) return null;
    const w = MAX_PRINT_W * state.size / 100;
    const h = w * state.art.height / state.art.width;
    return { x: state.x - w / 2, y: state.y - h / 2, w, h };
  }

  function render(forExport = false) {
    const colour = state.colour[1];
    const dark = isDark(colour);

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f7f5f0';
    ctx.fillRect(0, 0, W, H);

    // Soft drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    ctx.fillStyle = colour; ctx.fill(tee);
    ctx.restore();

    ctx.save();
    ctx.clip(tee);

    // Design
    const box = artBox();
    if (box) ctx.drawImage(state.art, box.x, box.y, box.w, box.h);

    // Fabric shading over shirt and print so the design sits "in" the cloth
    const side = ctx.createLinearGradient(208, 0, 792, 0);
    side.addColorStop(0, 'rgba(0,0,0,0.16)');
    side.addColorStop(0.18, 'rgba(0,0,0,0)');
    side.addColorStop(0.82, 'rgba(0,0,0,0)');
    side.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = side; ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(470, 430, 40, 500, 520, 520);
    glow.addColorStop(0, dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.18)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    // Seams and hems
    const seam = dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
    stroke(new Path2D('M240 130 C250 210 240 300 225 370'), seam, 3);
    stroke(new Path2D('M760 130 C750 210 760 300 775 370'), seam, 3);
    stroke(new Path2D('M72 382 L172 455'), seam, 3);
    stroke(new Path2D('M928 382 L828 455'), seam, 3);
    stroke(new Path2D('M212 996 Q500 1024 788 996'), seam, 3);
    ctx.restore();

    // Inside of the collar and the neck rib
    ctx.fillStyle = colour; ctx.fill(insideCollar);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill(insideCollar);
    stroke(neckRib, colour, 22);
    stroke(neckRib, dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)', 22);
    stroke(new Path2D('M394 110 C437 192 563 192 606 110'), seam, 2.5);

    // Print-area guide while dragging
    if (box && state.dragging && !forExport) {
      ctx.save();
      ctx.setLineDash([10, 8]);
      stroke(new Path2D(`M${box.x} ${box.y}h${box.w}v${box.h}h${-box.w}Z`), '#c9a96e', 3);
      ctx.restore();
    }

    if (forExport) {
      ctx.fillStyle = 'rgba(15,28,46,0.55)';
      ctx.font = '600 22px Outfit, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('Mockup · Asha Garment Factory · ashagarmentfactory.co.in', W - 30, H - 26);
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
    const cx = c.getContext('2d');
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
    state.art = c;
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
      // JPGs can't be transparent, so offer white removal by default
      removeWhite.checked = file.type === 'image/jpeg';
      prepareArt();
      applyPlacement(state.placement);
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

  /* ── Colour ── */
  const swatches = $('swatches');
  COLOURS.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.setProperty('--swatch', c[1]);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', c[0]);
    b.title = c[0];
    b.addEventListener('click', () => setColour(c));
    swatches.appendChild(b);
  });
  const custom = document.createElement('label');
  custom.className = 'swatch swatch-custom';
  custom.title = 'Custom colour';
  custom.innerHTML = '<input type="color" value="#7a5c9e" aria-label="Custom colour" />';
  custom.querySelector('input').addEventListener('input', e => setColour(['Custom ' + e.target.value, e.target.value]));
  swatches.appendChild(custom);

  function setColour(c) {
    state.colour = c;
    [...swatches.children].forEach(el => {
      const on = el.title === c[0] || (el.classList.contains('swatch-custom') && c[0].startsWith('Custom'));
      el.classList.toggle('active', on);
      if (el.tagName === 'BUTTON') el.setAttribute('aria-checked', on);
    });
    render();
  }

  /* ── Placement and size ── */
  function showSize() {
    const cm = Math.round(MAX_PRINT_W * state.size / 100 * CM_PER_PX);
    sizeOut.textContent = `${state.size}% · ≈ ${cm} cm`;
  }

  function applyPlacement(key) {
    const p = PLACEMENTS[key];
    state.placement = key;
    state.x = p.x; state.y = p.y; state.size = p.size;
    sizeInput.value = p.size;
    placementBtns.forEach(b => b.classList.toggle('active', b.dataset.place === key));
    showSize();
    render();
  }

  placementBtns.forEach(b => b.addEventListener('click', () => applyPlacement(b.dataset.place)));
  sizeInput.addEventListener('input', () => {
    state.size = +sizeInput.value;
    showSize();
    render();
  });

  /* ── Dragging (mouse, touch, pen) and arrow keys ── */
  const toCanvas = e => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  };
  let grab = null;

  canvas.addEventListener('pointerdown', e => {
    const box = artBox();
    if (!box) return;
    const p = toCanvas(e);
    const pad = 30;
    if (p.x < box.x - pad || p.x > box.x + box.w + pad || p.y < box.y - pad || p.y > box.y + box.h + pad) return;
    grab = { dx: p.x - state.x, dy: p.y - state.y };
    state.dragging = true;
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
    render();
  });
  canvas.addEventListener('pointermove', e => {
    if (!grab) return;
    const p = toCanvas(e);
    state.x = Math.max(150, Math.min(850, p.x - grab.dx));
    state.y = Math.max(150, Math.min(1000, p.y - grab.dy));
    render();
  });
  const endDrag = () => {
    if (!grab) return;
    grab = null;
    state.dragging = false;
    state.placement = null;
    placementBtns.forEach(b => b.classList.remove('active'));
    render();
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', e => {
    const step = e.shiftKey ? 20 : 5;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!state.art || !moves[e.key]) return;
    e.preventDefault();
    state.x += moves[e.key][0];
    state.y += moves[e.key][1];
    render();
  });

  /* ── Download & quote ── */
  function describe() {
    const cm = Math.round(MAX_PRINT_W * state.size / 100 * CM_PER_PX);
    const where = state.placement && PLACEMENTS[state.placement]
      ? `on the ${PLACEMENTS[state.placement].label}` : 'in a custom position';
    return `${state.colour[0]} t-shirt, design ${where}, about ${cm} cm wide`;
  }

  downloadBtn.addEventListener('click', () => {
    render(true);
    canvas.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'tshirt-mockup-asha-garment-factory.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      if (typeof track === 'function') track('tshirt_mockup_download', { tee_colour: state.colour[0] });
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

  setColour(COLOURS[0]);
  showSize();
  // Redraw once Outfit has loaded so the export label uses it
  if (document.fonts) document.fonts.ready.then(() => render());
})();
