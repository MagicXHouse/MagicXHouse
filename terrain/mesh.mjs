// Columns are Sunday-starting weeks. Only interpolated vertices use seeded noise.
// Each day's exact height is proportional to sqrt(contributions).
export function createRange(records) {
  const dayMS = 86400000;
  const first = Date.parse(records[0].date);
  const N = records.length;
  // Sunday is the first row. Pad the last partial week only for the surface.
  const W = Math.ceil(N / 7);
  const max = Math.max(...records.map((r) => r.count));
  const high = records.findIndex((r) => r.count === max);
  const sum = records.reduce((n, r) => n + r.count, 0);
  const active = records.filter((r) => r.count).length;
  const months = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
  const label = (i) => new Date(first + i * dayMS).toISOString().slice(0, 10);

  const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
  const fixed = (x) => Math.round(x * 10) / 10;
  const pt = (p) => fixed(p.u) + ',' + fixed(p.v);
  const mix = (a, b, t) => a.map((c, j) => c + (b[j] - c) * clamp(t, 0, 1));
  const hex = (a) =>
    '#' + a.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  let seed = 13579;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const H = 4.59 * Math.max(1, W / 22);
  const stars = Array.from(
    { length: 155 },
    () =>
      '<circle cx="' +
      Math.round(random() * 1120) +
      '" cy="' +
      Math.round(random() * 298) +
      '" r="' +
      fixed(0.4 + random() * 0.95) +
      '" opacity="' +
      fixed(0.16 + 0.52 * random()) +
      '"/>',
  ).join('');
  const verts = [],
    faces = [],
    days = [];
  function vertex(x, z, h, index = -1) {
    const p = { x: x - (W - 1) / 2, z: (z - 3) * 0.94, y: h * H, h, index };
    verts.push(p);
    if (index >= 0) days[index] = p;
    return p;
  }
  const mat = [];
  for (let w = -1; w <= W; w++) {
    const column = [];
    for (let d = -1; d <= 7; d++) {
      let i = w * 7 + d;
      if (w < 0 || w >= W || d < 0 || d > 6 || i >= N) i = -1;
      column.push(vertex(w, d, i < 0 || !max ? 0 : Math.sqrt(records[i].count / max), i));
    }
    mat.push(column);
  }
  const shades = [
    [9, 40, 65],
    [17, 84, 111],
    [19, 164, 165],
    [91, 217, 198],
    [175, 242, 208],
  ];
  const sun = [
    [15, 43, 79],
    [47, 77, 140],
    [97, 105, 181],
    [206, 122, 144],
    [255, 179, 124],
    [255, 241, 187],
  ];
  function ramp(seq, t) {
    const f = clamp(t, 0, 0.999) * (seq.length - 1),
      i = Math.floor(f);
    return mix(seq[i], seq[i + 1], f - i);
  }
  function face(a, b, c) {
    if (Math.min(a.h, b.h, c.h) === 0 && Math.max(a.h, b.h, c.h) === 0) return triangle(a, b, c);
    const r = 0.23 + random() * 0.2,
      s = 0.22 + random() * 0.19,
      t = 1 - r - s;
    let h = r * a.h + s * b.h + t * c.h;
    h = clamp(h * (0.79 + 0.45 * random()), Math.min(a.h, b.h, c.h), Math.max(a.h, b.h, c.h));
    const p = vertex(
      r * a.x + s * b.x + t * c.x + (W - 1) / 2,
      (r * a.z + s * b.z + t * c.z) / 0.94 + 3,
      h,
    );
    triangle(a, b, p);
    triangle(b, c, p);
    triangle(c, a, p);
  }
  function triangle(a, b, c) {
    const m = (a.h + b.h + c.h) / 3,
      peak = Math.max(a.h, b.h, c.h);
    const e = [b.x - a.x, b.y - a.y, b.z - a.z],
      f = [c.x - a.x, c.y - a.y, c.z - a.z];
    const nx = e[1] * f[2] - e[2] * f[1],
      ny = e[2] * f[0] - e[0] * f[2],
      nz = e[0] * f[1] - e[1] * f[0];
    const len = Math.hypot(nx, ny, nz) || 1;
    const light = ((nx * 0.68 + ny * 0.51 - nz * 0.52) / len) * Math.sign(ny || 1);
    const lum = clamp(0.45 + 0.5 * light + (random() - 0.5) * 0.19, 0, 1);
    let tone = mix(
      ramp(shades, 0.03 + 0.89 * m + 0.4 * lum),
      ramp(sun, 0.06 + 0.88 * m + 0.48 * lum),
      clamp((m - 0.28) * 2.9, 0, 1),
    );
    tone = mix([9, 30, 67], tone, 0.28 + 0.81 * lum);
    if (peak > 0.69 && light > 0.13) tone = mix(tone, ramp(sun, m + 0.3 * lum + 0.07), 0.76);
    if (m > 0.52)
      tone = mix(tone, lum > 0.57 ? [255, 202, 136] : [193, 102, 137], clamp((m - 0.52) * 3, 0, 0.76));
    if (peak > 0.92) tone = mix(tone, lum > 0.47 ? [255, 219, 159] : [250, 129, 108], 0.78);
    if (peak === 0) tone = mix([10, 32, 59], [15, 53, 77], (a.z + 5) / 11);
    faces.push({
      a,
      b,
      c,
      paint: hex(tone),
      dark: hex(mix([6, 23, 48], [19, 69, 99], m * 0.78 + lum * 0.16)),
      wire: hex(mix([36, 101, 130], [140, 249, 217], m + 0.18)),
      peak,
    });
  }
  for (let x = 0; x < mat.length - 1; x++)
    for (let z = 0; z < 8; z++) {
      const a = mat[x][z],
        b = mat[x + 1][z],
        c = mat[x + 1][z + 1],
        d = mat[x][z + 1],
        corners = [a, b, c, d];
      const summit = Math.max(...corners.map((v) => v.h));
      if (summit === 0) {
        face(a, b, c);
        face(a, c, d);
        continue;
      }
      const dx = 0.33 + 0.34 * random(),
        dz = 0.33 + 0.34 * random();
      const q = (a.h * (1 - dx) + b.h * dx) * (1 - dz) + (d.h * (1 - dx) + c.h * dx) * dz;
      const middle = vertex(
        x - 1 + dx,
        z - 1 + dz,
        Math.min(summit * 0.97, q * 0.83 + summit * (0.13 + 0.29 * random())),
      );
      face(a, b, middle);
      face(b, c, middle);
      face(c, d, middle);
      face(d, a, middle);
    }
  // Both the profile image and the rotatable view use the same projection.
  function render(opts = {}) {
    const { yaw = -11, pitch = 24, mode = 'rock', focus = high, home = true, animated = false } = opts;
    const sin = Math.sin((yaw * Math.PI) / 180),
      cos = Math.cos((yaw * Math.PI) / 180);
    const sp = Math.sin((pitch * Math.PI) / 180),
      cp = Math.cos((pitch * Math.PI) / 180);
    const raw = (x, y, z) => ({
      x,
      y,
      z,
      u: x * cos - z * sin,
      v: (x * sin + z * cos) * sp - y * cp,
      k: x * sin + z * cos,
    });
    for (const a of verts) Object.assign(a, raw(a.x, a.y, a.z));
    const maxU = Math.max(...verts.map((a) => a.u));
    const maxV = Math.max(...verts.map((a) => a.v));
    const minV = Math.min(...verts.map((a) => a.v));
    const scale = Math.min(508 / maxU, 313 / (maxV - minV + 0.22));
    const yOff = 389 - maxV * scale;
    const project = (p) => {
      p.u = 560 + scale * p.u;
      p.v = yOff + scale * p.v;
      return p;
    };
    for (const a of verts) project(a);
    const at = (x, y, z) => project(raw(x, y, z));
    let out = [];
    const push = (s) => out.push(s);
    const peak = days[high],
      sel = days[focus];
    const skyX = fixed(peak.u - 80),
      skyY = fixed(peak.v + 23);

    const facesPainted = [],
      rim = [];
    for (const f of faces) f.depth = f.a.k + f.b.k + f.c.k;
    const strokes = mode === 'wire';
    const order = faces.slice().sort((a, b) => a.depth - b.depth);
    const boundary = [mat[0], mat[mat.length - 1], mat.map((c) => c[0]), mat.map((c) => c[8])];
    if (opts.canvas) {
      drawTerrain(opts.canvas, order, days, opts, at, cos, sin, boundary);
      return { points: days.map((d) => [d.u, d.v]) };
    }
    for (const f of order) {
      const { a, b, c } = f;
      const path = 'M' + pt(a) + 'L' + pt(b) + ' ' + pt(c) + 'Z';
      const shade = strokes ? f.dark : f.paint;
      facesPainted.push(
        '<path d="' +
          path +
          '" fill="' +
          shade +
          '" stroke="' +
          (strokes ? f.wire : shade) +
          '" stroke-width="' +
          (strokes ? 1 : 1.05) +
          '"/>',
      );
      if (!strokes) {
        if (!f.peak)
          facesPainted.push(
            '<path d="M' +
              pt(a) +
              'L' +
              pt(b) +
              ' ' +
              pt(c) +
              '" fill="none" stroke="#396180" stroke-width=".7"/>',
          );
        else {
          facesPainted.push(
            '<path d="' +
              path +
              '" fill="none" stroke="#a8efe8" stroke-opacity=".11" stroke-width=".65"/>',
          );
          for (const y of [0.17, 0.33, 0.5, 0.67, 0.84]) {
            const cuts = [];
            for (const [p, q] of [
              [a, b],
              [b, c],
              [c, a],
            ]) {
              if (p.h < y !== q.h < y) {
                const t = (y - p.h) / (q.h - p.h);
                cuts.push(pt({ u: p.u + (q.u - p.u) * t, v: p.v + (q.v - p.v) * t }));
              }
            }
            if (cuts.length === 2)
              facesPainted.push(
                '<path d="M' +
                  cuts.join('L') +
                  '" fill="none" stroke="#e2ffeb" stroke-opacity=".34" stroke-width=".8"/>',
              );
          }
        }
      }
    }
    for (const edge of boundary) {
      const back = edge.reduce((m, p) => m + p.k, 0) < 0;
      if (back) continue;
      const first = edge[0],
        last = edge.at(-1);
      const a = pt(first),
        b = pt(last),
        c = pt(at(last.x, -0.24, last.z)),
        d = pt(at(first.x, -0.24, first.z));
      rim.push(
        '<path d="M' +
          a +
          'L' +
          b +
          ' ' +
          c +
          ' ' +
          d +
          'Z" fill="#0e2943" stroke="#205376" stroke-width="1"/>',
      );
      rim.push('<path d="M' + a + 'L' + b + '" stroke="#4eb9ba" fill="none" stroke-width="1.3"/>');
    }
    let mesh = facesPainted.join('');
    const artwork = '<g stroke-linejoin="round">' + mesh + rim.join('') + '</g>';
    push(
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1120" height="458" viewBox="0 0 1120 458" role="img" aria-label="MagicXHouse · ' +
        sum +
        ' contributions, ' +
        active +
        ' active days, peak ' +
        label(high) +
        ' · ' +
        max +
        '">',
    );
    push(
      '<defs><linearGradient id="mxNight" x2="1" y2=".75"><stop stop-color="#07132a"/><stop offset=".57" stop-color="#102944"/><stop offset="1" stop-color="#15192f"/></linearGradient><radialGradient id="mxSky"><stop stop-color="#e27780" stop-opacity=".55"/><stop offset=".42" stop-color="#915172" stop-opacity=".32"/><stop offset="1" stop-color="#343c6c" stop-opacity="0"/></radialGradient><clipPath id="mxBounds"><rect width="1120" height="458" rx="22"/></clipPath></defs>',
    );
    push(
      '<g clip-path="url(#mxBounds)" font-family="Arial,Helvetica,sans-serif"><path fill="url(#mxNight)" d="M0 0H1120V458H0Z"/><ellipse fill="url(#mxSky)" cx="' +
        skyX +
        '" cy="' +
        (skyY + 10) +
        '" rx="400" ry="290"/><g fill="#c0eaf4">' +
        stars +
        '</g>',
    );

    push('<g id="mxLand">' + artwork + '</g>');
    if (animated) {
      push(
        '<defs><linearGradient id="mxGlide"><stop stop-color="#83ffee" stop-opacity="0"/><stop offset=".69" stop-color="#83ffee" stop-opacity=".03"/><stop offset=".92" stop-color="#9bffde" stop-opacity=".17"/><stop offset="1" stop-color="#74f8ed" stop-opacity="0"/></linearGradient><clipPath id="mxEdge"><path d="' +
          order.map((f) => 'M' + pt(f.a) + 'L' + pt(f.b) + ' ' + pt(f.c) + 'Z').join('') +
          '"/></clipPath></defs>',
      );
      push(
        '<g clip-path="url(#mxEdge)"><path class="mxSheen" d="M-255 30H-70L-222 427H-407Z" fill="url(#mxGlide)"/></g>',
      );
      push(
        '<style>@media(prefers-reduced-motion:no-preference){.mxSheen{animation:mxscan 12s ease-in-out infinite}.mxPulse{animation:mxbeat 3s ease-in-out infinite}}@keyframes mxscan{0%,20%{transform:translateX(0)}85%,100%{transform:translateX(1550px)}}@keyframes mxbeat{0%,100%{opacity:.38}50%{opacity:1}}</style>',
      );
    }
    const mono = 'font-family="Consolas,Menlo,monospace"';
    if (home) {
      push(
        '<g fill="#f4f9ff"><text x="41" y="66" font-size="43" font-weight="bold" letter-spacing="-1">' +
          sum +
          '</text><text x="' +
          (58 + 24 * String(sum).length) +
          '" y="65" font-size="24">contributions</text></g>',
      );
      push(
        '<text ' +
          mono +
          ' x="43" y="99" fill="#89cfcf" font-size="17">' +
          label(0).replaceAll('-', '.') +
          ' — ' +
          label(N - 1).replaceAll('-', '.') +
          '</text>',
      );
    }
    const dateMonths = records
      .map((d, i) => ({ i, month: +d.date.slice(5, 7) }))
      .filter((e, i) => !i || e.month !== +records[i - 1].date.slice(5, 7));
    if (Math.abs(cos) > 0.74 && Math.abs(sin) < 0.51) {
      dateMonths.forEach((d, j) => {
        const bas = at(d.i / 7 - (W - 1) / 2, 0, cos > 0 ? 3.76 : -3.76);
        if (j === 0 && dateMonths[1]?.i < 14) return;
        push(
          '<path d="M' +
            pt(bas) +
            'v18" stroke="#70b5bc" stroke-width="1.3"/><text ' +
            mono +
            ' x="' +
            fixed(bas.u) +
            '" y="' +
            fixed(bas.v + 42) +
            '" font-size="17" letter-spacing="2" fill="#b9d2e5" text-anchor="middle">' +
            months[d.month - 1] +
            '</text>',
        );
      });
    }
    if (home) {
      const tx = fixed(sel.u),
        ty = fixed(sel.v);
      const direction = tx < 230 || (tx < 540 && ty < 170) ? 1 : -1;
      const ex = tx + 44 * direction,
        ey = Math.max(36, ty - 40);
      const anchor = direction === 1 ? 'start' : 'end';
      push(
        '<path d="M' +
          tx +
          ' ' +
          ty +
          'L' +
          ex +
          ' ' +
          ey +
          'h' +
          direction * 128 +
          '" fill="none" stroke="#ffe0b6" stroke-width="1.3"/><text x="' +
          (ex + direction * 5) +
          '" y="' +
          (ey - 11) +
          '" text-anchor="' +
          anchor +
          '" font-size="18" fill="#ffe3be" ' +
          mono +
          '>' +
          months[+label(focus).slice(5, 7) - 1] +
          ' ' +
          label(focus).slice(-2) +
          ' · ' +
          records[focus].count +
          '</text>',
      );
      push(
        '<circle cx="' +
          tx +
          '" cy="' +
          ty +
          '" r="6" fill="#ffeac5" stroke="#f39869" stroke-width="2"/><circle class="mxPulse" cx="' +
          tx +
          '" cy="' +
          ty +
          '" r="11" fill="none" stroke="#ffd096" stroke-width="1.7"/>',
      );
    }
    push('</g></svg>');
    return { svg: out.join(''), points: days.map((d) => [d.u, d.v]) };
  }
  function drawTerrain(ctx, order, days, opts, at, cos, sin, boundary) {
    const wire = opts.mode === 'wire',
      selected = days[opts.focus],
      highPoint = days[high];
    const sky = ctx.createLinearGradient(0, 0, 1030, 600);
    sky.addColorStop(0, '#07132a');
    sky.addColorStop(0.57, '#102944');
    sky.addColorStop(1, '#15192f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1120, 458);
    const gx = highPoint.u - 80,
      gy = highPoint.v + 40,
      glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, 400);
    glow.addColorStop(0, 'rgba(226,119,128,.52)');
    glow.addColorStop(0.4, 'rgba(145,81,114,.30)');
    glow.addColorStop(1, 'rgba(52,60,108,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 1120, 458);
    for (let i = 1; i < 140; i++) {
      ctx.fillStyle = 'rgba(201,231,255,' + (0.2 + 0.38 * Math.sin(i * 57) ** 2) + ')';
      ctx.fillRect((i * 97.236) % 1120, (i * 127.34 + Math.sin(i * 91) * 53 + 56) % 377, 1.85, 1.85);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    function path(a, b, c, d) {
      ctx.beginPath();
      ctx.moveTo(a.u, a.v);
      ctx.lineTo(b.u, b.v);
      ctx.lineTo(c.u, c.v);
      if (d) ctx.lineTo(d.u, d.v);
      ctx.closePath();
    }
    for (const f of order) {
      const { a, b, c, paint, dark, peak } = f;
      path(a, b, c);
      const color = wire ? dark : paint;
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = wire ? f.wire : color;
      ctx.stroke();
      if (!wire) {
        if (peak === 0) {
          ctx.beginPath();
          ctx.moveTo(a.u, a.v);
          ctx.lineTo(b.u, b.v);
          ctx.lineTo(c.u, c.v);
          ctx.strokeStyle = '#335773';
          ctx.lineWidth = 0.82;
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(166,238,242,.11)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
          for (const y of [0.17, 0.33, 0.5, 0.67, 0.84]) {
            if (y > peak) break;
            let n = 0;
            ctx.beginPath();
            function isoline(p, q) {
              if (p.h < y !== q.h < y) {
                const t = (y - p.h) / (q.h - p.h);
                const u = p.u + (q.u - p.u) * t,
                  v = p.v + (q.v - p.v) * t;
                if (!n++) ctx.moveTo(u, v);
                else ctx.lineTo(u, v);
              }
            }
            isoline(a, b);
            isoline(b, c);
            isoline(c, a);
            if (n === 2) {
              ctx.strokeStyle = 'rgba(220,255,241,.34)';
              ctx.lineWidth = 0.85;
              ctx.stroke();
            }
          }
        }
      }
    }
    for (const edge of boundary) {
      if (edge.reduce((m, p) => m + p.k, 0) < 0) continue;
      const a = edge[0],
        b = edge.at(-1);
      path(a, b, at(b.x, -0.24, b.z), at(a.x, -0.24, a.z));
      ctx.fillStyle = '#0e2943';
      ctx.fill();
      ctx.strokeStyle = '#205376';
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(a.u, a.v);
      ctx.lineTo(b.u, b.v);
      ctx.strokeStyle = '#4eb9ba';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    const small = opts.width < 540;
    ctx.textBaseline = 'alphabetic';
    if (Math.abs(cos) > 0.74 && Math.abs(sin) < 0.51) {
      ctx.textAlign = 'center';
      ctx.font = (small ? '31' : '20') + 'px Consolas,monospace';
      ctx.fillStyle = '#bbd4e8';
      records.forEach((d, i) => {
        if (i && d.date.slice(5, 7) === records[i - 1].date.slice(5, 7)) return;
        if (!i && records[13] && d.date.slice(5, 7) !== records[13].date.slice(5, 7)) return;
        const p = at(i / 7 - (W - 1) / 2, 0, cos > 0 ? 3.76 : -3.76);
        ctx.strokeStyle = '#73b0b8';
        ctx.beginPath();
        ctx.moveTo(p.u, p.v);
        ctx.lineTo(p.u, p.v + 18);
        ctx.stroke();
        ctx.fillText(
          small ? d.date.slice(5, 7) : months[+d.date.slice(5, 7) - 1],
          p.u,
          p.v + (small ? 53 : 44),
        );
      });
    }
    ctx.textAlign = 'left';
    if (!small && Math.abs(opts.yaw) < 19 && opts.pitch < 33 && (selected.u > 355 || selected.v > 176)) {
      ctx.fillStyle = '#f9fcff';
      ctx.font = 'bold 44px Arial,sans-serif';
      ctx.fillText(String(sum), 40, 64);
      ctx.font = '25px Arial,sans-serif';
      ctx.fillText('contributions', 58 + 24 * String(sum).length, 64);
      ctx.font = '19px Consolas,monospace';
      ctx.fillStyle = '#8bded3';
      ctx.fillText(label(0).replaceAll('-', '.') + ' — ' + label(N - 1).replaceAll('-', '.'), 42, 100);
    }
    const u = selected.u,
      v = selected.v;
    const dir = u > 560 ? -1 : 1,
      tx = u + 43 * dir,
      ty = v - 40;
    const callout =
      months[+records[opts.focus].date.slice(5, 7) - 1] +
      ' ' +
      records[opts.focus].date.slice(-2) +
      ' · ' +
      records[opts.focus].count;
    ctx.font = (small ? '34' : '21') + 'px Consolas,monospace';
    const width = ctx.measureText(callout).width + 22,
      l = dir < 0 ? tx - width : tx;
    ctx.strokeStyle = '#ffe5bc';
    ctx.lineWidth = small ? 3 : 1.7;
    ctx.beginPath();
    ctx.moveTo(u, v);
    ctx.lineTo(tx, ty);
    ctx.lineTo(tx + dir * width, ty);
    ctx.stroke();
    ctx.fillStyle = 'rgba(7,19,42,.87)';
    ctx.fillRect(l, ty - (small ? 48 : 34), width, small ? 47 : 33);
    ctx.fillStyle = '#ffe4bc';
    ctx.fillText(callout, l + 11, ty - 9);
    ctx.fillStyle = '#ffedbf';
    ctx.strokeStyle = '#ffae74';
    ctx.beginPath();
    ctx.arc(u, v, small ? 10 : 6, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(u, v, small ? 17 : 11, 0, 2 * Math.PI);
    ctx.stroke();
  }
  return { render, high, max, sum, active, label };
}
