export function initAnchorLinks(getLenis) {
  const controller = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link || link.classList.contains('skip') || link.target) return;
    const target = document.getElementById(link.hash.slice(1));
    if (!target) return;

    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    target.focus({ preventScroll: true });

    const lenis = getLenis();
    if (lenis && !reduced.matches) {
      lenis.scrollTo(target, { duration: .95, easing: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2 });
    } else {
      target.scrollIntoView({ behavior: reduced.matches ? 'instant' : 'smooth', block: 'start' });
    }
  }, { signal: controller.signal });

  return () => controller.abort();
}


