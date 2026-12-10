// Clube da Pipoca — carrossel, menu móvel e perguntas frequentes.
(function () {
  "use strict";
  var reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var conn = navigator.connection || {};
  var slowNet = conn.saveData || /(^|-)2g$/.test(conn.effectiveType || "");

  // ---------- Menu móvel ----------
  var toggle = document.querySelector(".cl-menu-toggle");
  var nav = document.getElementById("cl-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) { nav.classList.remove("is-open"); toggle.setAttribute("aria-expanded", "false"); }
    });
  }

  // ---------- Carrossel ----------
  var hero = document.querySelector(".cl-hero");
  if (hero) {
    var slides = Array.prototype.slice.call(hero.querySelectorAll(".cl-slide"));
    var dots = Array.prototype.slice.call(hero.querySelectorAll(".cl-dots button"));
    var video = hero.querySelector("video");
    var videoBtn = hero.querySelector(".cl-video-toggle");
    var current = 0;
    var userPaused = false;

    function setVideoLabel() {
      if (!videoBtn || !video) return;
      var playing = !video.paused;
      videoBtn.textContent = playing ? "Pausar vídeo" : "Reproduzir vídeo";
      videoBtn.setAttribute("aria-pressed", String(!playing));
    }
    function playVideo() {
      if (!video || userPaused || current !== 0) return;
      if (video.getAttribute("preload") === "none") video.setAttribute("preload", "auto");
      var p = video.play();
      if (p && p.catch) p.catch(function () { setVideoLabel(); });
    }
    function show(index) {
      current = (index + slides.length) % slides.length;
      slides.forEach(function (slide, i) {
        var active = i === current;
        slide.classList.toggle("is-active", active);
        slide.setAttribute("aria-hidden", String(!active));
        slide.querySelectorAll("a, button").forEach(function (el) { el.tabIndex = active ? 0 : -1; });
      });
      dots.forEach(function (dot, i) { dot.setAttribute("aria-current", i === current ? "true" : "false"); });
      if (video) { if (current === 0) playVideo(); else video.pause(); }
    }
    hero.querySelector(".cl-arrow-prev").addEventListener("click", function () { show(current - 1); });
    hero.querySelector(".cl-arrow-next").addEventListener("click", function () { show(current + 1); });
    dots.forEach(function (dot, i) { dot.addEventListener("click", function () { show(i); }); });
    hero.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });
    // deslizar com o dedo
    var startX = null, startY = null;
    hero.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; startY = e.touches[0].clientY; }, { passive: true });
    hero.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX, dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) show(current + (dx < 0 ? 1 : -1));
      startX = null;
    });
    if (video) {
      video.addEventListener("play", setVideoLabel);
      video.addEventListener("pause", setVideoLabel);
      if (videoBtn) videoBtn.addEventListener("click", function () {
        if (video.paused) { userPaused = false; playVideo(); } else { userPaused = true; video.pause(); }
      });
      // movimento reduzido ou conexão lenta: fica a imagem alternativa até o visitante pedir o vídeo
      if (reduceMotion || slowNet) { userPaused = true; setVideoLabel(); }
      else playVideo();
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) video.pause(); else playVideo();
      });
    }
    show(0);
  }

  // ---------- Perguntas frequentes ----------
  var more = document.querySelector(".cl-faq-more button");
  var extra = document.getElementById("cl-faq-extra");
  if (more && extra) {
    more.addEventListener("click", function () {
      var open = extra.hidden;
      extra.hidden = !open;
      more.setAttribute("aria-expanded", String(open));
      more.textContent = open ? "Mostrar menos perguntas" : "Ver todas as perguntas";
    });
  }
  function openFromHash() {
    var id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    var target = document.getElementById(id);
    if (!target || target.tagName !== "DETAILS") return;
    if (extra && extra.contains(target) && extra.hidden) { extra.hidden = false; if (more) { more.setAttribute("aria-expanded", "true"); more.textContent = "Mostrar menos perguntas"; } }
    target.open = true;
    document.querySelectorAll(".cl-faq details.is-highlight").forEach(function (d) { d.classList.remove("is-highlight"); });
    target.classList.add("is-highlight");
    target.scrollIntoView({ block: "center", behavior: reduceMotion ? "auto" : "smooth" });
  }
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
})();
