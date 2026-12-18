const root = document.getElementById('magicx-contribution-range');
const records = JSON.parse(document.getElementById('calendar').textContent);
const map = createRange(records);
document.getElementById('stats').textContent = map.sum + ' 次贡献 · ' + map.active + ' 个活跃日';
const control = (k) => root.querySelector('[data-mx="' + k + '"]');
const canvas = root.querySelector('canvas'),
  date = root.querySelector('input'),
  caption = root.querySelector('output');
const ctx = canvas.getContext('2d', { alpha: false });
const initial = { yaw: -11, pitch: 24, focus: map.high, mode: 'rock' };
const state = { ...initial };
const bound = (n, a, b) => Math.max(a, Math.min(n, b));
const norm = (n) => ((((n + 540) % 360) + 360) % 360) - 180;
const dayIndex = (s) => Math.round((Date.parse(s) - Date.parse(records[0].date)) / 86400000);
date.min = map.label(0);
date.max = map.label(records.length - 1);
let points = [],
  frame = 0,
  drag = null,
  last = 0,
  auto = false,
  visible = true;
const sync = () => {
  const item = records[state.focus];
  date.value = item.date;
  control('prev').disabled = state.focus === 0;
  control('next').disabled = state.focus === records.length - 1;
  control('mode').setAttribute('aria-pressed', state.mode === 'wire');
  control('turn').setAttribute('aria-pressed', String(auto));
  control('turn').textContent = auto ? '暂停旋转' : '自动旋转';
  caption.textContent = item.count + ' 次贡献';
  caption.setAttribute('aria-label', item.date + '，' + caption.textContent);
};
function draw(t) {
  frame = 0;
  if (auto) {
    if (last) state.yaw = norm(state.yaw + Math.min(80, t - last) * 0.013);
    last = t;
  }
  const width = canvas.clientWidth || 740,
    dpr = Math.min(2.6, Math.max(1.6, devicePixelRatio || 1));
  const cw = Math.round(width * dpr),
    ch = Math.round((cw * 458) / 1120);
  if (canvas.width !== cw) {
    canvas.width = cw;
    canvas.height = ch;
  }
  ctx.setTransform(cw / 1120, 0, 0, ch / 458, 0, 0);
  points = map.render({ ...state, canvas: ctx, width }).points;
  if (auto && visible && !document.hidden) refresh();
}
function refresh() {
  if (!frame) frame = requestAnimationFrame(draw);
}
function update() {
  sync();
  refresh();
}
function stop() {
  auto = false;
  last = 0;
}
function select(i) {
  state.focus = bound(i, 0, records.length - 1);
  update();
}
control('next').onclick = () => select(state.focus + 1);
control('prev').onclick = () => select(state.focus - 1);
control('home').onclick = () => {
  stop();
  Object.assign(state, initial);
  update();
};
control('mode').onclick = () => {
  state.mode = state.mode === 'wire' ? 'rock' : 'wire';
  update();
};
control('turn').onclick = () => {
  auto = !auto;
  last = 0;
  sync();
  refresh();
};
date.addEventListener('change', () => {
  const i = dayIndex(date.value);
  if (Number.isFinite(i)) select(i);
  else sync();
});
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  canvas.setPointerCapture(e.pointerId);
  stop();
  sync();
  drag = {
    x: e.clientX,
    y: e.clientY,
    yaw: state.yaw,
    pitch: state.pitch,
    moved: false,
    id: e.pointerId,
  };
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx, dy) < 3) return;
  drag.moved = true;
  state.yaw = norm(drag.yaw + (dx * 220) / canvas.clientWidth);
  state.pitch = bound(drag.pitch - (dy * 100) / canvas.clientWidth, 12, 78);
  refresh();
});
canvas.addEventListener('pointerup', (e) => {
  if (!drag || drag.id !== e.pointerId) return;
  if (!drag.moved) {
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.left) * 1120) / box.width,
      y = ((e.clientY - box.top) * 458) / box.height;
    let j = -1,
      dist = Infinity;
    points.forEach(([u, v], i) => {
      const d = Math.hypot(u - x, v - y);
      if (d < dist) {
        j = i;
        dist = d;
      }
    });
    if (j >= 0 && dist < 65) select(j);
  }
  drag = null;
});
canvas.addEventListener('lostpointercapture', () => {
  drag = null;
});
new ResizeObserver(refresh).observe(canvas);
new IntersectionObserver((entries) => {
  visible = entries[0].isIntersecting;
  if (visible) refresh();
}).observe(canvas);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) refresh();
});
sync();
refresh();
