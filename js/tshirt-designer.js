/* =============================================
   ASHA GARMENT FACTORY — T-shirt designer
   Pick one of our ready men's basics (the same styles sold at
   shopforasha.com), upload a JPG/PNG and preview it on the tee.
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
  const styleWrap = $('styles'), swatches = $('swatches');
  const basicCard = $('basic-card'), basicImg = $('basic-img'), basicName = $('basic-name'), basicLink = $('basic-link');
  const placementBtns = [...document.querySelectorAll('#placement button')];

  const SHOP = 'https://www.shopforasha.com/products/';

  /*
   * Our ready men's basics. Colours were sampled from the product photos on
   * shopforasha.com; `img` is a small photo in /Images/basics/.
   */
  const STYLES = {
    box: {
      name: 'Box Fit Tee', shape: 'box',
      note: 'Structured, boxy cut with dropped shoulders and a shorter length.',
      colours: [
        ['Black', '#1b1b1c', 'box-black', 'over-sized-fit-t-shirt'],
        ['Pearl White', '#f5f0ee', 'box-pearl-white', 'black-over-sized-fit-t-shirt-copy'],
        ['Dark Grey', '#433e40', 'box-dark-grey', 'chocolate-sauce-brown-over-sized-fit-t-shirt'],
        ['Navy', '#242538', 'box-navy', 'navy-blue-over-sized-fit-t-shirt'],
        ['Rain Forest Green', '#25393a', 'box-rain-forest-green', 'rain-forest-green-over-sized-fit-t-shirt'],
        ['Sage Green', '#aeb4a4', 'box-sage-green', 'sage-green-over-sized-fit-t-shirt'],
        ['Peachy Pink', '#deb3b7', 'box-peachy-pink', 'peachy-pink-over-sized-fit-t-shirt'],
        ['Finch Blue', '#94b0d8', 'box-finch-blue', 'crown-blue-over-sized-fit-t-shirt-copy'],
      ],
    },
    relaxed: {
      name: 'Relaxed Fit Tee', shape: 'relaxed',
      note: 'Crew neck in 100% cotton single jersey — not too loose, not too tight.',
      colours: [
        ['Black', '#1b1b1c', 'relaxed-black', 'crew-neck-regular-fit-t-shirt'],
        ['Pearl White', '#f5f0ee', 'relaxed-pearl-white', 'black-crew-neck-regular-fit-t-shirt-copy'],
        ['Dark Grey', '#3f3b3c', 'relaxed-dark-grey', 'sage-green-crew-neck-regular-fit-t-shirt-copy'],
        ['Navy', '#20233a', 'relaxed-navy', 'navy-crew-neck-regular-fit-t-shirt'],
        ['Burgundy', '#4a262b', 'relaxed-burgundy', 'chocolate-sauce-brown-crew-neck-regular-fit-t-shirt'],
        ['Rain Forest Green', '#25393a', 'relaxed-rain-forest-green', 'rain-forest-green-crew-neck-regular-fit-t-shirt'],
        ['Sage Green', '#b4b9a9', 'relaxed-sage-green', 'sage-green-crew-neck-regular-fit-t-shirt'],
        ['Peachy Pink', '#ddb0b5', 'relaxed-peachy-pink', 'peachy-pink-crew-neck-regular-fit-t-shirt'],
        ['Blue Finch', '#95b1d9', 'relaxed-blue-finch', 'crown-blue-crew-neck-regular-fit-t-shirt-copy'],
      ],
    },
    henley: {
      name: "Men's Henley Tee", shape: 'relaxed', henley: true,
      note: 'Buttoned placket neckline. Navy and Brown are full sleeve; Grey is half sleeve.',
      colours: [
        ['Navy', '#1c2030', 'henley-navy', 'mens-henley-tee-navy', { sleeve: 'long', button: '#d9d0bf' }],
        ['Brown', '#542f1c', 'henley-brown', 'mens-henley-tee-brown', { sleeve: 'long', button: '#d9d0bf' }],
        ['Grey', '#645e60', 'henley-grey', 'mens-half-sleeve-henley-tee-grey', { button: '#2f2b2c' }],
      ],
    },
    ringer: {
      name: 'Ringer Tee', shape: 'relaxed',
      note: 'Relaxed fit with contrast striped rib at the neck and sleeves.',
      colours: [
        ['Navy', '#1e2137', 'ringer-navy', 'the-ringer-tee-navy', { trim: '#ece9e2' }],
        ['Green', '#1d3029', 'ringer-green', 'relaxed-fit-ringer-tee-green', { trim: '#ece9e2' }],
      ],
    },
    raglan: {
      name: 'Raglan Sleeve Tee', shape: 'relaxed', raglan: true,
      note: 'White body with contrast raglan sleeves running up to the collar.',
      colours: [
        ['White & Brown', '#efedf0', 'raglan-white-brown', 'mens-raglan-sleeve-tee-white-and-brown', { sleeves: '#563628' }],
        ['White & Green', '#efedf0', 'raglan-white-green', 'mens-raglan-sleeve-tee-white-and-green', { sleeves: '#26322a' }],
      ],
    },
  };

  /* ── Garment outlines (1000 × 1100 canvas) ── */
  const SHAPES = {
    relaxed: {
      neck: [385, 615, 95, 90],
      short: 'M385 95 C430 185 570 185 615 95 L760 130 L955 360 L840 445 L775 370 ' +
        'C780 600 785 820 792 1030 Q500 1058 208 1030 C215 820 220 600 225 370 L160 445 L45 360 L240 130 Z',
      long: 'M385 95 C430 185 570 185 615 95 L760 130 C850 300 930 600 975 900 L870 925 ' +
        'C840 700 800 520 775 400 C780 600 785 820 792 1030 Q500 1058 208 1030 C215 820 220 600 225 400 ' +
        'C200 520 160 700 130 925 L25 900 C70 600 150 300 240 130 Z',
      shoulderSeam: 'M240 130 C250 210 240 300 225 370',
      shortHem: [[45, 360], [160, 445]],
      longHem: [[25, 900], [130, 925]],
      hem: 'M212 996 Q500 1024 788 996',
      raglanSeam: 'M385 95 C330 200 270 300 225 370',
      raglanLong: 'M385 95 C330 200 270 300 225 400',
      place: { centre: [500, 420], left: [625, 330], full: [500, 560] },
    },
    box: {
      neck: [395, 605, 110, 85],
      short: 'M395 110 C440 195 560 195 605 110 L825 160 L978 440 L852 505 L815 465 L815 968 ' +
        'L185 968 L185 465 L148 505 L22 440 L175 160 Z',
      shoulderSeam: 'M182 172 C195 260 192 380 185 465',
      shortHem: [[22, 440], [148, 505]],
      hem: 'M185 935 L815 935',
      place: { centre: [500, 430], left: [635, 340], full: [500, 560] },
    },
  };
  const mirror = d => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => `${1000 - x} ${y}`);

  // Print area: 400 px ≈ 36 cm on an adult size M tee.
  const MAX_PRINT_W = 400;
  const CM_PER_PX = 0.09;
  const PLACEMENTS = {
    centre: { label: 'centre chest', size: 55 },
    left:   { label: 'left chest',   size: 22 },
    full:   { label: 'full front',   size: 92 },
  };
  const MAX_FILE_MB = 20;
  const MAX_DIM = 1600;

  const state = {
    style: 'box', colour: STYLES.box.colours[0], original: null, art: null,
    x: 500, y: 430, size: 55, placement: 'centre', dragging: false, fileName: '',
  };

  const isDark = hex => {
    const n = parseInt(hex.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) < 140;
  };
  const stroke = (path, style, width) => {
    ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke(path);
  };
  const P = d => new Path2D(d);

  function currentShape() {
    const style = STYLES[state.style];
    const shape = SHAPES[style.shape];
    const opts = state.colour[4] || {};
    const long = opts.sleeve === 'long' && shape.long;
    return { style, shape, opts, long };
  }

  // Placement centre, nudged down on a Henley so the print clears the placket
  function placeFor(key) {
    const { style, shape } = currentShape();
    const [x, y] = shape.place[key];
    if (style.henley && key !== 'left') return [x, y + (key === 'centre' ? 90 : 40)];
    return [x, y];
  }

  function artBox() {
    if (!state.art) return null;
    const w = MAX_PRINT_W * state.size / 100;
    const h = w * state.art.height / state.art.width;
    return { x: state.x - w / 2, y: state.y - h / 2, w, h };
  }

  // A band across a sleeve end: hem edge a→b, pushed `depth` px up the sleeve
  function sleeveBand([a, b], depth, toward) {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    let dx = toward[0] - mx, dy = toward[1] - my;
    const len = Math.hypot(dx, dy); dx = dx / len * depth; dy = dy / len * depth;
    return `M${a[0]} ${a[1]} L${b[0]} ${b[1]} L${b[0] + dx} ${b[1] + dy} L${a[0] + dx} ${a[1] + dy} Z`;
  }

  function render(forExport = false) {
    const { style, shape, opts, long } = currentShape();
    const colour = state.colour[1];
    const dark = isDark(colour);
    const seam = dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
    const bodyD = long ? shape.long : shape.short;
    const body = P(bodyD);
    const [nl, nr, ny, nd] = shape.neck;
    const neckFront = `M${nl} ${ny} C${nl + 45} ${ny + nd} ${nr - 45} ${ny + nd} ${nr} ${ny}`;
    const neckBack = P(`M${nl} ${ny} Q500 ${ny + 37} ${nr} ${ny} C${nr - 45} ${ny + nd} ${nl + 45} ${ny + nd} ${nl} ${ny} Z`);
    const hemPair = long ? shape.longHem : shape.shortHem;
    const shoulderTop = [240, 130];

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#f7f5f0';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.18)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18;
    ctx.fillStyle = colour; ctx.fill(body);
    ctx.restore();

    ctx.save();
    ctx.clip(body);

    // Raglan: contrast sleeves running from underarm to the collar
    if (style.raglan) {
      // Everything outside the raglan seam on each side is sleeve
      const seamD = long ? shape.raglanLong : shape.raglanSeam;
      const sleeve = `${seamD} L0 1100 L0 0 L${nl} 0 Z`;
      ctx.fillStyle = opts.sleeves;
      ctx.fill(P(sleeve)); ctx.fill(P(mirror(sleeve)));
    }

    // Ringer: rib bands at the sleeve ends — trim, body-colour stripe, trim
    if (opts.trim) {
      [hemPair, hemPair.map(([x, y]) => [1000 - x, y])].forEach((pair, i) => {
        const toward = i ? [760, 130] : shoulderTop;
        [[34, opts.trim], [22, colour], [14, opts.trim]].forEach(([depth, fill]) => {
          ctx.fillStyle = fill; ctx.fill(P(sleeveBand(pair, depth, toward)));
        });
      });
    }

    // Design
    const box = artBox();
    if (box) ctx.drawImage(state.art, box.x, box.y, box.w, box.h);

    // Fabric shading
    const side = ctx.createLinearGradient(190, 0, 810, 0);
    const edge = `rgba(0,0,0,${dark ? 0.16 : 0.08})`;
    side.addColorStop(0, edge);
    side.addColorStop(0.18, 'rgba(0,0,0,0)');
    side.addColorStop(0.82, 'rgba(0,0,0,0)');
    side.addColorStop(1, edge);
    ctx.fillStyle = side; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(470, 430, 40, 500, 520, 520);
    glow.addColorStop(0, dark ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.18)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    // Seams and hems
    if (style.raglan) {
      const seamD = long ? shape.raglanLong : shape.raglanSeam;
      stroke(P(seamD), 'rgba(0,0,0,0.18)', 3);
      stroke(P(mirror(seamD)), 'rgba(0,0,0,0.18)', 3);
    } else {
      const s = long ? shape.shoulderSeam.replace('225 370', '225 400') : shape.shoulderSeam;
      stroke(P(s), seam, 3);
      stroke(P(mirror(s)), seam, 3);
    }
    if (!opts.trim) {
      [hemPair, hemPair.map(([x, y]) => [1000 - x, y])].forEach((pair, i) => {
        const band = sleeveBand(pair, long ? 40 : 26, i ? [760, 130] : shoulderTop);
        const pts = band.match(/-?\d+(\.\d+)?/g).map(Number);
        const sleeveSeam = dark || style.raglan ? 'rgba(255,255,255,0.14)' : seam;
        stroke(P(`M${pts[6]} ${pts[7]} L${pts[4]} ${pts[5]}`), long ? 'rgba(0,0,0,0.22)' : sleeveSeam, 3);
      });
    }
    stroke(P(shape.hem), seam, 3);
    ctx.restore();

    // Collar
    const rib = opts.trim || colour;
    ctx.fillStyle = colour; ctx.fill(neckBack);
    ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fill(neckBack);
    stroke(P(neckFront), rib, 22);
    if (opts.trim) stroke(P(neckFront), colour, 5);
    else stroke(P(neckFront), dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)', 22);
    stroke(P(`M${nl + 9} ${ny + 15} C${nl + 52} ${ny + nd + 7} ${nr - 52} ${ny + nd + 7} ${nr - 9} ${ny + 15}`), seam, 2.5);

    // Henley placket and buttons
    if (style.henley) {
      const top = ny + nd * 0.75 + 4, bottom = top + 175;
      ctx.fillStyle = colour; ctx.fillRect(478, top, 44, bottom - top);
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(478, top, 44, bottom - top);
      stroke(P(`M478 ${top} L478 ${bottom} L522 ${bottom} L522 ${top}`), seam, 2.5);
      [top + 35, top + 85, top + 135].forEach(y => {
        ctx.beginPath(); ctx.arc(500, y, 10, 0, Math.PI * 2);
        ctx.fillStyle = opts.button; ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        [[-3, -3], [3, -3], [-3, 3], [3, 3]].forEach(([dx, dy]) => {
          ctx.beginPath(); ctx.arc(500 + dx, y + dy, 1.6, 0, Math.PI * 2); ctx.fill();
        });
      });
    }

    if (box && state.dragging && !forExport) {
      ctx.save();
      ctx.setLineDash([10, 8]);
      stroke(P(`M${box.x} ${box.y}h${box.w}v${box.h}h${-box.w}Z`), '#c9a96e', 3);
      ctx.restore();
    }

    if (forExport) {
      ctx.fillStyle = 'rgba(15,28,46,0.55)';
      ctx.font = '600 22px Outfit, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${style.name} · ${state.colour[0]}`, 30, H - 26);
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
    b.textContent = s.name;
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
    $('style-note').textContent = s.note;
    swatches.innerHTML = '';
    s.colours.forEach(c => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch';
      const second = c[4] && (c[4].sleeves || c[4].trim);
      b.style.setProperty('--swatch', second
        ? `linear-gradient(135deg, ${c[1]} 0 55%, ${second} 55% 100%)` : c[1]);
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', c[0]);
      b.title = c[0];
      b.addEventListener('click', () => setColour(c));
      swatches.appendChild(b);
    });
    // Keep the same colour name when switching style, if this style has it
    setColour(s.colours.find(c => c[0] === state.colour[0]) || s.colours[0]);
  }

  function setColour(c) {
    state.colour = c;
    [...swatches.children].forEach(el => {
      const on = el.title === c[0];
      el.classList.toggle('active', on);
      el.setAttribute('aria-checked', on);
    });
    const s = STYLES[state.style];
    basicImg.src = `/Images/basics/${c[2]}.webp`;
    basicImg.alt = `${s.name} in ${c[0]} from Shop for Asha`;
    basicName.textContent = `${s.name} — ${c[0]}`;
    basicLink.href = SHOP + c[3];
    basicCard.hidden = false;
    // Henley sleeves differ by colour, so placement can shift
    if (state.placement) applyPlacement(state.placement); else render();
  }

  /* ── Placement and size ── */
  function showSize() {
    const cm = Math.round(MAX_PRINT_W * state.size / 100 * CM_PER_PX);
    sizeOut.textContent = `${state.size}% · ≈ ${cm} cm`;
  }

  // resetSize: a placement button was clicked, so use that placement's usual size
  function applyPlacement(key, resetSize = false) {
    state.placement = key;
    [state.x, state.y] = placeFor(key);
    if (resetSize) state.size = PLACEMENTS[key].size;
    sizeInput.value = state.size;
    placementBtns.forEach(b => b.classList.toggle('active', b.dataset.place === key));
    showSize();
    render();
  }

  placementBtns.forEach(b => b.addEventListener('click', () => applyPlacement(b.dataset.place, true)));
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
    state.placement = null;
    placementBtns.forEach(b => b.classList.remove('active'));
    render();
  });

  /* ── Download & quote ── */
  function describe() {
    const cm = Math.round(MAX_PRINT_W * state.size / 100 * CM_PER_PX);
    const where = state.placement ? `on the ${PLACEMENTS[state.placement].label}` : 'in a custom position';
    return `${STYLES[state.style].name} in ${state.colour[0]}, design ${where}, about ${cm} cm wide`;
  }

  downloadBtn.addEventListener('click', () => {
    render(true);
    canvas.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${state.style}-tee-mockup-asha-garment-factory.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      if (typeof track === 'function') {
        track('tshirt_mockup_download', { tee_style: state.style, tee_colour: state.colour[0] });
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

  setStyle('box');
  if (document.fonts) document.fonts.ready.then(() => render());
})();
