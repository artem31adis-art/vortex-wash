import '@fontsource-variable/unbounded';
import '@fontsource-variable/manrope';
import 'lenis/dist/lenis.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CustomEase } from 'gsap/CustomEase';
import { initIntro } from './motion/intro.js';
import { initScroll } from './motion/scroll.js';
import { initStorm } from './motion/storm.js';
import { initGlass } from './motion/pointer.js';
import { initStudioPhoto } from './motion/studio.js';
import { initRibbon } from './motion/ribbon.js';
import { initHeroWeight } from './motion/hero.js';
import { initConfigurator } from './features/configurator/index.js';
import { initFaq } from './features/faq.js';
import { initAnchorLinks } from './motion/anchors.js';

gsap.registerPlugin(ScrollTrigger, CustomEase);
CustomEase.create('vortexEntry', '.22,1,.36,1');
CustomEase.create('vortexFilm', '.44,0,.56,1');

const hero = document.querySelector('[data-hero]');
const car = hero.querySelector('[data-car]');
const motion = gsap.matchMedia();
const events = new AbortController();
const markCarError = () => { hero.dataset.noCar = ''; };
car.addEventListener('error', markCarError, { signal: events.signal });
if (car.complete && !car.naturalWidth) markCarError();

const cleanIntro = initIntro(hero, car);
const cleanConfigurator = initConfigurator(document);
const cleanStudio = initStudioPhoto(document.querySelector('[data-studio-photo]'));
const cleanFaq = initFaq(document.querySelector('[data-faq]'), () => ScrollTrigger.refresh());
let lenis;
const cleanAnchors = initAnchorLinks(() => lenis);
motion.add({
  animate: '(prefers-reduced-motion: no-preference)',
  fine: '(hover: hover) and (pointer: fine)',
  compact: '(max-width: 599px)',
}, ({ conditions }) => {
  if (!conditions.animate) return;
  const scroll = initScroll(hero, conditions);
  lenis = scroll.lenis;
  const offStorm = initStorm(hero);
  const offGlass = conditions.fine ? initGlass(document) : () => {};
  const offRibbon = initRibbon(document.querySelector('[data-detail-body]'), conditions);
  const offWeight = conditions.fine ? initHeroWeight(hero) : () => {};
  return () => {
    lenis = null;
    scroll.cleanup();
    offStorm();
    offGlass();
    offRibbon();
    offWeight();
  };
});

if (import.meta.hot) {
  import.meta.hot.dispose(() => { cleanIntro(); cleanConfigurator(); cleanStudio(); cleanFaq(); cleanAnchors(); motion.revert(); events.abort(); });
}

