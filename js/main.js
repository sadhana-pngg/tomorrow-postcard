document.addEventListener('DOMContentLoaded', () => {
  const THEME_STORAGE_KEY = 'tomorrow-postcard-theme';
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const lampToggle = document.getElementById('lamp-toggle');
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');

  function getActiveTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.dataset.theme = 'dark';
    } else {
      delete document.documentElement.dataset.theme;
    }

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_error) {
      // Ignore storage errors in restricted browsing modes
    }

    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', theme === 'dark' ? '#19171B' : '#F4EDE0');
    }

    if (lampToggle) {
      const isDark = theme === 'dark';
      lampToggle.setAttribute('aria-pressed', String(isDark));
      lampToggle.setAttribute(
        'aria-label',
        isDark ? 'Pull lamp cord to switch to light mode' : 'Pull lamp cord to switch to dark mode'
      );
    }
  }

  function toggleTheme() {
    applyTheme(getActiveTheme() === 'dark' ? 'light' : 'dark');
  }

  applyTheme(getActiveTheme());

  if (lampToggle) {
    const PULL_THRESHOLD = 18;
    const DRAG_INTENT_PX = 6;
    let isDragging = false;
    let startY = 0;
    let maxDeltaY = 0;
    let hasCrossedThreshold = false;
    let suppressNextClick = false;
    let quickPullTimer = null;

    function animateQuickPull() {
      if (prefersReducedMotion) {
        return;
      }

      if (quickPullTimer) {
        clearTimeout(quickPullTimer);
      }

      lampToggle.style.setProperty('--pull-offset', '22px');
      quickPullTimer = setTimeout(() => {
        lampToggle.style.removeProperty('--pull-offset');
        quickPullTimer = null;
      }, 150);
    }

    lampToggle.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) {
        return;
      }

      if (quickPullTimer) {
        clearTimeout(quickPullTimer);
        quickPullTimer = null;
      }

      isDragging = true;
      startY = event.clientY;
      maxDeltaY = 0;
      hasCrossedThreshold = false;
      lampToggle.classList.add('is-dragging');

      try {
        lampToggle.setPointerCapture(event.pointerId);
      } catch (_error) {
        // Pointer capture is optional
      }
    });

    lampToggle.addEventListener('pointermove', (event) => {
      if (!isDragging) {
        return;
      }

      const deltaY = Math.max(0, event.clientY - startY);
      maxDeltaY = Math.max(maxDeltaY, deltaY);

      const visualOffset = Math.min(42, deltaY * 0.7);
      lampToggle.style.setProperty('--pull-offset', `${visualOffset}px`);

      if (deltaY >= PULL_THRESHOLD) {
        hasCrossedThreshold = true;
        lampToggle.classList.add('is-armed');
      } else {
        hasCrossedThreshold = false;
        lampToggle.classList.remove('is-armed');
      }
    });

    function finishDrag(event) {
      if (!isDragging) {
        return;
      }

      isDragging = false;
      lampToggle.classList.remove('is-dragging', 'is-armed');
      lampToggle.style.removeProperty('--pull-offset');

      if (maxDeltaY > DRAG_INTENT_PX) {
        suppressNextClick = true;
        setTimeout(() => {
          suppressNextClick = false;
        }, 0);

        if (event.type === 'pointerup' && hasCrossedThreshold) {
          toggleTheme();
        }
      }
    }

    lampToggle.addEventListener('pointerup', finishDrag);
    lampToggle.addEventListener('pointercancel', finishDrag);

    lampToggle.addEventListener('click', () => {
      if (suppressNextClick) {
        suppressNextClick = false;
        return;
      }

      animateQuickPull();
      toggleTheme();
    });
  }

  const messageInput = document.getElementById('demo-message');
  const charCount = document.getElementById('char-count');
  const arrivalReadout = document.getElementById('arrival-readout');

  if (messageInput && charCount && arrivalReadout) {
    function getArrivalDateText() {
      const arrivalDate = new Date();
      arrivalDate.setMonth(arrivalDate.getMonth() + 6);

      return arrivalDate.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    }

    function updateMiniDemo() {
      const length = messageInput.value.length;
      const unit = length === 1 ? 'character' : 'characters';
      charCount.textContent = `${length} ${unit}`;

      const formattedDate = getArrivalDateText();
      if (length > 0) {
        arrivalReadout.textContent = `Draft ready (${length} ${unit}) — estimated arrival: ${formattedDate}`;
      } else {
        arrivalReadout.textContent = `Estimated arrival: ${formattedDate}`;
      }
    }

    updateMiniDemo();
    messageInput.addEventListener('input', updateMiniDemo);
  }

  const waitlistForm = document.getElementById('waitlist-form');
  const waitlistEmail = document.getElementById('waitlist-email');
  const waitlistStatus = document.getElementById('waitlist-status');

  if (waitlistForm && waitlistEmail && waitlistStatus) {
    const submitButton = waitlistForm.querySelector('button[type="submit"]');

    function setWaitlistStatus(message, statusType) {
      waitlistStatus.textContent = message;
      waitlistStatus.classList.remove('is-success', 'is-error');
      if (statusType === 'success') {
        waitlistStatus.classList.add('is-success');
      } else if (statusType === 'error') {
        waitlistStatus.classList.add('is-error');
      }
    }

    waitlistForm.addEventListener('submit', async (event) => {
      event.preventDefault();

      const email = waitlistEmail.value.trim();
      if (!email || !waitlistEmail.checkValidity()) {
        setWaitlistStatus('Please enter a valid email address.', 'error');
        waitlistEmail.focus();
        return;
      }

      const actionUrl = (waitlistForm.getAttribute('action') || '').trim();
      const isPlaceholderAction =
        !actionUrl ||
        actionUrl.includes('YOUR_FORM_ID') ||
        actionUrl.includes('YOUR_ACCESS_KEY');

      if (isPlaceholderAction) {
        setWaitlistStatus(
          `Thanks, ${email}! The form is in preview mode—replace YOUR_FORM_ID in the form action URL (Formspree or Web3Forms) to collect real signups.`,
          'success'
        );
        waitlistForm.reset();
        return;
      }

      if (submitButton) {
        submitButton.disabled = true;
      }
      setWaitlistStatus('Saving your spot on the waitlist...', '');

      try {
        const response = await fetch(actionUrl, {
          method: 'POST',
          body: new FormData(waitlistForm),
          headers: {
            Accept: 'application/json',
          },
        });

        if (response.ok) {
          setWaitlistStatus(
            `You're on the list! We'll notify ${email} when Tomorrow Postcard opens its first print run.`,
            'success'
          );
          waitlistForm.reset();
        } else {
          setWaitlistStatus(
            'Something went wrong while joining the waitlist. Please try again in a moment.',
            'error'
          );
        }
      } catch (_error) {
        setWaitlistStatus(
          'Could not reach the signup service. Please check your connection and try again.',
          'error'
        );
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
        }
      }
    });
  }

  const revealTargets = document.querySelectorAll('main > section, #site-footer');

  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealTargets.length > 0) {
    const observer = new IntersectionObserver(
      (entries, activeObserver) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.remove('reveal-hidden');
            activeObserver.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.08,
        rootMargin: '0px 0px -24px 0px',
      }
    );

    revealTargets.forEach((section) => {
      section.classList.add('reveal');
      const rect = section.getBoundingClientRect();
      if (rect.top >= window.innerHeight * 0.92) {
        section.classList.add('reveal-hidden');
        observer.observe(section);
      }
    });
  }
});
