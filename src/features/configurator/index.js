import { packages } from '../../data/durations.js';

const number = new Intl.NumberFormat('ru-RU');

export function initConfigurator(root) {
  const form = root.querySelector('[data-booking-fields]');
  const packageSelect = form.querySelector('[data-package-select]');
  const carClass = form.querySelector('[data-car-class]');
  const model = form.querySelector('[data-car-model]');
  const price = form.querySelector('[data-price]');
  const time = form.querySelector('[data-time]');
  const copyStatus = form.querySelector('[data-copy-status]');
  const fallback = form.querySelector('[data-copy-fallback]');
  const textarea = fallback.querySelector('textarea');
  const coupon = root.querySelector('[data-coupon]');
  const couponStatus = root.querySelector('[data-coupon-status]');
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let applied = false;
  let copyAttempt = 0;

  function clearCopy() {
    copyAttempt++;
    copyStatus.hidden = true;
    fallback.hidden = true;
  }

  function update() {
    const plan = packages[packageSelect.value];
    const [base, min, max] = plan.classes[carClass.value];
    if (plan.from) applied = false;
    const finalPrice = applied ? Math.round(base * 85 / 100) : base;
    const factor = min >= 120 ? 60 : 1;
    const unit = factor === 60 ? 'ч' : 'мин';

    price.textContent = (plan.from ? 'от ' : '') + number.format(finalPrice) + ' ₽';
    time.textContent = number.format(min / factor) + '–' + number.format(max / factor) + ' ' + unit;
    coupon.setAttribute('aria-pressed', String(applied));
    coupon.setAttribute('aria-disabled', String(Boolean(plan.from)));
    coupon.textContent = applied ? 'Убрать из расчёта' : 'Применить к расчёту';
    couponStatus.hidden = !plan.from && !applied;
    couponStatus.textContent = plan.from ? 'Купон не действует на «Глубину».' : 'Скидка учтена в предварительном расчёте.';
    clearCopy();
  }

  form.addEventListener('change', update, options);
  model.addEventListener('input', clearCopy, options);
  coupon.addEventListener('click', () => {
    if (packages[packageSelect.value].from) return;
    applied = !applied;
    update();
  }, options);

  root.querySelectorAll('[data-package]').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    packageSelect.value = link.dataset.package;
    update();
  }, options));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    clearCopy();
    const attempt = copyAttempt;
    const lines = [
      'VORTEX WASH · предварительный подбор',
      packages[packageSelect.value].name + ' · класс ' + carClass.value.toUpperCase(),
      model.value.trim(),
      price.textContent + ' · ' + time.textContent,
      applied ? 'В расчёте учтён купон VORTEX15.' : '',
      'Стоимость и время подтверждает студия.',
    ];
    const summary = lines.filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      if (attempt !== copyAttempt || controller.signal.aborted) return;
      copyStatus.textContent = 'Подбор скопирован.';
    } catch {
      if (attempt !== copyAttempt || controller.signal.aborted) return;
      textarea.value = summary;
      fallback.hidden = false;
      textarea.focus();
      textarea.select();
      copyStatus.textContent = 'Текст готов к ручному копированию.';
    }
    copyStatus.hidden = false;
  }, options);

  update();
  form.hidden = false;
  coupon.hidden = false;
  return () => controller.abort();
}

