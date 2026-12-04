import { gsap } from 'gsap';

export function initStudioPhoto(figure) {
  const photos = figure.querySelector('[data-studio-photos]');
  const perspective = figure.querySelector('[data-studio-perspective]');
  const frame = figure.querySelector('.studio__frame');
  const images = [...photos.querySelectorAll('img')];
  const views = figure.querySelector('[data-studio-views]');
  const buttons = [...views.querySelectorAll('button')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let selected = 0;
  let ready = false;
  let visible = false;
  let manual = false;
  let hovering = false;
  let timeout;
  let point;

  function show(index) {
    selected = index;
    figure.dataset.activeView = String(index);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
    images.forEach((image, i) => image.setAttribute('aria-hidden', String(index !== i)));
  }

  function schedule() {
    clearTimeout(timeout);
    if (!ready || !visible || manual || hovering || reduced.matches || document.hidden || figure.contains(document.activeElement)) return;
    timeout = setTimeout(() => { show(1 - selected); schedule(); }, 5200);
  }

  buttons.forEach((button, index) => button.addEventListener('click', () => {
    manual = true;
    show(index);
    schedule();
  }, options));
  images[1].decode().then(() => {
    if (controller.signal.aborted) return;
    ready = true;
    views.hidden = false;
    schedule();
  }).catch(() => {});

  const x = gsap.quickTo(photos, 'xPercent', { duration: .6, ease: 'power2.out' });
  const y = gsap.quickTo(photos, 'yPercent', { duration: .6, ease: 'power2.out' });
  const tiltX = gsap.quickTo(perspective, 'rotationX', { duration: .62, ease: 'power2.out' });
  const tiltY = gsap.quickTo(perspective, 'rotationY', { duration: .62, ease: 'power2.out' });
  gsap.set(perspective, { transformPerspective: 1050 });

  function reset() {
    x(0); y(0); tiltX(0); tiltY(0);
    frame.style.removeProperty('--photo-light-x');
    frame.style.removeProperty('--photo-light-y');
  }

  function trackPointer() {
    if (!point || !visible || reduced.matches || !fine.matches) return;
    const horizontal = gsap.utils.clamp(0, 1, point.clientX / window.innerWidth);
    const vertical = gsap.utils.clamp(0, 1, point.clientY / window.innerHeight);
    x((horizontal - .5) * 5);
    y((vertical - .5) * 5);
    tiltX((.5 - vertical) * 5.2);
    tiltY((horizontal - .5) * 5.2);
    frame.style.setProperty('--photo-light-x', horizontal * 100 + '%');
    frame.style.setProperty('--photo-light-y', vertical * 100 + '%');
  }
  window.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    point = event;
    trackPointer();
  }, { signal: controller.signal, passive: true });
  document.documentElement.addEventListener('pointerleave', () => { point = undefined; reset(); }, options);

  function setPhotoScale() {
    gsap.set(photos, { scale: fine.matches && !reduced.matches ? 1.055 : 1 });
    reset();
    schedule();
  }
  figure.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') { hovering = true; schedule(); } }, options);
  figure.addEventListener('pointerleave', () => { hovering = false; schedule(); }, options);
  figure.addEventListener('focusin', schedule, options);
  figure.addEventListener('focusout', () => queueMicrotask(() => { if (!controller.signal.aborted) schedule(); }), options);
  document.addEventListener('visibilitychange', schedule, options);
  reduced.addEventListener('change', setPhotoScale, options);
  fine.addEventListener('change', setPhotoScale, options);
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; trackPointer(); schedule(); }, { threshold: .35 });
  observer.observe(frame);
  setPhotoScale();

  return () => {
    controller.abort();
    observer.disconnect();
    clearTimeout(timeout);
    [x, y, tiltX, tiltY].forEach(move => move.tween.kill());
    gsap.set([photos, perspective], { clearProps: 'transform' });
  };
}

