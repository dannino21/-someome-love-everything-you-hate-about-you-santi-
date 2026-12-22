(() => {
  'use strict';

  const AUDIO_SRC = './assets/musica.mp3';

  const TARGET_VOLUME = 0.65;
  const FADE_DURATION_MS = 1100;

  const scene = document.getElementById('scene');
  const giftButton = document.getElementById('gift-button');
  const replayButton = document.getElementById('replay-button');
  const letterCard = document.getElementById('letter-card');
  const titleClosed = document.getElementById('title-closed');
  const titleOpen = document.getElementById('title-open');
  const audio = document.getElementById('bg-music');
  const canvas = document.getElementById('sparkles-canvas');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let isOpen = false;

  const musicState = {
    available: true,
    isPlaying: false,
    fadeFrameId: null,
  };

  function syncAudioSource() {
    if (!audio) return;
    const currentAttr = audio.getAttribute('src');
    if (currentAttr !== AUDIO_SRC) {
      audio.setAttribute('src', AUDIO_SRC);
    }
  }

  function cancelVolumeFade() {
    if (musicState.fadeFrameId !== null) {
      cancelAnimationFrame(musicState.fadeFrameId);
      musicState.fadeFrameId = null;
    }
  }

  function fadeInVolume(target = TARGET_VOLUME, duration = FADE_DURATION_MS) {
    if (!audio) return;
    cancelVolumeFade();

    const startTime = performance.now();
    audio.volume = 0;

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      audio.volume = Math.min(target, Math.max(0, eased * target));

      if (progress < 1 && !audio.paused) {
        musicState.fadeFrameId = requestAnimationFrame(step);
      } else {
        musicState.fadeFrameId = null;
      }
    }

    musicState.fadeFrameId = requestAnimationFrame(step);
  }

  async function tryPlayMusic({ withFade = true } = {}) {
    if (!audio || !musicState.available || musicState.isPlaying) {
      return false;
    }

    try {
      audio.volume = withFade ? 0 : TARGET_VOLUME;

      const playPromise = audio.play();
      if (playPromise !== undefined) {
        await playPromise;
      }

      musicState.isPlaying = true;
      if (withFade) {
        fadeInVolume();
      }
      return true;
    } catch (err) {
      if (err && (err.name === 'NotSupportedError' || audio.error)) {
        musicState.available = false;
      }
      musicState.isPlaying = false;
      return false;
    }
  }

  function initAudio() {
    if (!audio) return;
    syncAudioSource();
    audio.loop = true;

    audio.addEventListener('error', () => {
      musicState.available = false;
      musicState.isPlaying = false;
    });
  }

  const ctx = canvas ? canvas.getContext('2d') : null;
  let viewportWidth = window.innerWidth;
  let viewportHeight = window.innerHeight;
  const ambientParticles = [];
  const burstParticles = [];

  const STAR_COLORS = ['#FFD700', '#FFF176', '#FFCA28', '#BBDEFB', '#FFFFFF'];

  function resizeCanvas() {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    canvas.width = Math.floor(viewportWidth * dpr);
    canvas.height = Math.floor(viewportHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createAmbientParticles() {
    ambientParticles.length = 0;
    const count = prefersReducedMotion ? 10 : Math.min(28, Math.max(14, Math.floor(viewportWidth / 48)));

    for (let i = 0; i < count; i += 1) {
      ambientParticles.push({
        x: Math.random() * viewportWidth,
        y: Math.random() * viewportHeight,
        size: 2.2 + Math.random() * 4.2,
        speedY: 0.14 + Math.random() * 0.28,
        driftX: (Math.random() - 0.5) * 0.22,
        phase: Math.random() * Math.PI * 2,
        phaseSpeed: 0.015 + Math.random() * 0.02,
        isStar: Math.random() > 0.45,
        color: Math.random() > 0.25 ? '#FFD700' : '#FFFFFF',
      });
    }
  }

  function drawStarShape(context, x, y, outerRadius, rotation, fillStyle, alpha) {
    const innerRadius = outerRadius * 0.44;
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.globalAlpha = alpha;
    context.fillStyle = fillStyle;

    context.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const angle = (Math.PI / 5) * i - Math.PI / 2;
      const r = i % 2 === 0 ? outerRadius : innerRadius;
      const px = Math.cos(angle) * r;
      const py = Math.sin(angle) * r;
      if (i === 0) {
        context.moveTo(px, py);
      } else {
        context.lineTo(px, py);
      }
    }
    context.closePath();
    context.fill();
    context.restore();
  }

  function spawnStarBurst(originX, originY) {
    if (!ctx || prefersReducedMotion) return;

    const total = 44;
    for (let i = 0; i < total; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.15;
      const speed = 3.2 + Math.random() * 6.8;

      burstParticles.push({
        x: originX + (Math.random() - 0.5) * 44,
        y: originY + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        gravity: 0.12 + Math.random() * 0.05,
        drag: 0.985,
        size: 5 + Math.random() * 8,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.16,
        alpha: 1,
        decay: 0.011 + Math.random() * 0.01,
        color: STAR_COLORS[Math.floor(Math.random() * STAR_COLORS.length)],
        isStar: Math.random() > 0.2,
      });
    }
  }

  function renderCanvas() {
    if (!ctx) return;

    ctx.clearRect(0, 0, viewportWidth, viewportHeight);

    for (let i = 0; i < ambientParticles.length; i += 1) {
      const p = ambientParticles[i];
      if (!prefersReducedMotion) {
        p.y -= p.speedY;
        p.x += p.driftX;
        p.phase += p.phaseSpeed;

        if (p.y < -12) {
          p.y = viewportHeight + 12;
          p.x = Math.random() * viewportWidth;
        }
        if (p.x < -12) p.x = viewportWidth + 12;
        if (p.x > viewportWidth + 12) p.x = -12;
      }

      const alpha = 0.22 + (Math.sin(p.phase) * 0.5 + 0.5) * 0.36;
      if (p.isStar) {
        drawStarShape(ctx, p.x, p.y, p.size, p.phase * 0.5, p.color, alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    for (let i = burstParticles.length - 1; i >= 0; i -= 1) {
      const b = burstParticles[i];
      b.vx *= b.drag;
      b.vy = b.vy * b.drag + b.gravity;
      b.x += b.vx;
      b.y += b.vy;
      b.rotation += b.rotationSpeed;
      b.alpha -= b.decay;

      if (b.alpha <= 0.01) {
        burstParticles.splice(i, 1);
        continue;
      }

      if (b.isStar) {
        drawStarShape(ctx, b.x, b.y, b.size, b.rotation, b.color, b.alpha);
      } else {
        ctx.save();
        ctx.globalAlpha = b.alpha;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.size * 0.42, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    requestAnimationFrame(renderCanvas);
  }

  function openGift() {
    if (isOpen) return;
    isOpen = true;

    if (musicState.available && !musicState.isPlaying) {
      tryPlayMusic({ withFade: true });
    }

    if (giftButton) {
      const rect = giftButton.getBoundingClientRect();
      spawnStarBurst(rect.left + rect.width / 2, rect.top + rect.height * 0.36);
    }

    scene.classList.add('is-open');
    giftButton.setAttribute('aria-expanded', 'true');
    letterCard.setAttribute('aria-hidden', 'false');
    titleClosed.setAttribute('aria-hidden', 'true');
    titleOpen.setAttribute('aria-hidden', 'false');
    replayButton.setAttribute('aria-hidden', 'false');
    replayButton.setAttribute('tabindex', '0');
  }

  function closeGift() {
    if (!isOpen) return;
    isOpen = false;

    scene.classList.remove('is-open');
    giftButton.setAttribute('aria-expanded', 'false');
    letterCard.setAttribute('aria-hidden', 'true');
    titleClosed.setAttribute('aria-hidden', 'false');
    titleOpen.setAttribute('aria-hidden', 'true');
    replayButton.setAttribute('aria-hidden', 'true');
    replayButton.setAttribute('tabindex', '-1');

    giftButton.focus({ preventScroll: true });
  }

  function onActivateKey(element, handler) {
    element.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handler();
      }
    });
  }

  function initInteractions() {
    if (giftButton) {
      giftButton.addEventListener('click', openGift);
      onActivateKey(giftButton, openGift);
    }

    if (replayButton) {
      replayButton.addEventListener('click', closeGift);
      onActivateKey(replayButton, closeGift);
    }
  }

  resizeCanvas();
  createAmbientParticles();
  renderCanvas();
  initInteractions();
  initAudio();

  window.addEventListener('resize', () => {
    resizeCanvas();
    createAmbientParticles();
  });
})();
