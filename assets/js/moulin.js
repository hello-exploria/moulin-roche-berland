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

  /* Survol du domaine : la section reste à l'écran pendant que la vue glisse d'un lieu à l'autre.
     La position dans la page donne l'avancement ; rien n'est joué tout seul. */
  document.querySelectorAll("[data-survol]").forEach(function (sec) {
    if (calme) return;
    var ecran = sec.querySelector(".survol__ecran");
    var cadre = sec.querySelector(".survol__plan");
    var toile = cadre ? cadre.querySelector(".survol__toile") : null;
    var img = toile ? toile.querySelector("img") : null;
    var arrets = Array.prototype.slice.call(sec.querySelectorAll(".survol__arrets li"));
    if (!toile || !img || arrets.length < 2) return;
    var pts = arrets.map(function (li) {
      return { x: +li.getAttribute("data-x"), y: +li.getAttribute("data-y"), z: +li.getAttribute("data-z"), entier: li.hasAttribute("data-entier") };
    });
    // le bas de l'image (échelle graphique) reste hors champ : on ne garde que 90 % de sa hauteur
    var ratio = (+img.getAttribute("width") || 2400) / ((+img.getAttribute("height") || 1070) * 0.9);
    var lieux = document.createElement("div");
    lieux.className = "survol__lieux";
    var boutons = arrets.map(function (li, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.textContent = li.querySelector("h3").textContent;
      b.addEventListener("click", function () {
        var haut = sec.getBoundingClientRect().top + window.scrollY;
        var course = sec.offsetHeight - window.innerHeight;
        window.scrollTo({ top: haut + course * (i / (arrets.length - 1)) + 2, behavior: "smooth" });
      });
      lieux.appendChild(b);
      return b;
    });
    sec.querySelector(".survol__int").appendChild(lieux);
    sec.style.setProperty("--arrets", arrets.length - 1);
    sec.classList.add("est-anime");

    var L = 0, H = 0, W0 = 0, H0 = 0, actif = -1;
    function mesurer() {
      L = cadre.clientWidth; H = cadre.clientHeight;
      W0 = L; H0 = L / ratio;
      toile.style.width = W0 + "px"; toile.style.height = H0 + "px";
    }
    function vue(p) {
      // échelle : l'image couvre l'écran ; la vue d'ensemble, elle, montre presque toute la largeur
      var couvre = Math.max(L / W0, H / H0);
      // (sur un cadre étroit, l'ensemble est un peu resserré et le grossissement plafonné, pour rester net)
      var s = p.entier ? Math.min(couvre, Math.max(1.04, couvre * 0.8)) : Math.min(couvre * p.z, Math.max(couvre, 2.3));
      return { s: s, x: p.x, y: p.y };
    }
    function poser(v) {
      var w = W0 * v.s, h = H0 * v.s;
      var tx = L / 2 - v.x * w, ty = H / 2 - v.y * h;
      tx = w <= L ? (L - w) / 2 : Math.min(0, Math.max(L - w, tx));
      ty = h <= H ? 0 : Math.min(0, Math.max(H - h, ty));
      toile.style.transform = "translate(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px) scale(" + v.s.toFixed(4) + ")";
    }
    function avancer() {
      var r = sec.getBoundingClientRect();
      var course = sec.offsetHeight - window.innerHeight;
      if (r.bottom < 0 || r.top > window.innerHeight || course <= 0) return;
      var t = Math.min(1, Math.max(0, -r.top / course)) * (arrets.length - 1);
      var i = Math.min(arrets.length - 2, Math.floor(t));
      var f = Math.min(1, Math.max(0, (t - i - 0.22) / 0.56));
      f = f * f * (3 - 2 * f);
      var a = vue(pts[i]), b = vue(pts[i + 1]);
      poser({ s: a.s + (b.s - a.s) * f, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
      var n = Math.round(t);
      if (n !== actif) {
        actif = n;
        arrets.forEach(function (li, k) { li.classList.toggle("est-la", k === n); });
        boutons.forEach(function (b, k) { if (k === n) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
      }
    }
    var enCours = false;
    function demander() { if (!enCours) { enCours = true; requestAnimationFrame(function () { enCours = false; avancer(); }); } }
    mesurer(); avancer();
    window.addEventListener("scroll", demander, { passive: true });
    window.addEventListener("resize", function () { mesurer(); actif = -1; avancer(); });
  });

  /* Aujourd'hui / demain : le curseur découvre l'image de droite */
  document.querySelectorAll("[data-compare]").forEach(function (fig) {
    var cadre = fig.querySelector(".compare__cadre");
    var curseur = fig.querySelector(".compare__curseur");
    if (!cadre || !curseur) return;
    function poser(v) {
      cadre.style.setProperty("--p", v + "%");
      cadre.classList.toggle("est-a-gauche", v < 16);
      cadre.classList.toggle("est-a-droite", v > 84);
    }
    curseur.addEventListener("input", function () { touche = true; poser(+curseur.value); });
    var touche = false;
    poser(+curseur.value);
    // un seul geste de démonstration, la première fois que l'image arrive à l'écran
    if (!calme && "IntersectionObserver" in window) {
      var obs = new IntersectionObserver(function (es) {
        if (!es[es.length - 1].isIntersecting) return;
        obs.disconnect();
        var debut = null, de = 88, a = +curseur.value;
        function pas(ts) {
          if (touche) return;
          if (debut === null) debut = ts;
          var k = Math.min(1, (ts - debut) / 1300);
          k = 1 - Math.pow(1 - k, 3);
          var v = de + (a - de) * k;
          curseur.value = v; poser(v);
          if (k < 1) requestAnimationFrame(pas);
        }
        poser(de);
        requestAnimationFrame(pas);
      }, { threshold: 0.45 });
      obs.observe(cadre);
    }
  });

  /* Carte de situation : choisir une destination trace le trajet depuis le moulin */
  (function () {
    var carte = document.querySelector("svg.carte");
    var liste = document.querySelector(".trajets");
    if (!carte || !liste) return;
    var lignes = liste.querySelectorAll("div[data-ville]");
    if (!lignes.length) return;
    var M = [298.5, 326.3];
    // point d'arrivée, puis centre de l'étiquette qui porte le temps de trajet
    var VILLES = {
      "Tours": { pts: [[213.9, 72.7]], e: [262, 66] },
      "Loches": { pts: [[308.4, 190.9]], e: [268, 186] },
      "Châtellerault": { pts: [[169.2, 333.1]], e: [169, 306] },
      "Poitiers": { pts: [[105.4, 440.9]], e: [105, 466] },
      "La Roche-Posay": { pts: [[251.1, 346.8]], e: [226, 322] },
      "Paris": { pts: [[213.9, 72.7], [309.9, -7.3]], e: [372, 8], mot: "Paris, " },
      "Preuilly": { onde: true, e: [222, 292], mot: "Preuilly, " }
    };
    var points = {};
    carte.querySelectorAll("circle.carte__ville").forEach(function (c) {
      points[(+c.getAttribute("cx")).toFixed(1) + "," + (+c.getAttribute("cy")).toFixed(1)] = c;
    });
    var calque = el("g", { "aria-hidden": "true" });
    var premiereVille = carte.querySelector("circle.carte__ville");
    premiereVille.parentNode.insertBefore(calque, premiereVille);
    var trait = el("path", { class: "carte__trajet", d: "" }, calque);
    var onde = el("circle", { class: "carte__onde", cx: M[0], cy: M[1], r: 0 }, calque);
    var temps = el("g", { class: "carte__temps", "aria-hidden": "true" }, carte);
    var fond = el("rect", { rx: 2, height: 26 }, temps);
    var texte = el("text", {}, temps);
    var choisi = null;

    function choisir(nom) {
      var v = VILLES[nom];
      if (!v || choisi === nom) return;
      choisi = nom;
      var duree = "";
      lignes.forEach(function (l) {
        var oui = l.getAttribute("data-ville") === nom;
        l.classList.toggle("est-choisi", oui);
        l.setAttribute("aria-pressed", oui ? "true" : "false");
        if (oui) duree = l.querySelector("dd").textContent;
      });
      liste.classList.add("a-un-choix");
      for (var k in points) points[k].classList.remove("est-choisi");
      temps.classList.remove("est-la");
      trait.style.transition = "none";
      if (v.onde) {
        trait.setAttribute("d", "");
        onde.setAttribute("r", 24);
        onde.style.opacity = 1;
        if (!calme && onde.animate) onde.animate([{ r: 11, opacity: .2 }, { r: 24, opacity: 1 }], { duration: 700, easing: "ease-out" });
      } else {
        onde.style.opacity = 0;
        var d = "M" + M[0] + " " + M[1];
        v.pts.forEach(function (p) { d += " L" + p[0] + " " + p[1]; });
        trait.setAttribute("d", d);
        var long = trait.getTotalLength();
        trait.style.strokeDasharray = long;
        trait.style.strokeDashoffset = calme ? 0 : long;
        trait.getBoundingClientRect();
        if (!calme) { trait.style.transition = "stroke-dashoffset .75s cubic-bezier(.3,.7,.2,1)"; trait.style.strokeDashoffset = 0; }
        var c = points[v.pts[0][0].toFixed(1) + "," + v.pts[0][1].toFixed(1)];
        if (c) c.classList.add("est-choisi");
      }
      texte.textContent = (v.mot || "") + duree;
      texte.setAttribute("x", v.e[0]); texte.setAttribute("y", v.e[1] + 5);
      var larg = texte.getComputedTextLength() + 18;
      fond.setAttribute("x", v.e[0] - larg / 2); fond.setAttribute("y", v.e[1] - 13); fond.setAttribute("width", larg);
      temps.getBoundingClientRect();
      temps.classList.add("est-la");
    }

    lignes.forEach(function (l) {
      var nom = l.getAttribute("data-ville");
      l.setAttribute("tabindex", "0");
      l.setAttribute("role", "button");
      l.setAttribute("aria-pressed", "false");
      l.addEventListener("mouseenter", function () { choisir(nom); });
      l.addEventListener("focus", function () { choisir(nom); });
      l.addEventListener("click", function () { choisir(nom); });
      l.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(nom); } });
    });
    // les villes de la carte se choisissent aussi
    Object.keys(VILLES).forEach(function (nom) {
      var v = VILLES[nom];
      if (!v.pts || v.pts.length !== 1) return;
      var cible = el("circle", { class: "carte__cible", cx: v.pts[0][0], cy: v.pts[0][1], r: 22 }, carte);
      cible.addEventListener("mouseenter", function () { choisir(nom); });
      cible.addEventListener("click", function () { choisir(nom); });
    });
    // à l'arrivée de la carte à l'écran, un premier trajet montre le principe
    if ("IntersectionObserver" in window) {
      var vu = new IntersectionObserver(function (es) {
        if (!es[es.length - 1].isIntersecting) return;
        vu.disconnect();
        if (!choisi) choisir("Châtellerault");
      }, { threshold: 0.5 });
      vu.observe(carte);
    }
  })();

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
        etat.textContent = "Le formulaire n’est pas encore en service.";
        return;
      }
      window.location.href = "mailto:" + ADRESSE_CONTACT +
        "?subject=" + encodeURIComponent("Moulin de la Roche-Berland — " + (d.get("demande") || "demande")) +
        "&body=" + encodeURIComponent(lignes.join("\n"));
      etat.textContent = "Votre messagerie s’ouvre avec la demande prête à envoyer.";
    });
  }
})();
