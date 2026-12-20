/* Visite guidée : un film qui avance avec le défilement.
   Sans script, ou si le visiteur a demandé moins d'animations, la page reste un récit illustré, étape par étape.
   Avec le script : une scène plein écran reste en place ; faire défiler avance le clip de l'étape, puis passe à la suivante. */
(function () {
  "use strict";
  var racine = document.getElementById("visite");
  if (!racine) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var liste = racine.querySelector(".visite__etapes");
  var etapes = Array.prototype.slice.call(liste.querySelectorAll(".visite__etape"));
  var N = etapes.length;
  var compteEtapes = etapes.filter(function (e) { return !e.hasAttribute("data-fin"); }).length;
  var econome = !!(navigator.connection && navigator.connection.saveData);
  var dossierVideos = racine.getAttribute("data-videos");
  var petit = window.innerWidth <= 820;   /* les téléphones reçoivent une version plus légère des clips */
  var ZOOM = 1.282;      /* l'image d'arrivée de chaque clip est la photo recadrée à 78 % */
  var FONDU = 0.14;      /* part de l'étape pendant laquelle la suivante apparaît */

  /* La scène */
  var ecran = document.createElement("div");
  ecran.className = "visite__ecran";
  ecran.innerHTML =
    '<div class="visite__plans"></div>' +
    '<div class="visite__bas">' +
      '<div class="visite__gauche">' +
        '<div class="visite__legende" aria-hidden="true">' +
          '<p class="visite__ligne"><span class="visite__compte"></span><span class="visite__indice">Faites défiler pour avancer</span></p>' +
          '<p class="visite__titre"></p><p class="visite__texte"></p>' +
        '</div>' +
        '<p class="visite__actions"></p>' +
      '</div>' +
      '<div class="visite__commandes">' +
        '<button type="button" data-visite="arriere">Précédent</button>' +
        '<button type="button" data-visite="avant" class="est-principal">Suivant</button>' +
      '</div>' +
    '</div>' +
    '<div class="visite__progres" aria-hidden="true"><i></i></div>';
  var boitePlans = ecran.querySelector(".visite__plans");
  var legende = ecran.querySelector(".visite__legende");
  var compte = ecran.querySelector(".visite__compte");
  var indice = ecran.querySelector(".visite__indice");
  var titre = ecran.querySelector(".visite__titre");
  var texte = ecran.querySelector(".visite__texte");
  var actions = ecran.querySelector(".visite__actions");
  var barre = ecran.querySelector(".visite__progres i");
  var bArriere = ecran.querySelector('[data-visite="arriere"]');
  var bAvant = ecran.querySelector('[data-visite="avant"]');

  var plans = etapes.map(function (li) {
    var el = document.createElement("div");
    el.className = "visite__plan";
    var img = li.querySelector("img");
    img.loading = "eager";
    el.appendChild(img);
    boitePlans.appendChild(el);
    var a = li.querySelector(".visite__actions");
    return {
      el: el, img: img, video: null, pret: false,
      nom: li.getAttribute("data-video"),
      zoom: parseFloat(li.getAttribute("data-zoom")) || ZOOM,
      fin: li.hasAttribute("data-fin"),
      titre: li.querySelector("h2").innerHTML,
      texte: li.querySelector(".visite__recit p").innerHTML,
      actions: a ? a.innerHTML : ""
    };
  });
  racine.insertBefore(ecran, liste);
  racine.classList.add("est-film");

  /* Les clips : chargés pour l'étape en cours et ses voisines, libérés ensuite */
  function viser(pl, t) {
    var v = pl.video;
    if (!v || !v.duration) return;
    t = Math.max(0, Math.min(v.duration - 0.05, t));
    pl.cible = t;
    if (!v.seeking && Math.abs(v.currentTime - t) > 0.015) v.currentTime = t;
  }
  function charger(k) {
    var pl = plans[k];
    if (!pl || pl.video || !pl.nom || econome || pl.echec) return;
    var v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto";
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
    v.setAttribute("disablepictureinpicture", ""); v.tabIndex = -1;
    v.addEventListener("loadedmetadata", demander);
    v.addEventListener("seeked", function () {
      if (Math.abs(v.currentTime - (pl.cible || 0)) > 0.015) { v.currentTime = pl.cible; return; }
      if (!pl.pret) { pl.pret = true; v.classList.add("est-pret"); }
    });
    v.addEventListener("loadeddata", function () {
      /* certains téléphones ne décodent rien tant que la lecture n'a pas été lancée une fois */
      var p = v.play();
      if (p && p.then) p.then(function () { v.pause(); demander(); }).catch(function () {});
    });
    v.addEventListener("error", function () { pl.echec = true; pl.video = null; pl.pret = false; v.remove(); });
    v.src = dossierVideos + pl.nom + (petit ? "-p" : "") + ".mp4";
    pl.video = v;
    pl.el.appendChild(v);
  }
  function liberer(k) {
    var pl = plans[k];
    if (!pl || !pl.video) return;
    var v = pl.video;
    pl.video = null; pl.pret = false;
    v.removeAttribute("src"); v.load(); v.remove();
  }

  /* Du défilement à l'image */
  var courante = -1, attente = false;
  function pas() { return etapes[0].offsetHeight || window.innerHeight; }
  function position() {
    var p = -racine.getBoundingClientRect().top / pas();
    return Math.max(0, Math.min(N - 0.0001, p));
  }
  function borne(x) { return Math.max(0, Math.min(1, x)); }
  function dessiner() {
    attente = false;
    var pos = position(), i = Math.floor(pos), p = pos - i;
    plans.forEach(function (pl, k) {
      var visible = k === i || (k === i + 1 && p > 1 - FONDU);
      pl.el.style.visibility = visible ? "visible" : "hidden";
      if (!visible) return;
      var avance = k === i ? p : 0;
      pl.el.style.opacity = k === i ? 1 : borne((p - (1 - FONDU)) / FONDU);
      pl.img.style.transform = "scale(" + (1 + (pl.zoom - 1) * avance).toFixed(4) + ")";
      if (pl.video && pl.video.duration) viser(pl, avance * pl.video.duration);
    });
    var entree = i === 0 ? 1 : borne(p / 0.07);
    var sortie = i === N - 1 ? 1 : borne((1 - p) / 0.1);
    legende.style.opacity = Math.min(entree, sortie).toFixed(3);
    indice.style.opacity = borne(1 - pos / 0.2).toFixed(3);
    barre.style.transform = "scaleX(" + (pos / N).toFixed(4) + ")";
    if (i !== courante) changer(i);
  }
  function changer(i) {
    courante = i;
    var pl = plans[i];
    compte.textContent = pl.fin ? "Fin de la visite" : (i + 1) + " / " + compteEtapes;
    titre.innerHTML = pl.titre;
    texte.innerHTML = pl.texte;
    actions.innerHTML = pl.actions;
    ecran.classList.toggle("est-fin", pl.fin);
    bArriere.disabled = i === 0;
    bAvant.disabled = i === N - 1;
    for (var k = 0; k < N; k++) { if (k >= i - 1 && k <= i + 1) charger(k); else if (Math.abs(k - i) > 2) liberer(k); }
    if (history.replaceState) history.replaceState(null, "", "#" + (i + 1));
  }
  function demander() { if (!attente) { attente = true; window.requestAnimationFrame(dessiner); } }
  window.addEventListener("scroll", demander, { passive: true });
  window.addEventListener("resize", demander);

  /* Avancer sans la molette : boutons et flèches du clavier */
  function aller(i, doux) {
    i = Math.max(0, Math.min(N - 1, i));
    var haut = racine.getBoundingClientRect().top + window.pageYOffset;
    window.scrollTo({ top: haut + (i === 0 ? 0 : (i + 0.12) * pas()), behavior: doux ? "smooth" : "instant" });
  }
  bAvant.addEventListener("click", function () { aller(courante + 1, true); });
  bArriere.addEventListener("click", function () { aller(courante - 1, true); });
  document.addEventListener("keydown", function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") { e.preventDefault(); aller(courante + 1, true); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); aller(courante - 1, true); }
  });

  var depart = parseInt((window.location.hash || "").slice(1), 10);
  if (depart > 1 && depart <= N) {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    aller(depart - 1, false);
  }
  dessiner();
})();
