/* ==========================================================================
   planisphere.js – carte plane (projection Equal Earth, rendu SVG) du globe de
   la surmortalité. Club DataTech, ISSEA – séance 2 « Statistiques spatiales ».

   Dépend de : lib/d3.v7.9.0.min.js (d3 global) et des centres window.CENTRES.
   N'a besoin d'aucune donnée de voisinage : la page lui donne les contours
   (`features`), une fonction de couleur et des listes de flèches.

   IMPORTANT – sens des contours : `features` doit être donné dans la même forme
   que pour globe.gl (anneaux déjà retournés, convention sphérique de d3).
   Ce module ne modifie JAMAIS le tableau reçu ni ses contours.

   Exemple d'utilisation :
     const carte = Planisphere.creer(document.getElementById('plan'), features,
                                     { theme: 'clair', cemac: ['CMR','GAB','COG','CAF','TCD','GNQ'] });
     carte.colorier(iso => ({ fond: '#f08060', trait: '#0b0b0b', efface: false, relief: false }));
     carte.fleches([{ de: 'CMR', vers: 'GAB', poids: 4239263 }], { proportionnel: true });
     carte.surClic(iso => console.log(iso));          // iso = null pour l'océan
     carte.surSurvol(iso => '<div class="bulle">' + iso + '</div>');
   ========================================================================== */
(function () {
  'use strict';

  // ---- Couleurs propres à chaque thème (mêmes valeurs que THEMES de index.html) ----
  // « efface » : opacité des pays effacés (index.html ajoute '66' / '55' en hexadécimal
  // à la couleur : 0x66/255 = 0,40 en clair ; 0x55/255 = 0,33 en sombre).
  // Le graticule n'existe pas dans THEMES (globe.gl le gère) : valeurs discrètes choisies ici.
  const THEMES = {
    sombre: { ocean: '#0a1424', sans: '#22252b', traitAutre: 'rgba(255,255,255,0.12)',
              traitEfface: 'rgba(255,255,255,0.05)', cemac: '#f2c14e', efface: 0.333,
              graticule: 'rgba(255,255,255,0.10)', fleche: '#e8664f',
              panneau: 'rgba(14,18,28,0.88)', encre: '#f0efec', encre2: '#c3c2b7',
              bord: 'rgba(255,255,255,0.10)' },
    clair:  { ocean: '#c9d8e8', sans: '#e4e3de', traitAutre: 'rgba(11,11,11,0.18)',
              traitEfface: 'rgba(11,11,11,0.06)', cemac: '#c08a00', efface: 0.40,
              graticule: 'rgba(11,11,11,0.12)', fleche: '#c8463d',
              panneau: 'rgba(255,255,255,0.94)', encre: '#0b0b0b', encre2: '#3d3c39',
              bord: 'rgba(11,11,11,0.12)' }
  };

  // ---- Réglages des flèches ------------------------------------------------------
  const STYLE_FLECHES = { fixe: 3.5, min: 1.5, max: 14, opacite: 0.62, tete: 8, teteK: 1.5, demi: 3.5, demiK: 1.0 };
  const STYLE_RESEAU  = { fixe: 1.2, min: 0.7, max: 5,  opacite: 0.26, tete: 5, teteK: 1.5, demi: 2.5, demiK: 1.0 };
  const COURBURE = 0.2;           // flèche courbe : décalage du point de contrôle = 20 % de la longueur
  const nf0 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });

  // ---- Feuille de style (ajoutée une seule fois, texte de 16 px minimum) ------------
  function injecterStyle() {
    if (document.getElementById('planisphere-css')) return;
    const s = document.createElement('style');
    s.id = 'planisphere-css';
    s.textContent = `
      .planisphere { position: relative; width: 100%; height: 100%; overflow: hidden; }
      .planisphere svg { display: block; width: 100%; height: 100%; cursor: grab; touch-action: none; }
      .planisphere svg:active { cursor: grabbing; }
      .planisphere .pl-pays path { stroke-linejoin: round; }
      .pl-bulle { position: absolute; z-index: 5; pointer-events: none; display: none; max-width: 340px; }
      /* Même apparence que .bulle de index.html, mais en 16 px pour le vidéoprojecteur. */
      .pl-bulle .bulle { border-radius: 8px; padding: 8px 12px; font-family: "Segoe UI", system-ui, sans-serif;
        font-size: 16px; line-height: 1.4; background: rgba(10,14,22,0.94); color: #f0efec;
        border: 1px solid rgba(255,255,255,0.10); }
      .pl-bulle .bulle b { font-size: 17px; }
      .pl-bulle .bulle .v { font-variant-numeric: tabular-nums; }
      .pl-bulle .bulle .clic { color: #5fd4ff; font-size: 16px; }
      .pl-clair .pl-bulle .bulle { background: rgba(255,255,255,0.97); color: #0b0b0b;
        border-color: rgba(11,11,11,0.12); box-shadow: 0 2px 10px rgba(0,0,0,0.15); }
      .pl-clair .pl-bulle .bulle .clic { color: #0a6fb0; }
      .pl-legende { position: absolute; right: 14px; bottom: 14px; z-index: 4; pointer-events: none;
        padding: 10px 14px; border-radius: 12px; font-family: "Segoe UI", system-ui, sans-serif;
        font-size: 16px; line-height: 1.35; border: 1px solid var(--pl-bord); background: var(--pl-panneau);
        color: var(--pl-encre); max-width: 300px; }
      .pl-legende .pl-titre { font-weight: 600; margin-bottom: 6px; }
      .pl-legende .pl-ligne { display: flex; align-items: center; gap: 10px; margin-top: 2px;
        font-variant-numeric: tabular-nums; color: var(--pl-encre2); }
      .pl-legende svg { flex: none; width: 56px; height: 20px; cursor: default; }
    `;
    document.head.appendChild(s);
  }

  let compteur = 0;   // pour des identifiants de clipPath uniques si plusieurs cartes

  // ===========================================================================
  function creer(conteneur, features, options) {
    const d3 = window.d3;
    if (!d3) throw new Error('Planisphere : d3 est introuvable (lib/d3.v7.9.0.min.js).');
    options = options || {};
    injecterStyle();

    let nomTheme = options.theme === 'sombre' ? 'sombre' : 'clair';
    const cemac = new Set(options.cemac || []);
    const CENTRES = () => window.CENTRES || {};
    const idClip = 'pl-clip-' + (++compteur);

    // ---- Structure DOM ----
    const racine = document.createElement('div');
    racine.className = 'planisphere';
    conteneur.appendChild(racine);
    const svg = d3.select(racine).append('svg');
    const defs = svg.append('defs');
    const clipChemin = defs.append('clipPath').attr('id', idClip).append('path');
    const gZoom = svg.append('g').attr('class', 'pl-zoom');
    const ocean = gZoom.append('path').attr('class', 'pl-ocean');
    const graticule = gZoom.append('path').attr('class', 'pl-graticule').attr('fill', 'none')
      .attr('vector-effect', 'non-scaling-stroke').attr('stroke-width', 0.8);
    const gPays = gZoom.append('g').attr('class', 'pl-pays');
    // Les flèches sont dans l'espace de l'écran (pas zoomées) : leur épaisseur et leur pointe
    // gardent la même taille à l'écran, quel que soit le zoom. Un clip les garde dans la carte.
    const gSurcouche = svg.append('g').attr('clip-path', `url(#${idClip})`).style('pointer-events', 'none');
    const gReseau = gSurcouche.append('g').attr('class', 'pl-reseau');
    const gFleches = gSurcouche.append('g').attr('class', 'pl-fleches');
    const bulle = document.createElement('div');
    bulle.className = 'pl-bulle';
    racine.appendChild(bulle);
    const legende = document.createElement('div');
    legende.className = 'pl-legende';
    legende.style.display = 'none';
    racine.appendChild(legende);

    // ---- État ----
    let w = 0, h = 0;
    let transformation = d3.zoomIdentity;
    let fnCouleur = null, fnClic = null, fnSurvol = null;
    let listeFleches = null, listeReseau = null;      // { segments, style, proportionnel, echelle, legende }
    let planifie = false;

    const projection = d3.geoEqualEarth();
    const chemin = d3.geoPath(projection);
    const SPHERE = { type: 'Sphere' };
    const GRATICULE = d3.geoGraticule10();
    const T = () => THEMES[nomTheme];

    // Sélection des pays. On ne copie ni ne modifie `features` : seul un index est lu.
    const liste = Array.from(features);
    const parIso = new Map(liste.map(f => [f.properties.iso_a3, f]));
    const rang = new Map(liste.map((f, i) => [f, i]));
    const priorite = new Map();   // contour à dessiner par-dessus : 0 normal, 1 CEMAC, 2 relief
    const pays = gPays.selectAll('path').data(liste).join('path')
      .each(function (f) { this.__iso = f.properties.iso_a3; })
      .attr('vector-effect', 'non-scaling-stroke');

    // ---- Dimensions et projection ----
    function mesurer() {
      const r = conteneur.getBoundingClientRect();
      return [Math.round(r.width), Math.round(r.height)];
    }
    function ajuster() {
      projection.fitExtent([[8, 8], [w - 8, h - 8]], SPHERE);
      ocean.attr('d', chemin(SPHERE));
      graticule.attr('d', chemin(GRATICULE));
      pays.attr('d', chemin);
      majClip();
    }
    function majClip() {
      clipChemin.attr('d', chemin(SPHERE)).attr('transform', transformation.toString());
    }

    // ---- Zoom (molette) et déplacement (souris) ----
    const zoom = d3.zoom().scaleExtent([1, 16])
      .filter(e => e.type !== 'dblclick' && !e.button && (!e.ctrlKey || e.type === 'wheel'))
      .on('zoom', e => {
        transformation = e.transform;
        gZoom.attr('transform', transformation);
        majClip();
        cacherBulle();
        planifierFleches();
      });
    svg.call(zoom);
    function reglerZoom() {
      zoom.extent([[0, 0], [w, h]]).translateExtent([[0, 0], [w, h]]);
    }

    // ---- Peinture des pays ----
    function peindre() {
      const t = T();
      racine.classList.toggle('pl-clair', nomTheme === 'clair');
      racine.classList.toggle('pl-sombre', nomTheme === 'sombre');
      racine.style.setProperty('--pl-panneau', t.panneau);
      racine.style.setProperty('--pl-encre', t.encre);
      racine.style.setProperty('--pl-encre2', t.encre2);
      racine.style.setProperty('--pl-bord', t.bord);
      ocean.attr('fill', t.ocean);
      graticule.attr('stroke', t.graticule);
      // Pays d'origine des flèches (s'il n'y en a qu'un) : c'est le pays choisi, tracé par-dessus ses voisins.
      const origines = new Set(listeFleches ? listeFleches.segments.map(s => s.de) : []);
      const choisi = origines.size === 1 ? Array.from(origines)[0] : null;
      pays.each(function (f) {
        const iso = f.properties.iso_a3;
        const o = (fnCouleur && fnCouleur(iso)) || {};
        const estCemac = cemac.has(iso);
        let trait = o.trait || t.traitAutre, epais = 0.6, prio = 0;
        if (o.efface) { trait = o.trait || t.traitEfface; }
        else if (estCemac && !o.relief) { trait = t.cemac; epais = 1.8; prio = 1; }   // contour or
        if (o.relief) { trait = o.trait || trait; epais = 2.6; prio = 2; }           // pays choisi ou voisin
        if (o.relief && iso === choisi) { epais = 3.4; prio = 3; }
        priorite.set(f, prio);
        d3.select(this).attr('fill', o.fond || t.sans)
          .attr('fill-opacity', o.efface ? t.efface : 1)
          .attr('stroke', trait).attr('stroke-width', epais)
          .attr('stroke-opacity', o.efface ? 0.6 : 1);
      });
      // Les contours épais passent au-dessus des autres (ordre stable).
      pays.sort((a, b) => (priorite.get(a) - priorite.get(b)) || (rang.get(a) - rang.get(b)));
    }

    // ---- Bulle de survol ----
    function montrerBulle(e, html) {
      if (!html) { cacherBulle(); return; }
      bulle.innerHTML = /class\s*=\s*["'][^"']*\bbulle\b/.test(html) ? html : `<div class="bulle">${html}</div>`;
      bulle.style.display = 'block';
      const r = racine.getBoundingClientRect();
      let x = e.clientX - r.left + 16, y = e.clientY - r.top + 16;
      const bw = bulle.offsetWidth, bh = bulle.offsetHeight;
      if (x + bw > r.width - 4) x = e.clientX - r.left - bw - 16;
      if (y + bh > r.height - 4) y = e.clientY - r.top - bh - 16;
      bulle.style.left = Math.max(4, x) + 'px';
      bulle.style.top = Math.max(4, y) + 'px';
    }
    function cacherBulle() { bulle.style.display = 'none'; }

    svg.on('mousemove', e => {
      if (e.buttons) { cacherBulle(); return; }
      const iso = e.target && e.target.__iso;
      if (iso && fnSurvol) montrerBulle(e, fnSurvol(iso)); else cacherBulle();
    });
    svg.on('mouseleave', cacherBulle);
    // d3.zoom supprime lui-même le clic qui termine un déplacement à la souris.
    svg.on('click', e => { if (fnClic) fnClic((e.target && e.target.__iso) || null); });

    // ---- Flèches : calcul des segments (gestion de l'antiméridien) ----
    function preparer(entrees, style, proportionnel, titreLegende) {
      const C = CENTRES(), segments = [], ignores = [];
      const valides = [];
      (entrees || []).forEach(l => {
        if (!l || l.de === l.vers) return;
        const a = C[l.de], b = C[l.vers];
        if (!a || !b) { ignores.push(l.de + '→' + l.vers); return; }
        if (proportionnel && !(isFinite(l.poids) && l.poids > 0)) { ignores.push(l.de + '→' + l.vers); return; }
        valides.push({ de: l.de, vers: l.vers, poids: l.poids, a, b });
      });
      // Échelle en racine carrée : largeur = k·√poids, bornée entre min et max.
      // k est calculé sur la liste reçue : le plus gros poids prend la largeur max.
      let echelle = null, maxPoids = 0;
      if (proportionnel && valides.length) {
        maxPoids = d3.max(valides, v => v.poids);
        const k = style.max / Math.sqrt(maxPoids);
        echelle = p => Math.min(style.max, Math.max(style.min, k * Math.sqrt(p)));
      }
      // Les plus gros liens sont dessinés en dernier (au-dessus).
      valides.sort((x, y) => (x.poids || 0) - (y.poids || 0));
      valides.forEach(v => {
        const larg = echelle ? echelle(v.poids) : style.fixe;
        const dl = v.b[0] - v.a[0];
        if (Math.abs(dl) > 180) {
          // Le plus court chemin traverse l'antiméridien : on trace deux demi-flèches,
          // l'une qui sort par un bord, l'autre qui entre par le bord opposé (le clip coupe le reste).
          const dec = dl > 0 ? -360 : 360;
          segments.push({ a: v.a, b: [v.b[0] + dec, v.b[1]], larg, de: v.de, vers: v.vers, poids: v.poids });
          segments.push({ a: [v.a[0] - dec, v.a[1]], b: v.b, larg, de: v.de, vers: v.vers, poids: v.poids });
        } else {
          segments.push({ a: v.a, b: v.b, larg, de: v.de, vers: v.vers, poids: v.poids });
        }
      });
      return { segments, style, proportionnel, echelle, maxPoids, ignores, titreLegende };
    }

    // Géométrie d'une flèche courbe en coordonnées d'écran : corps (courbe de Bézier
    // quadratique arrêtée à la base de la pointe) + triangle de pointe.
    function geometrie(A, B, larg, st) {
      const dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy);
      if (d < 3) return null;
      const C = [(A[0] + B[0]) / 2 + COURBURE * dy, (A[1] + B[1]) / 2 - COURBURE * dx];
      const P = t => [(1 - t) * (1 - t) * A[0] + 2 * (1 - t) * t * C[0] + t * t * B[0],
                      (1 - t) * (1 - t) * A[1] + 2 * (1 - t) * t * C[1] + t * t * B[1]];
      const L = Math.min(st.tete + st.teteK * larg, 0.45 * d);
      // t du point de la courbe situé à la distance L de l'arrivée (recherche par pas).
      let te = 0, prec = 1, dPrec = 0;
      for (let i = 1; i <= 60; i++) {
        const t = 1 - i / 60, p = P(t), dd = Math.hypot(B[0] - p[0], B[1] - p[1]);
        if (dd >= L) { te = prec + (t - prec) * (L - dPrec) / ((dd - dPrec) || 1); break; }
        prec = t; dPrec = dd;
      }
      const E = P(te);
      const ux = B[0] - E[0], uy = B[1] - E[1], un = Math.hypot(ux, uy) || 1;
      const nx = -uy / un, ny = ux / un, demi = st.demi + st.demiK * larg;
      const Q = [(1 - te) * A[0] + te * C[0], (1 - te) * A[1] + te * C[1]];   // contrôle de la courbe coupée
      const f = n => n.toFixed(1);
      return {
        corps: `M${f(A[0])},${f(A[1])}Q${f(Q[0])},${f(Q[1])} ${f(E[0])},${f(E[1])}`,
        pointe: `M${f(B[0])},${f(B[1])}L${f(E[0] + nx * demi)},${f(E[1] + ny * demi)}L${f(E[0] - nx * demi)},${f(E[1] - ny * demi)}Z`
      };
    }

    function dessinerCouche(couche, etat) {
      const t = T();
      // d3 ramène toute longitude dans [-180, 180] : pour les demi-flèches qui dépassent
      // le bord (antiméridien), on prolonge à la main. À latitude fixe, x est linéaire en longitude,
      // donc x(λ) = x(λ ramenée) + n · (largeur d'un tour complet), avec n le nombre de tours de décalage.
      const projeter = ll => {
        const lat = ll[1], lng = ll[0];
        const ramene = ((lng + 180) % 360 + 360) % 360 - 180, n = Math.round((lng - ramene) / 360);
        const p = projection([ramene, lat]);
        if (n) p[0] += n * 2 * (projection([90, lat])[0] - projection([-90, lat])[0]);
        return transformation.apply(p);
      };
      const items = [];
      if (etat) etat.segments.forEach(s => {
        const g = geometrie(projeter(s.a), projeter(s.b), s.larg, etat.style);
        if (g) items.push({ s, g, a: projeter(s.a) });
      });
      couche.attr('opacity', null);
      couche.selectAll('g.pl-fl').data(items).join(enter => {
        const g = enter.append('g').attr('class', 'pl-fl');
        g.append('path').attr('class', 'corps').attr('fill', 'none').attr('stroke-linecap', 'butt');
        g.append('path').attr('class', 'pointe');
        g.append('circle').attr('class', 'origine');
        return g;
      }).each(function (it) {
        const g = d3.select(this), st = etat.style;
        // L'opacité est portée par le groupe : corps, pointe et origine d'une même flèche
        // ne se superposent pas en foncé, seules deux flèches différentes se renforcent.
        g.attr('opacity', st.opacite);
        g.select('.corps').attr('d', it.g.corps).attr('stroke', t.fleche).attr('stroke-width', it.s.larg);
        g.select('.pointe').attr('d', it.g.pointe).attr('fill', t.fleche);
        g.select('.origine').attr('cx', it.a[0]).attr('cy', it.a[1])
          .attr('r', Math.max(2.5, it.s.larg * 0.6 + 1)).attr('fill', t.fleche);
      });
    }

    function dessinerFleches() {
      planifie = false;
      if (!w) return;
      dessinerCouche(gReseau, listeReseau);
      dessinerCouche(gFleches, listeFleches);
    }
    function planifierFleches() {
      if (planifie) return;
      planifie = true;
      requestAnimationFrame(dessinerFleches);
    }

    // ---- Légende de l'épaisseur (seulement en mode proportionnel) ----
    function majLegende() {
      const e = (listeFleches && listeFleches.proportionnel && listeFleches.echelle) ? listeFleches
              : (listeReseau && listeReseau.proportionnel && listeReseau.echelle) ? listeReseau : null;
      if (!e || !e.segments.length) { legende.style.display = 'none'; legende.innerHTML = ''; return; }
      // Trois repères : le poids maximal, puis le quart et le seizième (largeurs ½ et ¼ du maximum).
      const arrondi = v => Number(v.toPrecision(2));
      const reperes = [e.maxPoids, e.maxPoids / 4, e.maxPoids / 16].map(arrondi);
      const lignes = reperes.map(v => ({ v, larg: e.echelle(v) }))
        .filter(r => r.larg >= e.style.min + 0.01);   // on n'affiche pas un repère écrasé par le minimum
      const fmt = v => (v < 10 ? nf2 : nf0).format(v);
      const couleur = T().fleche;
      legende.innerHTML = `<div class="pl-titre">${e.titreLegende}</div>` +
        lignes.map(r => `<div class="pl-ligne"><svg viewBox="0 0 56 20"><line x1="2" y1="10" x2="54" y2="10"` +
          ` stroke="${couleur}" stroke-opacity="0.75" stroke-width="${r.larg.toFixed(2)}"/></svg><span>${fmt(r.v)}</span></div>`).join('');
      legende.style.display = 'block';
    }

    function enregistrer(entrees, opts, style, cible) {
      opts = opts || {};
      const prop = !!opts.proportionnel;
      const titre = opts.legende || 'Épaisseur de la flèche proportionnelle au poids du lien';
      const etat = (entrees && entrees.length) ? preparer(entrees, style, prop, titre) : null;
      if (cible === 'fleches') listeFleches = etat; else listeReseau = etat;
      if (etat && etat.ignores.length) console.info('Planisphere : liens ignorés (centre ou poids manquant) : ' + etat.ignores.join(', '));
      if (cible === 'fleches') peindre();            // le pays d'origine change de priorité de tracé
      majLegende();
      dessinerFleches();
    }

    // ---- Interface publique (voir contrat_donnees.md) ----
    const carte = {
      colorier(fn) { fnCouleur = fn; peindre(); return carte; },
      fleches(entrees, opts) { enregistrer(entrees, opts, STYLE_FLECHES, 'fleches'); return carte; },
      reseau(entrees, opts) { enregistrer(entrees, opts, STYLE_RESEAU, 'reseau'); return carte; },
      surClic(fn) { fnClic = fn; return carte; },
      surSurvol(fn) { fnSurvol = fn; return carte; },
      centrer(iso) {
        let cible = d3.zoomIdentity;
        const f = iso && parIso.get(iso);
        if (f) {
          const [[x0, y0], [x1, y1]] = chemin.bounds(f);
          const c = CENTRES()[iso];
          const p = c ? projection(c) : [(x0 + x1) / 2, (y0 + y1) / 2];
          // Zoom assez fort pour voir le pays et ses voisins, borné entre 2 et 6.
          const k = Math.max(2, Math.min(6, 0.35 * w / Math.max(x1 - x0, 1), 0.35 * h / Math.max(y1 - y0, 1)));
          const tx = Math.min(0, Math.max(w - k * w, w / 2 - k * p[0]));
          const ty = Math.min(0, Math.max(h - k * h, h / 2 - k * p[1]));
          cible = d3.zoomIdentity.translate(tx, ty).scale(k);
        }
        svg.transition().duration(750).call(zoom.transform, cible);
        return carte;
      },
      theme(nom) {
        nomTheme = nom === 'sombre' ? 'sombre' : 'clair';
        peindre(); majLegende(); dessinerFleches();
        return carte;
      },
      redimensionner() {
        const [nw, nh] = mesurer();
        if (nw < 10 || nh < 10) return carte;          // conteneur masqué : on attend
        const ancienW = w, ancienH = h, t = transformation;
        w = nw; h = nh;
        svg.attr('viewBox', `0 0 ${w} ${h}`);
        ajuster();
        reglerZoom();
        // On garde le niveau de zoom et la zone regardée, proportionnellement à la nouvelle taille.
        const r = ancienW ? t.k : 1;
        const tx = ancienW ? t.x * w / ancienW : 0, ty = ancienH ? t.y * h / ancienH : 0;
        svg.call(zoom.transform, d3.zoomIdentity.translate(
          Math.min(0, Math.max(w - r * w, tx)), Math.min(0, Math.max(h - r * h, ty))).scale(r));
        dessinerFleches();
        return carte;
      },
      afficher(oui) {
        racine.style.display = oui ? '' : 'none';
        if (oui) requestAnimationFrame(() => carte.redimensionner());
        return carte;
      }
    };

    // ---- Démarrage ----
    const [w0, h0] = mesurer();
    w = Math.max(w0, 10); h = Math.max(h0, 10);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    ajuster(); reglerZoom(); peindre();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => carte.redimensionner()).observe(conteneur);
    else window.addEventListener('resize', () => carte.redimensionner());
    return carte;
  }

  window.Planisphere = { creer };
})();
