import { gsap } from 'gsap';

export function initGlass(root) {
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  const cleanups = [...root.querySelectorAll('[data-glass]')].map(element => {
    let point;
    let box;
    let active = false;
    let frame = 0;
    let previous = 0;
    let x = 30;
    let y = 0;

    function update(time) {
      frame = 0;
      if (!point) return;
      box ??= element.getBoundingClientRect();
      const clamp = gsap.utils.clamp(0, 100);
      const tx = clamp((point.clientX - box.left) / box.width * 100);
      const ty = clamp((point.clientY - box.top) / box.height * 100);
      const step = 1 - Math.exp(-(previous ? time - previous : 16) / 70);
      previous = time;
      x += (tx - x) * step;
      y += (ty - y) * step;
      element.style.setProperty('--light-x', x + '%');
      element.style.setProperty('--light-y', y + '%');
      if (active && Math.abs(tx - x) + Math.abs(ty - y) > 0.3) frame = requestAnimationFrame(update);
      else previous = 0;
    }

    const start = event => {
      if (event.pointerType === 'touch') return;
      active = true;
      point = event;
      element.dataset.lit = '';
      if (!frame) frame = requestAnimationFrame(update);
    };
    const stop = () => {
      active = false;
      box = null;
      delete element.dataset.lit;
      cancelAnimationFrame(frame);
      frame = 0;
      previous = 0;
    };
    element.addEventListener('pointermove', start, options);
    window.addEventListener('scroll', () => { box = null; }, options);
    window.addEventListener('resize', () => { box = null; }, options);
    element.addEventListener('pointerleave', stop, options);
    element.addEventListener('pointercancel', stop, options);
    return stop;
  });
  return () => { controller.abort(); cleanups.forEach(stop => stop()); };
}
