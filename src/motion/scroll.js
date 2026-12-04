import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

export function initScroll(hero, { compact, fine }) {
  const lenis = compact || !fine ? null : new Lenis({ autoRaf: false, smoothWheel: true, anchors: false });
  const tick = time => lenis.raf(time * 1000);
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(tick);
  }

  const events = new AbortController();
  const ctx = gsap.context(() => {
    const range = compact ? .43 : 1;
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom 17%', scrub: .34 },
    })
      .to(hero.querySelector('.hero__back'), { xPercent: -34 * range, y: -70 * range, opacity: .14 }, 0)
      .to(hero.querySelector('.hero__vehicle'), { xPercent: 28 * range, y: 58 * range, opacity: .18 }, 0)
      .to(hero.querySelector('.hero__front'), { xPercent: 49 * range, y: 30 * range, opacity: .12 }, 0)
      .to(hero.querySelector('.hero__copy'), { x: -180 * range, y: 26, opacity: .1 }, .04)
      .to(hero.querySelector('.hero__label-wrap'), { x: -105 * range, opacity: .1 }, 0);

    const services = document.querySelector('#services');
    const arrival = services.querySelector('[data-services-arrival]');
    const entrance = gsap.from(arrival, {
      y: compact ? 29 : 64,
      opacity: .22,
      ease: 'none',
      scrollTrigger: { trigger: services, start: 'top 96%', end: 'top 37%', scrub: .33 },
    });
    services.addEventListener('focusin', event => {
      if (event.target === services || !entrance.scrollTrigger) return;
      entrance.scrollTrigger.kill(false, true);
      entrance.progress(1).kill();
    }, { signal: events.signal });

    document.querySelectorAll('[data-reveal]').forEach(element => {
      if (element.getBoundingClientRect().top < window.innerHeight * 0.86) return;
      const reveal = gsap.from(element, {
        y: compact ? 12 : 26, opacity: 0, duration: compact ? 0.36 : 0.52, ease: 'vortexFilm',
        scrollTrigger: { trigger: element, start: 'top 86%', once: true },
      });
      element.addEventListener('focusin', () => reveal.progress(1), { once: true, signal: events.signal });
    });
  });
  const refresh = () => ScrollTrigger.refresh();
  document.fonts.ready.then(() => { if (!events.signal.aborted) refresh(); });
  return {
    lenis,
    cleanup() {
      events.abort();
      ctx.revert();
      if (lenis) {
        gsap.ticker.remove(tick);
        lenis.destroy();
      }
    },
  };
}

