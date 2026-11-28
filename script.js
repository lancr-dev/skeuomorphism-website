(() => {
  const reducedMotionQuery = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  );
  const prefersReducedMotion = () => reducedMotionQuery.matches;

  const restartClass = (el, className, durationMs) => {
    if (!el || prefersReducedMotion()) return;
    el.classList.remove(className);
    void el.offsetWidth;
    el.classList.add(className);

    if (durationMs) {
      window.clearTimeout(el._animTimer);
      el._animTimer = window.setTimeout(() => {
        el.classList.remove(className);
      }, durationMs);
    }
  };

  /* ========================================================================
     1. Synthesized Tactile Mechanical Audio (Web Audio API, opt-in)
     ======================================================================== */
  const createFoleyEngine = () => {
    let ctx = null;
    let enabled = false;
    let dialToneFactor = 0.4;
    let lastTickTime = 0;

    const ensureContext = () => {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    };

    const makeNoiseBuffer = (audioCtx, seconds) => {
      const length = Math.max(1, Math.floor(audioCtx.sampleRate * seconds));
      const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    };

    const playTone = (startHz, endHz, duration, gainPeak, type = 'triangle', delay = 0) => {
      if (!enabled) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + delay;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startHz, now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(25, endHz),
        now + duration
      );

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.01);
    };

    const playFilteredNoise = (
      duration,
      filterType,
      freqStart,
      freqEnd,
      gainPeak,
      q = 1.2,
      delay = 0
    ) => {
      if (!enabled) return;
      const audioCtx = ensureContext();
      if (!audioCtx) return;

      const now = audioCtx.currentTime + delay;
      const src = audioCtx.createBufferSource();
      src.buffer = makeNoiseBuffer(audioCtx, duration);

      const filter = audioCtx.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(q, now);
      filter.frequency.setValueAtTime(freqStart, now);
      if (freqEnd !== freqStart) {
        filter.frequency.exponentialRampToValueAtTime(
          Math.max(40, freqEnd),
          now + duration
        );
      }

      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.012, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);
      src.start(now);
      src.stop(now + duration + 0.01);
    };

    return {
      isEnabled: () => enabled,
      setDialToneFactor: (factor) => {
        dialToneFactor = Math.min(1, Math.max(0, factor));
      },
      setEnabled: (next) => {
        enabled = Boolean(next);
        if (enabled) {
          ensureContext();
          playTone(540, 260, 0.045, 0.06, 'triangle');
        }
      },
      shutter: () => {
        playFilteredNoise(0.032, 'bandpass', 2400, 1100, 0.12, 1.4, 0);
        playTone(170, 72, 0.055, 0.1, 'sine', 0);
        playFilteredNoise(0.025, 'highpass', 1800, 1200, 0.08, 1.0, 0.048);
      },
      toggleSwitch: (isOn) => {
        const base = isOn ? 560 : 410;
        playTone(base, base * 0.38, 0.048, 0.09, 'triangle', 0);
        playFilteredNoise(0.02, 'bandpass', 1900, 900, 0.05, 1.5, 0.008);
      },
      detent: (stepRatio = dialToneFactor) => {
        const pitch = 320 + stepRatio * 460;
        playTone(pitch, pitch * 0.52, 0.034, 0.065, 'triangle', 0);
        playFilteredNoise(0.014, 'highpass', 2200, 2200, 0.035, 1.0, 0);
      },
      tick: () => {
        const now = performance.now();
        if (now - lastTickTime < 42) return;
        lastTickTime = now;
        const pitch = 280 + dialToneFactor * 260;
        playTone(pitch, pitch * 0.65, 0.018, 0.025, 'sine', 0);
      },
      page: () => {
        playFilteredNoise(0.15, 'bandpass', 1100, 2100, 0.045, 0.9, 0);
      },
      drawer: (opening) => {
        playFilteredNoise(
          0.17,
          'lowpass',
          opening ? 480 : 620,
          opening ? 760 : 340,
          0.075,
          0.8,
          0
        );
        playTone(opening ? 135 : 105, 62, 0.065, 0.06, 'sine', 0.12);
      },
      stamp: () => {
        playTone(125, 48, 0.085, 0.12, 'sine', 0);
        playFilteredNoise(0.04, 'lowpass', 720, 260, 0.07, 1.0, 0);
      },
      paperFlick: () => {
        playFilteredNoise(0.065, 'bandpass', 1600, 950, 0.055, 1.1, 0);
      },
      woodTap: () => {
        playTone(340, 175, 0.04, 0.06, 'triangle', 0);
      },
      clipPing: () => {
        playTone(1180, 740, 0.05, 0.038, 'sine', 0);
      },
    };
  };

  const foley = createFoleyEngine();

  // Sync all audio toggle buttons (header plaque + workshop board)
  const audioButtons = Array.from(
    document.querySelectorAll('[data-audio-toggle]')
  );

  const syncAudioButtons = () => {
    const isOn = foley.isEnabled();
    audioButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(isOn));
      const headerLabel = btn.querySelector('.audio-toggle-label');
      if (headerLabel) {
        headerLabel.textContent = isOn ? 'Sound: On' : 'Sound: Off';
      }
      const panelLabel = btn.querySelector('.panel-audio-text');
      if (panelLabel) {
        panelLabel.textContent = isOn ? 'AUDIO: ON' : 'AUDIO: OFF';
      }
    });
  };

  audioButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      foley.setEnabled(!foley.isEnabled());
      syncAudioButtons();
    });
  });

  /* ========================================================================
     2. Scroll Progress, Sticky Nav, Scroll Spy & Hero Desk Parallax
     ======================================================================== */
  const header = document.querySelector('.site-header');
  const stickyNav = document.querySelector('[data-sticky-nav]');
  const progressBar = document.querySelector('[data-scroll-progress]');
  const hero = document.querySelector('.hero');
  const navLinks = Array.from(document.querySelectorAll('[data-nav-link]'));
  const trackedSections = Array.from(
    document.querySelectorAll('section[data-section]')
  );

  let scrollTicking = false;

  const setActiveTab = (sectionKey) => {
    navLinks.forEach((link) => {
      const match = link.dataset.navLink === sectionKey;
      link.classList.toggle('is-active', match);
      if (match) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  };

  const updateScrollEffects = () => {
    scrollTicking = false;
    const scrollY = window.scrollY || window.pageYOffset;
    const docHeight =
      document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollY / docHeight)) : 0;

    if (progressBar) {
      progressBar.style.setProperty('--read-progress', progress.toFixed(4));
    }

    if (header && stickyNav) {
      const isStuck = header.getBoundingClientRect().bottom <= 0;
      stickyNav.classList.toggle('is-stuck', isStuck);
    }

    if (hero && !prefersReducedMotion()) {
      const heroHeight = hero.offsetHeight || 720;
      const heroRatio = Math.min(1, Math.max(0, scrollY / heroHeight));
      hero.style.setProperty('--hero-scroll', heroRatio.toFixed(4));
    } else if (hero) {
      hero.style.setProperty('--hero-scroll', '0');
    }

    if (trackedSections.length) {
      const probeLine = Math.min(260, window.innerHeight * 0.32);
      let activeKey = trackedSections[0].dataset.section;

      if (scrollY > 16) {
        for (const section of trackedSections) {
          const rect = section.getBoundingClientRect();
          if (rect.top <= probeLine) {
            activeKey = section.dataset.section;
          }
        }

        if (docHeight > 0 && scrollY >= docHeight - 24) {
          activeKey =
            trackedSections[trackedSections.length - 1].dataset.section;
        }
      }

      setActiveTab(activeKey);
    }
  };

  const onScrollOrResize = () => {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateScrollEffects);
    }
  };

  window.addEventListener('scroll', onScrollOrResize, { passive: true });
  window.addEventListener('resize', onScrollOrResize, { passive: true });
  updateScrollEffects();

  /* ========================================================================
     3. Scroll Reveal Animations (One-shot IntersectionObserver)
     ======================================================================== */
  const revealNodes = Array.from(document.querySelectorAll('[data-reveal]'));

  if (revealNodes.length) {
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
      revealNodes.forEach((node) => node.classList.add('is-visible'));
    } else {
      const revealObserver = new IntersectionObserver(
        (entries, observer) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-visible');
              observer.unobserve(entry.target);
            }
          });
        },
        {
          threshold: 0.12,
          rootMargin: '0px 0px -6% 0px',
        }
      );

      revealNodes.forEach((node) => {
        const rect = node.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.92 && rect.bottom > 0) {
          node.classList.add('is-instant', 'is-visible');
        } else {
          revealObserver.observe(node);
        }
      });
    }
  }

  /* ========================================================================
     4. Hero Ambient Desk Light & Interactive Desk Objects
     ======================================================================== */
  if (
    hero &&
    window.matchMedia('(pointer: fine)').matches &&
    !prefersReducedMotion()
  ) {
    let targetX = 12;
    let targetY = 3;
    let currentX = 12;
    let currentY = 3;
    let lightFrame = null;

    const animateLight = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      hero.style.setProperty('--light-x', `${currentX.toFixed(2)}%`);
      hero.style.setProperty('--light-y', `${currentY.toFixed(2)}%`);

      if (
        Math.abs(targetX - currentX) > 0.08 ||
        Math.abs(targetY - currentY) > 0.08
      ) {
        lightFrame = window.requestAnimationFrame(animateLight);
      } else {
        lightFrame = null;
      }
    };

    hero.addEventListener('pointermove', (event) => {
      const rect = hero.getBoundingClientRect();
      const relX = (event.clientX - rect.left) / rect.width;
      const relY = (event.clientY - rect.top) / rect.height;
      targetX = 8 + relX * 22;
      targetY = 2 + relY * 18;
      if (!lightFrame) {
        lightFrame = window.requestAnimationFrame(animateLight);
      }
    });

    hero.addEventListener('pointerleave', () => {
      targetX = 12;
      targetY = 3;
      if (!lightFrame) {
        lightFrame = window.requestAnimationFrame(animateLight);
      }
    });
  }

  const heroHint = document.querySelector('[data-hero-hint]');
  const setHeroHint = (message) => {
    if (heroHint) {
      heroHint.textContent = message;
    }
  };

  // Desk Field Notes notebook shortcut
  const deskNotebook = document.querySelector('[data-desk-notebook]');
  if (deskNotebook) {
    deskNotebook.addEventListener('click', () => {
      foley.page();
      setHeroHint('Opening the field notes on the desk.');
      const aboutSection = document.getElementById('about');
      if (aboutSection) {
        aboutSection.scrollIntoView({
          behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        });
      }
    });
  }

  // Hanging manila tag pendulum
  const deskTag = document.querySelector('[data-desk-tag]');
  const deskTagText = document.querySelector('[data-desk-tag-text]');
  if (deskTag && deskTagText) {
    const tagNotes = [
      'PLEASE TOUCH',
      'FEEL THE GRAIN',
      'TRY THE DIAL ↓',
      'CRAFTED IN CSS',
    ];
    let tagIndex = 0;

    deskTag.addEventListener('mouseenter', () => {
      restartClass(deskTag, 'is-swinging', 1050);
    });

    deskTag.addEventListener('click', () => {
      tagIndex = (tagIndex + 1) % tagNotes.length;
      deskTagText.textContent = tagNotes[tagIndex];
      restartClass(deskTag, 'is-swinging', 1050);
      foley.paperFlick();
      setHeroHint(`The hanging paper tag sways: “${tagNotes[tagIndex]}.”`);
    });
  }

  // Experiment No. 01 desk rotary dial
  const deskDial = document.querySelector('[data-desk-dial]');
  const deskDialCaption = document.querySelector('[data-desk-dial-caption]');
  if (deskDial && deskDialCaption) {
    const dialStops = [
      'TURN THE DIAL',
      'ANGLE 045°',
      'ANGLE 090°',
      'BRASS DETENT',
      'FINE GRAIN',
      'FULL TENSION',
      'SPRING LOCK',
      'ZERO RESET',
    ];
    let deskDialStep = 0;

    deskDial.addEventListener('click', () => {
      deskDialStep += 1;
      const stopIndex = deskDialStep % dialStops.length;
      deskDial.style.setProperty('--desk-dial-deg', `${deskDialStep * 45}deg`);
      deskDialCaption.textContent = dialStops[stopIndex];
      foley.detent(stopIndex / (dialStops.length - 1));
      setHeroHint(
        `Experiment No. 01 clicks into place — ${dialStops[stopIndex].toLowerCase()}.`
      );
    });
  }

  // Drafting pencil roll
  const deskPencil = document.querySelector('[data-desk-pencil]');
  if (deskPencil) {
    deskPencil.addEventListener('click', () => {
      restartClass(deskPencil, 'is-rolling', 850);
      foley.woodTap();
      setHeroHint('The drafting pencil rolls slightly across the walnut grain.');
    });
  }

  /* ========================================================================
     5. Section 01: Interactive Turning Notebook Spread
     ======================================================================== */
  const notebook = document.querySelector('[data-notebook]');
  if (notebook) {
    const spreads = Array.from(notebook.querySelectorAll('[data-spread]'));
    const prevBtn = notebook.querySelector('[data-notebook-prev]');
    const nextBtn = notebook.querySelector('[data-notebook-next]');
    const status = notebook.querySelector('[data-notebook-status]');
    const paperclip = notebook.querySelector('[data-paperclip]');
    let currentSpread = 0;

    const showSpread = (nextIndex, direction) => {
      if (
        nextIndex < 0 ||
        nextIndex >= spreads.length ||
        nextIndex === currentSpread
      ) {
        return;
      }

      currentSpread = nextIndex;
      spreads.forEach((pair, idx) => {
        const active = idx === currentSpread;
        pair.classList.toggle('is-active', active);
        pair.setAttribute('aria-hidden', String(!active));
      });

      if (prevBtn) prevBtn.disabled = currentSpread === 0;
      if (nextBtn) nextBtn.disabled = currentSpread === spreads.length - 1;
      if (status) {
        status.textContent = `Spread ${currentSpread + 1} of ${spreads.length}`;
      }

      notebook.classList.remove('is-turning-next', 'is-turning-prev');
      if (direction) {
        restartClass(
          notebook,
          direction === 'next' ? 'is-turning-next' : 'is-turning-prev',
          500
        );
      }
      foley.page();
    };

    if (prevBtn) {
      prevBtn.addEventListener('click', () =>
        showSpread(currentSpread - 1, 'prev')
      );
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () =>
        showSpread(currentSpread + 1, 'next')
      );
    }

    if (paperclip) {
      paperclip.addEventListener('click', () => {
        restartClass(paperclip, 'is-wiggling', 550);
        foley.clipPing();
      });
    }
  }

  /* ========================================================================
     6. Section 02: Smooth Sliding Collection Drawers
     ======================================================================== */
  const drawers = Array.from(document.querySelectorAll('[data-drawer]'));
  const drawerAnims = new WeakMap();

  const closeDrawerSmooth = (drawer) => {
    const body = drawer.querySelector('.explore-drawer-body');
    const content = drawer.querySelector('.explore-drawer-content');

    const prevAnim = drawerAnims.get(drawer);
    if (prevAnim) prevAnim.cancel();

    if (
      !body ||
      prefersReducedMotion() ||
      typeof body.animate !== 'function'
    ) {
      drawer.open = false;
      return;
    }

    const startHeight = body.offsetHeight;
    const anim = body.animate(
      { height: [`${startHeight}px`, '0px'] },
      { duration: 300, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }
    );
    drawerAnims.set(drawer, anim);

    if (content && typeof content.animate === 'function') {
      content.animate(
        [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0.45, transform: 'translateY(-10px)' },
        ],
        { duration: 240, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }
      );
    }

    anim.onfinish = () => {
      drawer.open = false;
      body.style.height = '';
      drawerAnims.delete(drawer);
    };
    anim.oncancel = () => {
      body.style.height = '';
      drawerAnims.delete(drawer);
    };
  };

  const openDrawerSmooth = (drawer) => {
    const body = drawer.querySelector('.explore-drawer-body');
    const content = drawer.querySelector('.explore-drawer-content');

    // Close sibling drawers smoothly
    drawers.forEach((other) => {
      if (other !== drawer && other.open) {
        closeDrawerSmooth(other);
      }
    });

    const prevAnim = drawerAnims.get(drawer);
    if (prevAnim) prevAnim.cancel();

    drawer.open = true;

    if (
      !body ||
      prefersReducedMotion() ||
      typeof body.animate !== 'function'
    ) {
      return;
    }

    const endHeight = body.scrollHeight;
    const anim = body.animate(
      { height: ['0px', `${endHeight}px`] },
      { duration: 360, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }
    );
    drawerAnims.set(drawer, anim);

    if (content && typeof content.animate === 'function') {
      content.animate(
        [
          { opacity: 0.4, transform: 'translateY(-12px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 340, easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)' }
      );
    }

    anim.onfinish = () => {
      body.style.height = '';
      drawerAnims.delete(drawer);
    };
    anim.oncancel = () => {
      body.style.height = '';
      drawerAnims.delete(drawer);
    };
  };

  drawers.forEach((drawer) => {
    const summary = drawer.querySelector('summary');
    if (!summary) return;

    summary.addEventListener('click', (event) => {
      event.preventDefault();
      if (drawer.open) {
        foley.drawer(false);
        closeDrawerSmooth(drawer);
      } else {
        foley.drawer(true);
        openDrawerSmooth(drawer);
      }
    });
  });

  /* ========================================================================
     7. Section 03: Interactive Comparison Ledger & Flat/Tactile Toggle
     ======================================================================== */
  const comparisonBoard = document.querySelector('[data-comparison-board]');
  if (comparisonBoard) {
    const modeBtn = comparisonBoard.querySelector('[data-ledger-mode]');
    const modeLabel = comparisonBoard.querySelector('[data-ledger-mode-label]');
    const specimenBtn = comparisonBoard.querySelector('[data-specimen-button]');
    const specimenSlider = comparisonBoard.querySelector(
      '[data-specimen-slider]'
    );
    const specimenTab = comparisonBoard.querySelector('[data-specimen-tab]');
    const specimenDial = comparisonBoard.querySelector('[data-specimen-dial]');

    if (modeBtn && modeLabel) {
      modeBtn.addEventListener('click', () => {
        const isFlat = comparisonBoard.classList.toggle('is-flat-mode');
        modeBtn.setAttribute('aria-pressed', String(isFlat));
        modeLabel.textContent = isFlat ? 'Surface: Flat' : 'Surface: Tactile';
        foley.toggleSwitch(!isFlat);
      });
    }

    if (specimenBtn) {
      let btnResetTimer;
      specimenBtn.addEventListener('click', () => {
        foley.toggleSwitch(true);
        specimenBtn.classList.add('is-pressed');
        specimenBtn.textContent = 'Pressed';
        window.clearTimeout(btnResetTimer);
        btnResetTimer = window.setTimeout(() => {
          specimenBtn.classList.remove('is-pressed');
          specimenBtn.textContent = 'Press';
        }, 520);
      });
    }

    if (specimenSlider) {
      specimenSlider.addEventListener('input', () => {
        foley.tick();
      });
    }

    if (specimenTab) {
      specimenTab.addEventListener('click', () => {
        const expanded = specimenTab.getAttribute('aria-expanded') === 'true';
        specimenTab.setAttribute('aria-expanded', String(!expanded));
        foley.paperFlick();
      });
    }

    if (specimenDial) {
      let miniAngle = 0;
      specimenDial.addEventListener('click', () => {
        miniAngle += 45;
        specimenDial.style.setProperty('--mini-dial-deg', `${miniAngle}deg`);
        foley.detent(((miniAngle / 45) % 8) / 7);
      });
    }
  }

  /* ========================================================================
     8. Section 04: Interactive Hardware Workshop Panel
     ======================================================================== */
  const panel = document.querySelector('.workshop-panel');

  if (panel) {
    const shutter = panel.querySelector('[data-shutter]');
    const shutterModule = panel.querySelector('#workshop-shutter');
    const shutterStatus = panel.querySelector('[data-shutter-status]');
    const frameCounter = panel.querySelector('[data-frame-counter]');

    const lamp = panel.querySelector('[data-lamp]');
    const lampStatus = panel.querySelector('[data-lamp-status]');
    const panelIndicator = panel.querySelector('.workshop-panel-indicator');

    const level = panel.querySelector('[data-level]');
    const levelOutput = panel.querySelector('[data-level-output]');
    const vuNeedle = panel.querySelector('[data-vu-needle]');
    const vuMeter = panel.querySelector('.vu-meter');

    const rotaryDial = panel.querySelector('[data-rotary-dial]');
    const dialScale = panel.querySelector('[data-dial-scale]');
    const dialStatus = panel.querySelector('[data-dial-status]');

    // Module 01: Camera Shutter + Mechanical Frame Counter
    if (shutter && shutterStatus) {
      let pressCount = 0;
      let releaseTimer;
      let flashTimer;

      shutter.addEventListener('click', () => {
        pressCount += 1;
        shutterStatus.textContent = `Shutter pressed ${pressCount} ${
          pressCount === 1 ? 'time' : 'times'
        }`;

        if (frameCounter) {
          frameCounter.textContent = String(pressCount % 100).padStart(2, '0');
          restartClass(frameCounter, 'is-ticking', 220);
        }

        window.clearTimeout(releaseTimer);
        shutter.classList.add('is-pressed');
        releaseTimer = window.setTimeout(() => {
          shutter.classList.remove('is-pressed');
        }, 180);

        if (shutterModule && !prefersReducedMotion()) {
          window.clearTimeout(flashTimer);
          shutterModule.classList.add('is-flashing');
          flashTimer = window.setTimeout(() => {
            shutterModule.classList.remove('is-flashing');
          }, 220);
        }

        foley.shutter();
      });
    }

    // Module 02: Panel Lamp Switch (illuminates the entire control panel)
    if (lamp && lampStatus && panelIndicator) {
      const updateLamp = (playSound = false) => {
        panel.classList.toggle('is-lamp-on', lamp.checked);
        lampStatus.textContent = lamp.checked
          ? 'Lamp on — dimmer linked to fader'
          : 'Lamp off';
        panelIndicator.textContent = lamp.checked ? 'LAMP ON' : 'LAMP OFF';
        if (playSound) {
          foley.toggleSwitch(lamp.checked);
        }
      };

      lamp.addEventListener('change', () => updateLamp(true));
      updateLamp(false);
    }

    // Module 03: Studio Fader + Analog VU Meter + Lamp Dimmer
    if (level && levelOutput) {
      let lastSoundBucket = Math.round(Number(level.value) / 5);

      const updateLevel = (playSound = false) => {
        const val = Number(level.value);
        levelOutput.value = String(val);
        levelOutput.textContent = String(val);
        level.style.setProperty('--level-pct', `${val}%`);

        // Couple studio level to the overhead tungsten lamp intensity
        const intensity = 0.28 + (val / 100) * 0.72;
        panel.style.setProperty('--lamp-intensity', intensity.toFixed(3));

        // Drive analog VU needle (-44deg to +44deg)
        if (vuNeedle) {
          const deg = -44 + (val / 100) * 88;
          vuNeedle.style.setProperty('--needle-deg', `${deg.toFixed(1)}deg`);
        }

        if (vuMeter) {
          vuMeter.classList.toggle('is-peak', val >= 85);
        }

        if (playSound) {
          const bucket = Math.round(val / 5);
          if (bucket !== lastSoundBucket) {
            lastSoundBucket = bucket;
            foley.tick();
          }
        }
      };

      level.addEventListener('input', () => updateLevel(true));
      level.addEventListener('change', () => updateLevel(false));
      updateLevel(false);
    }

    // Module 04: Precision Knurled Rotary Dial (pointer drag, click, keyboard)
    if (rotaryDial && dialStatus) {
      const MAX_NOTCH = 10;
      const notchLabels = [
        'Zero stop',
        'Heavy thud',
        'Deep click',
        'Warm detent',
        'Medium click',
        'Balanced stop',
        'Taut brass',
        'Fine notch',
        'Crisp click',
        'Bright stop',
        'Full tension',
      ];
      const scaleTicks = dialScale
        ? Array.from(dialScale.querySelectorAll('span'))
        : [];
      let notch = 4;

      const renderDial = (playSound = false) => {
        const clamped = Math.min(MAX_NOTCH, Math.max(0, Math.round(notch)));
        const changed = clamped !== notch;
        notch = clamped;

        const deg = -135 + notch * 27;
        rotaryDial.style.setProperty('--dial-deg', `${deg}deg`);
        rotaryDial.setAttribute('aria-valuenow', String(notch));
        rotaryDial.setAttribute(
          'aria-valuetext',
          `Notch ${notch} of ${MAX_NOTCH}, ${notchLabels[notch]}`
        );

        dialStatus.textContent = `Notch ${String(notch).padStart(2, '0')} · ${
          notchLabels[notch]
        }`;

        scaleTicks.forEach((tick, idx) => {
          tick.classList.toggle('is-lit', idx <= notch);
        });

        const ratio = notch / MAX_NOTCH;
        foley.setDialToneFactor(ratio);

        if (playSound) {
          foley.detent(ratio);
        }
        return changed;
      };

      const stepNotch = (nextValue) => {
        const clamped = Math.min(MAX_NOTCH, Math.max(0, Math.round(nextValue)));
        if (clamped !== notch) {
          notch = clamped;
          renderDial(true);
        }
      };

      let pointerActive = false;
      let movedDuringDrag = false;
      let dragStartY = 0;
      let dragStartX = 0;
      let dragStartNotch = notch;

      rotaryDial.addEventListener('pointerdown', (event) => {
        pointerActive = true;
        movedDuringDrag = false;
        dragStartY = event.clientY;
        dragStartX = event.clientX;
        dragStartNotch = notch;
        rotaryDial.classList.add('is-dragging');
        if (rotaryDial.setPointerCapture) {
          rotaryDial.setPointerCapture(event.pointerId);
        }
      });

      rotaryDial.addEventListener('pointermove', (event) => {
        if (!pointerActive) return;
        const delta =
          (dragStartY - event.clientY) + (event.clientX - dragStartX) * 0.6;
        if (Math.abs(delta) > 6) {
          movedDuringDrag = true;
        }
        const steps = Math.round(delta / 16);
        stepNotch(dragStartNotch + steps);
      });

      const endPointerDrag = (event) => {
        if (!pointerActive) return;
        pointerActive = false;
        rotaryDial.classList.remove('is-dragging');
        if (
          event &&
          rotaryDial.hasPointerCapture &&
          rotaryDial.hasPointerCapture(event.pointerId)
        ) {
          rotaryDial.releasePointerCapture(event.pointerId);
        }
        if (!movedDuringDrag) {
          const next = notch >= MAX_NOTCH ? 0 : notch + 1;
          notch = next;
          renderDial(true);
        }
      };

      rotaryDial.addEventListener('pointerup', endPointerDrag);
      rotaryDial.addEventListener('pointercancel', endPointerDrag);

      rotaryDial.addEventListener('keydown', (event) => {
        switch (event.key) {
          case 'ArrowUp':
          case 'ArrowRight':
            event.preventDefault();
            stepNotch(notch + 1);
            break;
          case 'ArrowDown':
          case 'ArrowLeft':
            event.preventDefault();
            stepNotch(notch - 1);
            break;
          case 'PageUp':
            event.preventDefault();
            stepNotch(notch + 2);
            break;
          case 'PageDown':
            event.preventDefault();
            stepNotch(notch - 2);
            break;
          case 'Home':
            event.preventDefault();
            stepNotch(0);
            break;
          case 'End':
            event.preventDefault();
            stepNotch(MAX_NOTCH);
            break;
          case 'Enter':
          case ' ':
            event.preventDefault();
            notch = notch >= MAX_NOTCH ? 0 : notch + 1;
            renderDial(true);
            break;
          default:
            break;
        }
      });

      renderDial(false);
    }
  }

  /* ========================================================================
     9. Section 05: Re-stampable Rubber Stamp
     ======================================================================== */
  const closingStamp = document.querySelector('[data-closing-stamp]');
  if (closingStamp) {
    closingStamp.addEventListener('click', () => {
      const randomAngle = (-16 + Math.random() * 9).toFixed(1);
      closingStamp.style.setProperty('--stamp-angle', `${randomAngle}deg`);
      restartClass(closingStamp, 'is-restamping', 380);
      foley.stamp();
    });
  }
})();
