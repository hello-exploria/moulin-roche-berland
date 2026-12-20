/* Moulin de la Roche-Berland — comportements communs aux quatre sites */
(function () {
  "use strict";

  // Adresse qui reçoit les demandes. Tant qu'elle est vide, le formulaire
  // affiche un message au lieu d'ouvrir la messagerie du visiteur.
  var ADRESSE_CONTACT = "";

  var doc = document.documentElement;
  var calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* En-tête : transparente sur la photo d'ouverture, pleine ensuite */
  var entete = document.querySelector(".entete");
  var ouverture = document.querySelector(".ouverture");
  function etatEntete() {
    if (!entete) return;
    var seuil = ouverture ? ouverture.offsetHeight - 90 : 40;
    entete.classList.toggle("est-pleine", window.scrollY > seuil);
  }

  /* Menu mobile */
  var boutonMenu = document.querySelector(".entete__menu");
  if (boutonMenu) {
    boutonMenu.addEventListener("click", function () {
      var ouvert = doc.classList.toggle("menu-ouvert");
      boutonMenu.setAttribute("aria-expanded", ouvert ? "true" : "false");
      boutonMenu.textContent = ouvert ? "Fermer" : "Menu";
    });
    document.querySelectorAll(".entete__nav a").forEach(function (a) {
      a.addEventListener("click", function () {
        doc.classList.remove("menu-ouvert");
        boutonMenu.setAttribute("aria-expanded", "false");
        boutonMenu.textContent = "Menu";
      });
    });
  }

  /* La roue Poncelet : 40 aubes courbes, dessinée au trait, qui tourne au défilement */
  var NS = "http://www.w3.org/2000/svg";
  function el(nom, attrs, parent) {
    var n = document.createElementNS(NS, nom);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function pt(r, a) {
    return (r * Math.cos(a)).toFixed(2) + " " + (r * Math.sin(a)).toFixed(2);
  }
  function dessinerRoue(svg) {
    svg.setAttribute("viewBox", "-104 -104 208 208");
    svg.setAttribute("aria-hidden", "true");
    var g = el("g", {}, svg);
    var R = 100, r = 73, moyeu = 9, aubes = 40, bras = 8, i, a;
    el("circle", { r: R, class: "roue__fort" }, g);
    el("circle", { r: R - 3 }, g);
    el("circle", { r: r, class: "roue__fort" }, g);
    el("circle", { r: r - 3 }, g);
    for (i = 0; i < aubes; i++) {
      a = (i / aubes) * Math.PI * 2;
      // aube courbe : part du cercle intérieur et se couche vers la couronne
      el("path", {
        d: "M" + pt(r, a) + " Q" + pt((r + R) / 2 + 3, a + 0.02) + " " + pt(R - 3, a + 0.2)
      }, g);
    }
    for (i = 0; i < bras; i++) {
      a = (i / bras) * Math.PI * 2;
      el("line", { x1: (moyeu * Math.cos(a - 0.16)).toFixed(2), y1: (moyeu * Math.sin(a - 0.16)).toFixed(2), x2: ((r - 3) * Math.cos(a - 0.02)).toFixed(2), y2: ((r - 3) * Math.sin(a - 0.02)).toFixed(2) }, g);
      el("line", { x1: (moyeu * Math.cos(a + 0.16)).toFixed(2), y1: (moyeu * Math.sin(a + 0.16)).toFixed(2), x2: ((r - 3) * Math.cos(a + 0.02)).toFixed(2), y2: ((r - 3) * Math.sin(a + 0.02)).toFixed(2) }, g);
    }
    el("circle", { r: 38 }, g);
    el("circle", { r: moyeu, class: "roue__fort" }, g);
    el("circle", { r: 3.2 }, g);
    return g;
  }
  var roues = [];
  document.querySelectorAll("svg.roue").forEach(function (svg) {
    roues.push(dessinerRoue(svg));
  });

  var attente = false;
  function auDefilement() {
    etatEntete();
    if (roues.length && !calme) {
      var angle = (window.scrollY * 0.045) % 360;
      for (var i = 0; i < roues.length; i++) roues[i].style.transform = "rotate(" + angle.toFixed(2) + "deg)";
    }
    attente = false;
  }
  window.addEventListener("scroll", function () {
    if (!attente) { attente = true; requestAnimationFrame(auDefilement); }
  }, { passive: true });
  window.addEventListener("resize", etatEntete);
  auDefilement();

  /* Clips : le survol de l'ouverture (grand écran seulement) et les bandes vidéo.
     Rien ne bouge si le visiteur a demandé moins d'animations. */
  var sobre = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var econome = navigator.connection && navigator.connection.saveData;
  window.addEventListener("load", function () {
    document.querySelectorAll(".ouverture__media[data-video]").forEach(function (m) {
      if (sobre || econome || window.innerWidth < 701) return;
      var v = document.createElement("video");
      v.muted = true; v.loop = true; v.playsInline = true;
      v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
      v.className = "ouverture__clip";
      v.addEventListener("playing", function () { v.classList.add("est-pret"); });
      v.addEventListener("error", function () { v.remove(); });
      v.src = m.getAttribute("data-video");
      m.appendChild(v);
      var p = v.play(); if (p && p.catch) p.catch(function () { v.remove(); });
    });
  });
  document.querySelectorAll("video[data-bande]").forEach(function (v) {
    if (sobre || econome) { v.removeAttribute("autoplay"); v.pause(); v.controls = true; }
  });

  /* Simulations : quand une image de projection arrive à l'écran, son clip joue par-dessus,
     puis s'efface pour revenir à l'image avant de reprendre. Hors écran, il s'arrête. */
  if (!sobre && !econome && "IntersectionObserver" in window) {
    var etroit = window.innerWidth <= 820;
    document.querySelectorAll("[data-clip]").forEach(function (zone) {
      var v = null, visible = false, mort = false;
      function lancer() {
        if (!visible || mort) return;
        if (!v) {
          v = document.createElement("video");
          v.muted = true; v.playsInline = true; v.preload = "auto";
          v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
          v.className = "clip";
          v.addEventListener("playing", function () { v.classList.add("est-pret"); });
          v.addEventListener("ended", function () {
            v.classList.remove("est-pret");
            setTimeout(function () { if (v) { v.currentTime = 0; lancer(); } }, 1700);
          });
          v.addEventListener("error", function () { mort = true; v.remove(); v = null; });
          v.src = zone.getAttribute("data-clip") + (etroit ? "-p" : "") + ".mp4";
          zone.appendChild(v);
        }
        var p = v.play(); if (p && p.catch) p.catch(function () {});
      }
      new IntersectionObserver(function (es) {
        visible = es[es.length - 1].isIntersecting;
        if (visible) lancer(); else if (v) v.pause();
      }, { threshold: 0.35 }).observe(zone);
    });
  }

  /* Plan du domaine : sur petit écran, il s'ouvre centré sur les bâtiments */
  function centrerPlans() {
    document.querySelectorAll(".plan__carte").forEach(function (c) {
      if (c.scrollWidth > c.clientWidth) c.scrollLeft = (c.scrollWidth - c.clientWidth) * 0.52;
    });
  }
  window.addEventListener("load", centrerPlans);

  /* Galerie au fil de l'eau : boutons précédent / suivant */
  document.querySelectorAll("[data-fil]").forEach(function (bloc) {
    var piste = bloc.querySelector(".fil__piste");
    if (!piste) return;
    bloc.querySelectorAll("[data-fil-sens]").forEach(function (b) {
      b.addEventListener("click", function () {
        var sens = b.getAttribute("data-fil-sens") === "avant" ? 1 : -1;
        piste.scrollBy({ left: sens * piste.clientWidth * 0.72, behavior: calme ? "auto" : "smooth" });
      });
    });
  });

  /* Visionneuse : agrandir une photographie */
  var visionneuse = null, imageVue, legendeVue, retour = null;
  function creerVisionneuse() {
    visionneuse = document.createElement("div");
    visionneuse.className = "visionneuse";
    visionneuse.setAttribute("role", "dialog");
    visionneuse.setAttribute("aria-modal", "true");
    visionneuse.setAttribute("aria-label", "Photographie agrandie");
    visionneuse.innerHTML = '<button type="button">Fermer</button><img alt=""><p></p>';
    document.body.appendChild(visionneuse);
    imageVue = visionneuse.querySelector("img");
    legendeVue = visionneuse.querySelector("p");
    visionneuse.addEventListener("click", function (e) {
      if (e.target !== imageVue) fermerVisionneuse();
    });
  }
  function fermerVisionneuse() {
    if (!visionneuse) return;
    visionneuse.classList.remove("est-ouverte");
    if (retour) retour.focus();
  }
  document.querySelectorAll("img[data-zoom]").forEach(function (img) {
    img.setAttribute("tabindex", "0");
    img.setAttribute("role", "button");
    function ouvrir() {
      if (!visionneuse) creerVisionneuse();
      retour = img;
      imageVue.src = img.getAttribute("data-zoom");
      imageVue.alt = img.alt;
      var fig = img.closest("figure");
      var leg = fig ? fig.querySelector("figcaption") : null;
      legendeVue.textContent = leg ? leg.textContent : img.alt;
      visionneuse.classList.add("est-ouverte");
      visionneuse.querySelector("button").focus();
    }
    img.addEventListener("click", ouvrir);
    img.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(); }
    });
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      fermerVisionneuse();
      if (doc.classList.contains("menu-ouvert") && boutonMenu) boutonMenu.click();
    }
  });

  /* Formulaire de demande */
  var formulaire = document.querySelector(".formulaire");
  if (formulaire) {
    var etat = formulaire.querySelector(".formulaire__etat");
    formulaire.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!formulaire.reportValidity()) return;
      var d = new FormData(formulaire);
      var lignes = [
        "Demande : " + (d.get("demande") || ""),
        "Projet : " + (d.get("projet") || ""),
        "Nom : " + (d.get("nom") || ""),
        "E-mail : " + (d.get("email") || ""),
        "Téléphone : " + (d.get("telephone") || ""),
        "",
        d.get("message") || ""
      ];
      if (!ADRESSE_CONTACT) {
        etat.textContent = "Maquette : le formulaire n’est pas encore relié à une adresse.";
        return;
      }
      window.location.href = "mailto:" + ADRESSE_CONTACT +
        "?subject=" + encodeURIComponent("Moulin de la Roche-Berland — " + (d.get("demande") || "demande")) +
        "&body=" + encodeURIComponent(lignes.join("\n"));
      etat.textContent = "Votre messagerie s’ouvre avec la demande prête à envoyer.";
    });
  }
})();
