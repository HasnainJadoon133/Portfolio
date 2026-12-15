// Lacuna3DScene is loaded globally via scene3d.js so the site also works directly via file://

// =========================================================
// 1. LACUNA TYPEWRITER + STRIKETHROUGH HEADLINE ANIMATION
// =========================================================
function runLacunaTypewriter() {
  const line1El = document.getElementById('type-line-1');
  const line2El = document.getElementById('type-line-2');
  const line3El = document.getElementById('type-line-3');
  if (!line1El || !line2El || !line3El) return;

  const cursor = document.createElement('span');
  cursor.className = 'type-cursor';
  cursor.setAttribute('aria-hidden', 'true');

  const prefix1 = 'Lose the ';
  const strikeWordText = 'script';
  const line2Text = 'lead with';
  const line3Text = 'human impact.';

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function typeAnimation() {
    line1El.textContent = '';
    line2El.textContent = '';
    line3El.textContent = '';

    // Line 1: "Lose the script"
    const spanPrefix = document.createElement('span');
    const spanStrike = document.createElement('span');
    spanStrike.className = 'strike-word';
    line1El.append(spanPrefix, spanStrike, cursor);

    for (const ch of prefix1) {
      spanPrefix.textContent += ch;
      await sleep(48 + Math.random() * 26);
    }
    for (const ch of strikeWordText) {
      spanStrike.textContent += ch;
      await sleep(52 + Math.random() * 28);
    }

    // Pause briefly, then strike through "script" just like Lacuna crosses out "self"
    await sleep(340);
    spanStrike.classList.add('struck');
    await sleep(320);

    // Line 2: "lead with"
    line2El.appendChild(cursor);
    for (const ch of line2Text) {
      line2El.insertBefore(document.createTextNode(ch), cursor);
      await sleep(46 + Math.random() * 26);
    }

    await sleep(180);

    // Line 3: "human impact.█"
    line3El.appendChild(cursor);
    for (const ch of line3Text) {
      line3El.insertBefore(document.createTextNode(ch), cursor);
      await sleep(50 + Math.random() * 28);
    }
  }

  typeAnimation();
}

// =========================================================
// 2. HEADER SCROLL STATE, MOBILE DRAWER & ACTIVE NAV LINK
// =========================================================
function setupNavigation() {
  const header = document.getElementById('site-header');
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const sections = ['about', 'experience', 'skills', 'education']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  const onScroll = () => {
    if (window.scrollY > 24) {
      header.classList.add('scrolled');
    } else {
      header.classList.remove('scrolled');
    }

    const offsetY = window.scrollY + 180;
    let currentId = '';
    for (const sec of sections) {
      if (offsetY >= sec.offsetTop) {
        currentId = sec.id;
      }
    }
    navLinks.forEach((link) => {
      const target = link.getAttribute('href').replace('#', '');
      link.classList.toggle('active', target === currentId);
    });
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (menuBtn && drawer) {
    menuBtn.addEventListener('click', () => {
      const open = drawer.classList.toggle('open');
      menuBtn.setAttribute('aria-expanded', String(open));
      drawer.setAttribute('aria-hidden', String(!open));
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        drawer.classList.remove('open');
        menuBtn.setAttribute('aria-expanded', 'false');
        drawer.setAttribute('aria-hidden', 'true');
      });
    });
  }
}

// =========================================================
// 3. SCROLL REVEAL & 3D TILT INTERACTION
// =========================================================
function setupRevealAndTilt() {
  const reveals = document.querySelectorAll('.reveal');
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          io.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  reveals.forEach((el) => io.observe(el));

  // Subtle 3D perspective tilt on hover for desktop pointers
  const canHover = window.matchMedia('(hover: hover)').matches;
  if (!canHover) return;

  document.querySelectorAll('[data-tilt]').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      const rx = (-y * 5).toFixed(2);
      const ry = (x * 6).toFixed(2);
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg) translateY(-2px)`;
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

// =========================================================
// 4. CLIPBOARD TOAST & CONTACT MAILTO HANDLER
// =========================================================
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2400);
}

function setupActions() {
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const value = btn.getAttribute('data-copy');
      try {
        await navigator.clipboard.writeText(value);
        showToast(`COPIED: ${value}`);
      } catch {
        showToast(value);
      }
    });
  });

  const form = document.getElementById('contact-form');
  const note = document.getElementById('form-note');
  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('sender-name').value.trim();
      const email = document.getElementById('sender-email').value.trim();
      const msg = document.getElementById('sender-message').value.trim();

      const subject = encodeURIComponent(`Portfolio Inquiry from ${name}`);
      const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${msg}`);
      window.location.href = `mailto:hasnainkhanjadoon71@gmail.com?subject=${subject}&body=${body}`;

      if (note) {
        note.textContent = 'Opening your email client with the draft ready...';
      }
      showToast('DRAFT READY IN MAIL APP');
    });
  }
}

// =========================================================
// BOOTSTRAP
// =========================================================
document.addEventListener('DOMContentLoaded', () => {
  const ditherCanvas = document.getElementById('dither-3d-canvas');
  const particleCanvas = document.getElementById('particle-canvas');
  const pixelToggleBtn = document.getElementById('pixel-toggle-btn');

  if (ditherCanvas && particleCanvas && window.Lacuna3DScene) {
    const scene = new window.Lacuna3DScene(ditherCanvas, particleCanvas);
    scene.start();

    if (pixelToggleBtn) {
      pixelToggleBtn.addEventListener('click', () => {
        const label = scene.cyclePixelMode();
        pixelToggleBtn.textContent = `[ PIXEL: ${label} ]`;
        showToast(`3D DITHER MODE: ${label}`);
      });
    }
  }

  runLacunaTypewriter();
  setupNavigation();
  setupRevealAndTilt();
  setupActions();
});
