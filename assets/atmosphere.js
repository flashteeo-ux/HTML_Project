/* OBSIDIAN — Atmosphere interactions
   Quiet, physical, and safe when motion is reduced. */
(() => {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const header = document.querySelector('.site-header');
  const hero = document.querySelector('.hero');

  root.classList.add('js');

  const setHeaderState = () => {
    if (!header) return;
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  };

  setHeaderState();
  window.addEventListener('scroll', setHeaderState, { passive: true });

  /* A very small parallax drift on the 3D hero. The model itself stays draggable. */
  if (hero && finePointer.matches && !reduceMotion.matches) {
    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const render = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      hero.style.setProperty('--hero-x', currentX.toFixed(2));
      hero.style.setProperty('--hero-y', currentY.toFixed(2));
      if (Math.abs(targetX - currentX) > 0.01 || Math.abs(targetY - currentY) > 0.01) {
        frame = window.requestAnimationFrame(render);
      } else {
        frame = 0;
      }
    };

    hero.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const rect = hero.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / rect.width - 0.5) * -18;
      targetY = ((event.clientY - rect.top) / rect.height - 0.5) * -10;
      if (!frame) frame = window.requestAnimationFrame(render);
    }, { passive: true });

    hero.addEventListener('pointerleave', () => {
      targetX = 0;
      targetY = 0;
      if (!frame) frame = window.requestAnimationFrame(render);
    }, { passive: true });
  }

  /* Reveal cards as they enter the viewport. Only the first pass, no layout work after. */
  const cards = document.querySelectorAll('.vehicle-grid .vehicle-card, .brand-card, .collection-tile');
  if ('IntersectionObserver' in window && cards.length && !reduceMotion.matches) {
    const reveal = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-arrived');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });

    cards.forEach((card) => {
      card.classList.add('will-arrive');
      reveal.observe(card);
    });
  }

  /* Magnetic buttons and collection tiles: a small, physical reply to the
     pointer. It is disabled for touch, reduced motion and keyboard-only use. */
  if (finePointer.matches && !reduceMotion.matches) {
    document.querySelectorAll('.btn, .collection-tile').forEach((element) => {
      let frame = 0
      let targetX = 0
      let targetY = 0
      let currentX = 0
      let currentY = 0

      const render = () => {
        frame = 0
        currentX += (targetX - currentX) * 0.22
        currentY += (targetY - currentY) * 0.22
        element.style.transform = `translate3d(${currentX.toFixed(2)}px, ${currentY.toFixed(2)}px, 0)`
        if (Math.abs(targetX - currentX) > 0.08 || Math.abs(targetY - currentY) > 0.08) {
          frame = window.requestAnimationFrame(render)
        }
      }

      element.classList.add('is-magnetic')
      element.addEventListener('pointermove', (event) => {
        if (event.pointerType === 'touch') return
        const rect = element.getBoundingClientRect()
        targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 8
        targetY = ((event.clientY - rect.top) / rect.height - 0.5) * 5
        if (!frame) frame = window.requestAnimationFrame(render)
      }, { passive: true })
      element.addEventListener('pointerleave', () => {
        targetX = 0
        targetY = 0
        if (!frame) frame = window.requestAnimationFrame(render)
      }, { passive: true })
    })
  }

  /* Page heroes get a shallow scroll parallax. One image per page, capped at
     28 pixels, and no work when the page is not scrolling. */
  const pageHero = document.querySelector('.page-hero-media')
  if (pageHero && !reduceMotion.matches) {
    let frame = 0
    const render = () => {
      frame = 0
      const shift = Math.min(28, Math.max(0, window.scrollY * 0.045))
      pageHero.style.setProperty('--page-shift', `${shift.toFixed(1)}px`)
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(render)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    render()
  }

  /* A visible pause control for the model ticker. It is created only when the
     ticker can move, so reduced-motion users never get a button without a job. */
  const tickerSections = document.querySelectorAll('.model-ticker-section');
  if (tickerSections.length) {
    const pauseIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z"/></svg>';
    const playIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l11 7-11 7z"/></svg>';

    tickerSections.forEach((section) => {
      const ticker = section.querySelector('.model-ticker');
      const shell = section.querySelector('.model-ticker-shell');
      if (!ticker || !shell) return;

      const baseLabel = ticker.getAttribute('aria-label');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'model-ticker-toggle';
      button.setAttribute('aria-pressed', 'false');

      const setPaused = (paused) => {
        ticker.classList.toggle('is-paused', paused);
        button.setAttribute('aria-pressed', String(paused));
        button.setAttribute('aria-label', paused ? 'Modellnamen starten' : 'Modellnamen anhalten');
        button.title = paused ? 'Modellnamen starten' : 'Modellnamen anhalten';
        button.innerHTML = paused ? playIcon : pauseIcon;
      };

      button.addEventListener('click', () => {
        setPaused(!ticker.classList.contains('is-paused'));
      });

      setPaused(false);
      shell.append(button);

      const syncMotionPreference = () => {
        const reduced = reduceMotion.matches;
        button.hidden = reduced;
        ticker.setAttribute('aria-label', reduced ? 'Modellnamen. Waagerecht scrollbar.' : baseLabel);
        if (reduced) setPaused(false);
      };
      syncMotionPreference();
      if (typeof reduceMotion.addEventListener === 'function') reduceMotion.addEventListener('change', syncMotionPreference);
      else if (typeof reduceMotion.addListener === 'function') reduceMotion.addListener(syncMotionPreference);
    });
  }
})();
