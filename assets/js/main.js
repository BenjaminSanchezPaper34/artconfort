/* ==========================================================================
   ART & CONFORT — interactions
   - Diaporamas (fondu, flèches, swipe, autoplay pour la galerie principale)
   - Smooth scroll Lenis + reveals GSAP/ScrollTrigger
   - Année du copyright
   ========================================================================== */

(function () {
  'use strict';

  /* ---------- Année dynamique du copyright ---------- */
  var annee = document.getElementById('annee');
  if (annee) annee.textContent = new Date().getFullYear();

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ==========================================================
     DIAPORAMAS
     data-autoplay="3000" → défilement automatique (galerie
     principale, comme sur le site d'origine) ; les autres sont
     manuels. Swipe tactile pris en charge.
     ========================================================== */
  document.querySelectorAll('[data-slideshow]').forEach(function (root) {
    var slides = root.querySelectorAll('.slideshow__slide');
    if (slides.length < 2) return;

    var index = 0;
    var delay = parseInt(root.getAttribute('data-autoplay'), 10) || 0;
    var timer = null;

    /* Chargement à la demande : une photo n'est téléchargée que lorsque
       c'est bientôt son tour. Sans cela, les slides étant superposées, le
       navigateur les considère toutes visibles et les charge d'un bloc. */
    function precharger(i) {
      var img = slides[(i + slides.length) % slides.length].querySelector('img');
      if (!img || !img.getAttribute('data-src')) return;
      var srcset = img.getAttribute('data-srcset');
      if (srcset) { img.setAttribute('srcset', srcset); img.removeAttribute('data-srcset'); }
      img.setAttribute('src', img.getAttribute('data-src'));
      img.removeAttribute('data-src');
    }

    function goTo(i) {
      slides[index].classList.remove('is-active');
      index = (i + slides.length) % slides.length;
      slides[index].classList.add('is-active');
      precharger(index + 1); /* la suivante est prête avant d'être demandée */
    }

    precharger(index);
    precharger(index + 1);

    function next() { goTo(index + 1); }
    function prev() { goTo(index - 1); }

    /* Autoplay : relancé après chaque interaction manuelle */
    function startAutoplay() {
      if (!delay || reduceMotion) return;
      stopAutoplay();
      timer = setInterval(next, delay);
    }
    function stopAutoplay() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    root.querySelector('.slideshow__btn--next').addEventListener('click', function () {
      next(); startAutoplay();
    });
    root.querySelector('.slideshow__btn--prev').addEventListener('click', function () {
      prev(); startAutoplay();
    });

    /* Swipe tactile */
    var touchX = null;
    root.addEventListener('touchstart', function (e) {
      touchX = e.touches[0].clientX;
    }, { passive: true });
    root.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 40) { dx < 0 ? next() : prev(); startAutoplay(); }
      touchX = null;
    }, { passive: true });

    /* L'autoplay ne tourne que lorsque le diaporama est visible */
    if (delay && !reduceMotion && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries[0].isIntersecting ? startAutoplay() : stopAutoplay();
      }, { threshold: 0.3 }).observe(root);
    } else {
      startAutoplay();
    }
  });

  /* ==========================================================
     FAQ — ouverture/fermeture animée des <details>
     Le contenu glisse en fondu (Web Animations API) au lieu
     d'apparaître brutalement. Sans JS ou en motion réduite,
     le comportement natif instantané est conservé.
     ========================================================== */
  document.querySelectorAll('.local__faq details').forEach(function (d) {
    var summary = d.querySelector('summary');
    var contenu = d.querySelector('p');
    if (!summary || !contenu || reduceMotion || !contenu.animate) return;

    summary.addEventListener('click', function (e) {
      e.preventDefault();

      /* Un clic pendant une animation l'annule et repart de l'état stable */
      contenu.getAnimations().forEach(function (a) { a.cancel(); });

      if (d.open) {
        /* Fermeture : on replie puis on ferme réellement */
        var h = contenu.offsetHeight;
        contenu.style.overflow = 'hidden';
        contenu.animate(
          [{ height: h + 'px', opacity: 1 }, { height: '0px', opacity: 0 }],
          { duration: 260, easing: 'ease' }
        ).onfinish = function () {
          d.open = false;
          contenu.style.overflow = '';
        };
      } else {
        /* Ouverture : on ouvre puis on déplie depuis zéro */
        d.open = true;
        var h = contenu.offsetHeight;
        contenu.style.overflow = 'hidden';
        contenu.animate(
          [{ height: '0px', opacity: 0 }, { height: h + 'px', opacity: 1 }],
          { duration: 320, easing: 'ease' }
        ).onfinish = function () {
          contenu.style.overflow = '';
        };
      }
    });
  });

  /* ==========================================================
     SMOOTH SCROLL + ANIMATIONS AU SCROLL
     Lenis pour l'inertie, GSAP/ScrollTrigger pour les reveals.
     Sans les librairies (CDN indisponible), le site reste
     entièrement lisible : aucun état initial caché.
     ========================================================== */
  window.addEventListener('DOMContentLoaded', function () {
    if (reduceMotion || typeof gsap === 'undefined') return;

    document.body.classList.add('js-anim');

    if (typeof ScrollTrigger !== 'undefined') {
      gsap.registerPlugin(ScrollTrigger);
    }

    /* Smooth scroll Lenis, synchronisé avec ScrollTrigger */
    if (typeof Lenis !== 'undefined') {
      var lenis = new Lenis({ lerp: 0.1 });
      lenis.on('scroll', function () {
        if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.update();
      });
      gsap.ticker.add(function (time) { lenis.raf(time * 1000); });
      gsap.ticker.lagSmoothing(0);
    }

    /* Reveal : fondu + remontée de 40px à l'entrée dans le viewport */
    document.querySelectorAll('.reveal').forEach(function (el) {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.9,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 85%',
          once: true
        }
      });
    });

    /* Hero : la tagline et le logo s'estompent légèrement au scroll */
    if (typeof ScrollTrigger !== 'undefined') {
      gsap.to('.hero__logo, .hero__tagline', {
        opacity: 0,
        scale: 0.96,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero',
          start: 'top top',
          end: 'bottom 40%',
          scrub: true
        }
      });
    }
  });
})();
