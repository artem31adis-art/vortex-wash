export function initFaq(root, afterResize) {
  const controller = new AbortController();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const cleanups = [...root.querySelectorAll('details')].map(details => {
    const summary = details.querySelector('summary');
    let animation;
    let opening;

    function finish() {
      if (!animation) return;
      details.open = opening;
      delete details.dataset.closing;
      animation.cancel();
      animation = null;
      afterResize();
    }

    summary.addEventListener('click', event => {
      if (reduced.matches || !details.animate) return;
      event.preventDefault();

      const start = details.getBoundingClientRect().height;
      opening = animation ? !opening : !details.open;
      animation?.cancel();
      if (opening) details.open = true;
      details.toggleAttribute('data-closing', !opening);

      const end = opening
        ? details.getBoundingClientRect().height
        : summary.offsetHeight + (details.offsetHeight - details.clientHeight);
      animation = details.animate([{ height: start + 'px' }, { height: end + 'px' }], {
        duration: opening ? 320 : 260,
        easing: 'cubic-bezier(.22,1,.36,1)',
        fill: 'both',
      });
      animation.onfinish = finish;
    }, { signal: controller.signal });

    details.addEventListener('toggle', () => {
      if (!animation) afterResize();
    }, { signal: controller.signal });
    reduced.addEventListener('change', finish, { signal: controller.signal });
    return finish;
  });

  return () => {
    controller.abort();
    cleanups.forEach(finish => finish());
  };
}

