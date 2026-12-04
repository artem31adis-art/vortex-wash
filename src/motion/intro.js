import { gsap } from 'gsap';

export function initIntro(hero, car) {
  const root = document.documentElement;
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  if (!root.classList.contains('intro-pending') || preference.matches) return () => {};

  const shutter = document.querySelector('[data-intro-shutter]');
  const glyphs = [...hero.querySelectorAll('[data-letters] > span')];
  const frontGlyphs = [...hero.querySelectorAll('[data-front-word] > span')];
  const carWrap = hero.querySelector('[data-car-wrap]');
  const ground = [...hero.querySelectorAll('[data-intro-ground]')];
  const copy = hero.querySelector('.hero__copy [data-intro-ui]');
  const leading = [...document.querySelectorAll('[data-intro-ui]')].filter(element => element !== copy);
  const carParts = [carWrap, ...ground];
  const groundOpacity = ground.map(element => Number(getComputedStyle(element).opacity));
  const parts = [shutter, ...glyphs, ...frontGlyphs, copy, ...leading, ...carParts];
  const events = new AbortController();
  const { signal } = events;
  let opening;
  let assembly;
  let lateLift;
  let hold;
  let deadline;
  let cancelled = false;

  function revealPage() {
    root.classList.remove('intro-pending');
    clearTimeout(window.vortexIntroFailsafe);
  }

  function cancel() {
    cancelled = true;
    clearTimeout(hold);
    clearTimeout(deadline);
    opening?.kill();
    assembly?.kill();
    lateLift?.kill();
    revealPage();
    delete hero.dataset.carPending;
    events.abort();
    gsap.set(parts, { clearProps: 'transform,opacity' });
  }

  function liftCar(sequence, start) {
    sequence
      .to(carWrap, { yPercent: 0, opacity: 1, duration: .72, ease: 'vortexEntry' }, start)
      .to(ground, { opacity: index => groundOpacity[index], duration: .54, ease: 'vortexEntry' }, start + .08);
  }

  function finish() {
    gsap.set([...glyphs, ...frontGlyphs, copy, ...leading], { clearProps: 'transform,opacity' });
    if (!hero.hasAttribute('data-car-pending') && !lateLift?.isActive()) {
      gsap.set(carParts, { clearProps: 'transform,opacity' });
      events.abort();
    }
  }

  const carDecoded = car.decode().then(() => true, () => false);
  const fonts = Promise.allSettled([
    document.fonts.load('300 32px "Unbounded Variable"', 'VORTEX WASH'),
    document.fonts.load('380 32px "Manrope Variable"', 'E'),
  ]);
  const pause = ms => new Promise(resolve => { deadline = setTimeout(resolve, ms); });

  async function assemble() {
    let expired = false;
    const ready = await Promise.race([carDecoded, pause(1050).then(() => { expired = true; return false; })]);
    clearTimeout(deadline);
    if (cancelled) return;

    const scene = gsap.timeline({ defaults: { ease: 'vortexEntry' }, onComplete: finish });
    assembly = scene;
    const frontStart = ready ? .76 : 0;
    if (ready) liftCar(scene, 0);
    if (expired) hero.dataset.carPending = '';
    scene
      .to(frontGlyphs, { yPercent: 0, opacity: 1, duration: .48, stagger: .052 }, frontStart)
      .to(copy, { y: 0, opacity: 1, duration: .53 }, frontStart + .24);

    if (expired) carDecoded.then(loaded => {
      if (cancelled) return;
      delete hero.dataset.carPending;
      if (!loaded) { events.abort(); return; }
      lateLift = gsap.timeline({ onComplete: () => { gsap.set(carParts, { clearProps: 'transform,opacity' }); events.abort(); } });
      liftCar(lateLift, 0);
    });
  }

  window.addEventListener('keydown', cancel, { signal, once: true });
  window.addEventListener('pagehide', cancel, { signal, once: true });
  preference.addEventListener('change', cancel, { signal, once: true });

  const minimum = Math.max(0, 440 - (performance.now() - (window.vortexIntroStart ?? performance.now())));
  const minimumHold = new Promise(resolve => { hold = setTimeout(resolve, minimum); });
  Promise.all([minimumHold, Promise.race([fonts, pause(530)])]).then(() => {
    clearTimeout(deadline);
    if (cancelled) return;
    if (!root.classList.contains('intro-pending')) { cancel(); return; }
    clearTimeout(window.vortexIntroFailsafe);
    const showHero = (!location.hash || location.hash === '#main') && scrollY < 8;
    if (showHero) {
      gsap.set(glyphs, { yPercent: 26, opacity: 0 });
      gsap.set(frontGlyphs, { yPercent: 34, opacity: 0 });
      gsap.set(carWrap, { yPercent: 15, opacity: 0 });
      gsap.set(ground, { opacity: 0 });
      gsap.set([...leading, copy], { y: 16, opacity: 0 });
    }
    opening = gsap.timeline({ defaults: { ease: 'vortexEntry' }, onComplete: showHero ? assemble : cancel })
      .to(shutter, { yPercent: -100, duration: .61, ease: 'power2.inOut' })
      .call(revealPage, [], .61);
    if (showHero) {
      opening
        .to(glyphs, { yPercent: 0, opacity: 1, stagger: .07, duration: .47 }, .24)
        .to(leading, { y: 0, opacity: 1, duration: .44, stagger: .07 }, .46);
      window.addEventListener('scroll', () => { if (scrollY > hero.clientHeight * .42) cancel(); }, { signal, passive: true });
    }
  });

  return cancel;
}

