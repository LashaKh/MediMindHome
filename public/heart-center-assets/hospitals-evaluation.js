// The evaluation steps are visible on the slide; this dialog explains the written terms.
(() => {
  const slide = document.getElementById('hospital-parallel-evaluation');
  if (!slide) return;
  const opener = slide.querySelector('[data-heval2-open]');
  if (!opener) return;
  const copy = (en, ka) => `<span class="lang-en">${en}</span><span class="lang-ka">${ka}</span>`;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const easing = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const terms = [
    {
      title: ['Your data belongs to your hospital', 'მონაცემები თქვენს კლინიკას ეკუთვნის'],
      description: ['Your hospital owns its data. Export arrangements are agreed in advance, in writing.', 'მონაცემები თქვენს კლინიკას ეკუთვნის. სისტემიდან მათი გატანის წესს წინასწარ, წერილობით ვათანხმებთ.']
    },
    {
      title: ['Terms agreed before proceeding', 'პირობებს წინასწარ ვათანხმებთ'],
      description: ['Price, support, service scope and any agreed service-level or price-lock terms are documented together before proceeding. The partner offer’s commitment to unlimited ongoing feature delivery remains unchanged.', 'ფასს, მხარდაჭერასა და მომსახურების მოცულობას წინასწარ, წერილობით ვათანხმებთ. თუ მომსახურების დონეს ან ფასის უცვლელად შენარჩუნებასაც შევათანხმებთ, ამასაც წერილობით ვაფიქსირებთ. პარტნიორობის შეთავაზებაში აღწერილი შეუზღუდავი შემდგომი განვითარების ვალდებულება უცვლელია.']
    }
  ];
  const dialog = document.createElement('dialog');
  dialog.className = 'heval2-dialog';
  dialog.id = 'heval2-terms-dialog';
  dialog.setAttribute('aria-labelledby', 'heval2-dialog-title');
  dialog.setAttribute('aria-describedby', 'heval2-dialog-description');
  dialog.setAttribute('data-no-advance', '');
  dialog.innerHTML = `<header class="heval2-dialog-head"><div><h2 id="heval2-dialog-title">${copy('Your rights &amp; terms', 'თქვენი უფლებები და პირობები')}</h2><p id="heval2-dialog-description">${copy('Agreed in writing, before proceeding.', 'პარტნიორობის პირობებს წინასწარ, წერილობით ვათანხმებთ.')}</p></div><button type="button" class="heval2-dialog-close" data-heval2-close aria-label="Close terms / პირობების დახურვა">×</button></header><div class="heval2-dialog-body">${terms.map((term, index) => `<details class="heval2-term"${index === 0 ? ' open' : ''}><summary><span class="heval2-term-number">0${index + 1}</span><span>${copy(...term.title)}</span></summary><p>${copy(...term.description)}</p></details>`).join('')}<p class="heval2-dialog-note">${copy('We build your system in parallel during the first 30 days. Your team tries it on everyday cases while your current system keeps working. After day 30, you decide whether to go ahead. The first 30 days are free.', 'პირველი 30 დღის განმავლობაში თქვენს სისტემას პარალელურად ვაწყობთ. თქვენი გუნდი მას ყოველდღიურ შემთხვევებზე ცდის, არსებული სისტემა კი მუშაობას აგრძელებს. 30-ე დღის შემდეგ გადაწყვეტილებას თქვენ იღებთ. პირველი 30 დღე უფასოა.')}</p></div>`;
  document.body.append(dialog);
  let dialogAnimation;
  let closing = false;
  let priorKeyboard;

  function syncMotion() { slide.dataset.heval2Paused = String(document.hidden || dialog.open); }
  function close(keyboard = false) {
    if (!dialog.open) return;
    if (keyboard || !dialog.animate) { dialog.close(); return; }
    if (closing) return;
    closing = true;
    dialog.dataset.input = 'pointer';
    dialog.dataset.closing = 'true';
    dialogAnimation?.cancel();
    dialogAnimation = dialog.animate(reduced.matches ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 1, transform: 'translateY(0) scale(1)' }, { opacity: 0, transform: 'translateY(10px) scale(.97)' }], { duration: 200, easing });
    dialogAnimation.addEventListener('finish', () => { if (closing) dialog.close(); }, { once: true });
  }
  opener.disabled = false;
  opener.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') event.stopPropagation(); });
  opener.addEventListener('click', event => {
    if (dialog.open) return;
    closing = false;
    delete dialog.dataset.closing;
    dialog.dataset.input = event.detail === 0 ? 'keyboard' : 'pointer';
    priorKeyboard = window.Reveal.getConfig().keyboard;
    window.Reveal.configure({ keyboard: false });
    dialog.querySelectorAll('details').forEach((detail, index) => { detail.open = index === 0; });
    dialog.showModal();
    dialog.scrollTop = 0;
    syncMotion();
    dialog.querySelector('summary').focus({ preventScroll: true });
    if (event.detail !== 0 && dialog.animate) {
      dialogAnimation?.cancel();
      dialogAnimation = dialog.animate(reduced.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: 'translateY(10px) scale(.97)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], { duration: 250, easing });
    }
  });
  dialog.querySelector('[data-heval2-close]').addEventListener('click', event => close(event.detail === 0));
  dialog.addEventListener('keydown', () => { dialog.dataset.input = 'keyboard'; });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) close();
  });
  dialog.addEventListener('close', () => {
    closing = false;
    dialogAnimation?.cancel();
    syncMotion();
    window.Reveal.configure({ keyboard: priorKeyboard });
    opener.focus({ preventScroll: true });
  });
  document.addEventListener('visibilitychange', syncMotion);
  document.addEventListener('keydown', () => { slide.dataset.heval2Input = 'keyboard'; });
  document.addEventListener('pointerdown', () => { slide.dataset.heval2Input = 'pointer'; });
  window.Reveal.on('slidechanged', () => close(true));
  syncMotion();
})();
