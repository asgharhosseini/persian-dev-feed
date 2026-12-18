const button = document.querySelector('[data-refresh]');
const notice = document.querySelector('[data-notice]');
let timer;

function showBusy() {
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  notice.textContent = 'در حال دریافت و آماده‌سازی مطالب…';
}

function showError(message) {
  clearTimeout(timer);
  button.disabled = false;
  button.removeAttribute('aria-busy');
  notice.textContent = message;
}

async function poll() {
  try {
    const response = await fetch('/status', { cache: 'no-store' });
    if (!response.ok) throw new Error('Status unavailable');
    const state = await response.json();
    if (state.running) timer = setTimeout(poll, 1800);
    else if (state.error) showError('به‌روزرسانی با خطا روبه‌رو شد. دوباره تلاش کنید.');
    else window.location.reload();
  } catch {
    showError('نتوانستیم وضعیت دریافت را بخوانیم. دوباره تلاش کنید.');
  }
}

button?.addEventListener('click', async () => {
  showBusy();
  try {
    const response = await fetch('/refresh', { method: 'POST', headers: { 'X-Feed-Refresh': '1' } });
    if (!response.ok) throw new Error('Refresh unavailable');
    timer = setTimeout(poll, 900);
  } catch {
    showError('به‌روزرسانی آغاز نشد. دوباره تلاش کنید.');
  }
});

if (button && document.body.dataset.running === 'true') timer = setTimeout(poll, 1800);

for (const copy of document.querySelectorAll('[data-copy-code]')) {
  copy.addEventListener('click', async () => {
    const code = copy.closest('figure')?.querySelector('code');
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = 'کپی شد';
    } catch {
      copy.textContent = 'کپی نشد';
    }
    setTimeout(() => { copy.textContent = 'کپی کد'; }, 1800);
  });
}
