const between = (min, max) => min + Math.random() * (max - min);

function pulse(time, start, rise, decay) {
  const phase = time - start;
  if (phase < 0 || phase >= rise + decay) return 0;
  if (phase >= rise) return (1 - (phase - rise) / decay) ** 2.5;
  const x = phase / rise;
  return x * x * (3 - 2 * x);
}

export function initStorm(hero) {
  const layer = hero.querySelector('[data-storm]');
  const frameImage = layer.querySelector('img');
  const canvas = layer.querySelector('canvas');
  const context = canvas.getContext('2d');
  const compact = matchMedia('(max-width: 650px)');
  let frame;
  let timeout;
  let visible = false;
  let loaded = false;
  let disposed = false;

  function paint() {
    if (!context || !frameImage.naturalWidth) return;
    const w = layer.clientWidth;
    const h = layer.clientHeight;
    if (!w || !h) return;
    const density = Math.min(1, 1200 / w);
    canvas.width = Math.round(w * density);
    canvas.height = Math.round(h * density);
    const fit = Math.max(canvas.width / frameImage.naturalWidth, canvas.height / frameImage.naturalHeight);
    const imageWidth = frameImage.naturalWidth * fit;
    const imageHeight = frameImage.naturalHeight * fit;
    context.drawImage(frameImage, (canvas.width - imageWidth) * .5, (canvas.height - imageHeight) * (compact.matches ? .5 : .53), imageWidth, imageHeight);
    layer.dataset.painted = '';
  }

  function stop() {
    clearTimeout(timeout);
    cancelAnimationFrame(frame);
    layer.style.removeProperty('opacity');
    hero.style.removeProperty('--storm-light');
  }

  function schedule(first = false) {
    if (!loaded || !visible || document.hidden) return;
    timeout = setTimeout(flash, first ? between(4300, 5600) : between(9000, 15000));
  }

  function flash() {
    const intensity = between(.84, 1);
    let elapsed = 0;
    let previous;

    function render(now) {
      elapsed += previous === undefined ? 0 : Math.min(34, now - previous);
      previous = now;
      if (elapsed >= 690) { stop(); schedule(); return; }

      const primary = pulse(elapsed, 0, 84, 245);
      const echo = pulse(elapsed, 258, 64, 340);
      const light = Math.min(1, intensity * (.91 * primary + .59 * echo));
      layer.style.opacity = light;
      hero.style.setProperty('--storm-light', light);
      frame = requestAnimationFrame(render);
    }

    frame = requestAnimationFrame(render);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= .15;
    stop();
    schedule(true);
  }, { threshold: .15 });
  observer.observe(hero);

  const handleVisibility = () => { stop(); schedule(true); };
  document.addEventListener('visibilitychange', handleVisibility);
  const size = new ResizeObserver(paint);
  size.observe(layer);
  frameImage.addEventListener('load', paint);
  frameImage.decode().then(() => {
    if (disposed) return;
    loaded = true;
    paint();
    schedule(true);
  }).catch(() => {});

  return () => {
    disposed = true;
    observer.disconnect();
    size.disconnect();
    frameImage.removeEventListener('load', paint);
    delete layer.dataset.painted;
    document.removeEventListener('visibilitychange', handleVisibility);
    stop();
  };
}

