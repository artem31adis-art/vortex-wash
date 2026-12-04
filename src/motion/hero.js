export function initHeroWeight(hero) {
  const words = [...hero.querySelectorAll('[data-letters], [data-front-word]')];
  const glyphs = words.map(word => [...word.querySelectorAll('[data-glyph]')].map(node => ({ node, value: 0 })));
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  let pointer;
  let frame = 0;
  let previous = 0;

  function update(now) {
    frame = 0;
    const easing = 1 - Math.exp(-(previous ? Math.min(42, now - previous) : 16) / 78);
    previous = now;
    let moving = false;
    words.forEach((word, wordIndex) => {
      const row = word.getBoundingClientRect();
      const near = pointer && pointer.clientX >= row.left - 10 && pointer.clientX <= row.right + 10
        && pointer.clientY >= row.top && pointer.clientY <= row.bottom;
      const radius = Math.max(60, row.width * .19);
      for (const glyph of glyphs[wordIndex]) {
        let target = 0;
        if (near) {
          const box = glyph.node.getBoundingClientRect();
          const distance = Math.abs(pointer.clientX - (box.left + box.width / 2)) / radius;
          target = Math.max(0, 1 - distance) ** 1.45;
        }
        glyph.value += (target - glyph.value) * easing;
        const delta = Math.abs(target - glyph.value);
        if (delta < .008) glyph.value = target;
        else moving = true;
        glyph.node.style.setProperty('--glyph-force', glyph.value.toFixed(3));
      }
    });
    if (moving) frame = requestAnimationFrame(update);
    else previous = 0;
  }

  const queue = () => { if (!frame) frame = requestAnimationFrame(update); };
  hero.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') { pointer = event; queue(); } }, options);
  const leave = () => { pointer = undefined; queue(); };
  hero.addEventListener('pointerleave', leave, options);
  hero.addEventListener('pointercancel', leave, options);
  window.addEventListener('scroll', leave, options);
  return () => {
    controller.abort();
    cancelAnimationFrame(frame);
    glyphs.flat().forEach(({ node }) => node.style.removeProperty('--glyph-force'));
  };
}

