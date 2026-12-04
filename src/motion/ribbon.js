export function initRibbon(root) {
  const canvas = root.querySelector('[data-ribbon]');
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  const layer = canvas.parentElement;
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  const bands = [[.38,.023], [.27,.024], [.18,.035], [.11,.048], [.056,.074], [.026,.089]];
  let visible = false;
  let frame = 0;
  let previous = 0;
  let width, height, paint;
  let targetX = 0;
  let targetY = 0;
  let x = 0;
  let y = 0;
  let spread = 0;
  let spreadTarget = 0;

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    const scale = Math.min(.72, 950 / width);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    paint = ctx.createLinearGradient(0, height, width, 0);
    paint.addColorStop(0, 'rgba(125,143,169,.29)');
    paint.addColorStop(.32, 'rgba(155,176,207,.82)');
    paint.addColorStop(.61, '#d8e6ff');
    paint.addColorStop(1, 'rgba(152,178,211,.62)');
  }

  function render(now) {
    frame = requestAnimationFrame(render);
    if (!paint || now - previous < 31) return;
    const inertia = 1 - Math.exp(-Math.min(now - previous, 80) / 255);
    previous = now;
    x += (targetX - x) * inertia;
    y += (targetY - y) * inertia;
    spread += (spreadTarget - spread) * inertia;
    spreadTarget *= .91;
    const drift = Math.sin(now / 4100);
    const pull = spread * Math.min(height * .24, 178);
    const counter = Math.cos(now / 5800);

    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.moveTo(-width * .12, height * .98 + y * .48 + pull * .29);
    ctx.bezierCurveTo(width * .34 + x * 1.3, height * .98 - y + pull, width * .22 - x + drift * 66, height * .78 - pull,
      width * .55 + x * 1.4, height * .55 + y * .72);
    ctx.bezierCurveTo(width * .67 + x, height * .45 + y - pull, width * .86 - x, height * .24 + counter * 88 + pull,
      width * 1.12, height * .12 + y * 1.2 - pull * .28);
    ctx.strokeStyle = paint;
    ctx.lineCap = 'round';
    const scale = Math.min(width, height * 1.32);
    for (const [spread, opacity] of bands) {
      ctx.lineWidth = scale * spread * (1 + pull / 370);
      ctx.globalAlpha = opacity;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function sync() {
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    if (visible && !document.hidden) {
      layer.dataset.live = '';
      frame = requestAnimationFrame(render);
    }
  }

  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const nx = (event.clientX / window.innerWidth - .5) * 178;
    const ny = (event.clientY / window.innerHeight - .5) * 146;
    spreadTarget = Math.min(1, spreadTarget + Math.hypot(nx - targetX, ny - targetY) / 85);
    targetX = nx;
    targetY = ny;
  }, options);
  document.documentElement.addEventListener('pointerleave', () => { targetX = 0; targetY = 0; spreadTarget = 0; }, options);
  document.addEventListener('visibilitychange', sync, options);
  const viewport = new ResizeObserver(resize);
  viewport.observe(canvas);
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  observer.observe(root);

  return () => {
    observer.disconnect();
    viewport.disconnect();
    cancelAnimationFrame(frame);
    controller.abort();
    delete layer.dataset.live;
  };
}

