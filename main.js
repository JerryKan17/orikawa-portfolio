/* orikawa laurentin · main.js
   1. Vague des boutons   2. Hero (titre ajusté, bascule au survol)   2b. Lightbox   2c. Filtres de Works
   2d. Works : projets lus dans data/works.json
   3. Header (section en cours)   3b. Menu (tablette et téléphone)   4. Apparition au scroll
   4b. About (GIF des bulles)   6. Curseur
   7. Contact (e-mail, grande vague)   8. Sons (bouton, survols, clics)
   Le moteur de sons (0) est en haut pour que toutes les sections puissent l'appeler. */
(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* 0. SONS : MOTEUR -----------------------------------------------------------
     Les fichiers vont dans assets/sounds/, au nom indiqué ici (+ .mp3).
     Actifs par défaut : le visiteur peut les couper avec le bouton du header (choix mémorisé).
     Un fichier absent est simplement ignoré.
     Les navigateurs interdisent tout son avant le premier clic (ou la première touche) du visiteur ;
     le survol et le défilement ne comptent pas. Les sons passent donc par Web Audio, qui se
     débloque au premier clic n'importe où sur la page (voir unlockAudio). D'ici là, les sons sont
     ignorés (pas de rafale au déblocage) et le bouton du header attend (classe is-pending).
     volume : de 0 à 1 (multiplié par MASTER) · throttle : délai minimum entre deux lectures (ms) */
  const SOUND_DIR = 'assets/sounds/';
  const MASTER = 0.8;
  const SOUNDS = {
    'toggle-on':     { volume: 0.6 },
    'toggle-off':    { volume: 0.5 },
    'ui-hover':      { volume: 0.18, throttle: 60 },
    'ui-click':      { volume: 0.4 },
    'hero-reveal':   { volume: 0.5 },
    'lightbox-close':{ volume: 0.45 },
    'card-hover':    { volume: 0.25, throttle: 90 },
    'bubble-1':      { volume: 0.35 },
    'bubble-2':      { volume: 0.35 },
    'bubble-3':      { volume: 0.35 },
    'bubble-4':      { volume: 0.35 },
    'bubble-5':      { volume: 0.35 },
    'bubble-6':      { volume: 0.35 },
    'wave-pluck':    { volume: 0.5 }, // pas de spam : géré par la vague de Contact (section 7)
    'copy':          { volume: 0.5 },
  };
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const sfx = {
    on: true,
    ctx: AudioCtx ? new AudioCtx() : null, // créé « suspendu » : le premier clic le débloque
    buffers: {},          // sons décodés (Web Audio)
    elements: {},         // repli sans Web Audio, ou site ouvert sans serveur : balises <audio>
    loading: {},
    missing: new Set(),
    last: {},
    unlocked: false,      // le navigateur a autorisé le son (contexte Web Audio en marche)
    resumeAsked: false,   // un geste a demandé le déblocage (le navigateur peut encore le refuser)
    pendingTarget: null,  // élément touché alors que le son attendait encore (voir le bouton des sons)
  };

  function loadElement(name) {
    if (!sfx.elements[name]) {
      const a = new Audio(SOUND_DIR + name + '.mp3');
      a.preload = 'auto';
      a.addEventListener('error', () => sfx.missing.add(name), { once: true });
      sfx.elements[name] = a;
    }
    return sfx.elements[name];
  }

  function loadSound(name) {
    if (sfx.loading[name]) return;
    sfx.loading[name] = true;
    if (!sfx.ctx) { loadElement(name); return; }
    fetch(SOUND_DIR + name + '.mp3')
      .then((res) => { if (!res.ok) throw new Error(res.status); return res.arrayBuffer(); })
      .then((data) => new Promise((ok, ko) => sfx.ctx.decodeAudioData(data, ok, ko)))
      .then((buffer) => { sfx.buffers[name] = buffer; })
      .catch(() => loadElement(name)); // fichier absent ou site sans serveur : balise <audio>
  }

  // Durée d'un son en secondes, lue dans le fichier (0 tant qu'elle n'est pas connue)
  function soundDuration(name) {
    const b = sfx.buffers[name];
    if (b) return b.duration;
    const a = sfx.elements[name];
    return a && Number.isFinite(a.duration) ? a.duration : 0;
  }

  // Le son peut-il partir maintenant ? Oui si le navigateur l'a autorisé, ou si le geste en cours
  // vient de le débloquer (le son part alors quelques millisecondes plus tard, dès que le contexte
  // tourne). Sinon on l'ignore : aucun son n'est mis en attente, donc pas de rafale au déblocage.
  function canPlayNow() {
    if (!sfx.ctx) return sfx.unlocked;
    if (sfx.ctx.state === 'running') return true;
    if (!sfx.resumeAsked) return false;
    return !navigator.userActivation || navigator.userActivation.isActive;
  }

  function playSound(name) {
    const def = SOUNDS[name];
    if (!sfx.on || !canPlayNow() || !def || sfx.missing.has(name)) return;
    const now = performance.now();
    if (def.throttle && now - (sfx.last[name] || 0) < def.throttle) return;
    sfx.last[name] = now;
    const volume = Math.min(1, def.volume * MASTER);
    const buffer = sfx.buffers[name];
    if (buffer && sfx.ctx) {
      const src = sfx.ctx.createBufferSource();
      const gain = sfx.ctx.createGain();
      src.buffer = buffer;
      gain.gain.value = volume;
      src.connect(gain).connect(sfx.ctx.destination);
      src.start();
      return;
    }
    const el = sfx.elements[name];
    if (!el) return; // pas encore chargé
    const a = el.cloneNode(); // une copie par lecture : les sons peuvent se superposer
    a.volume = volume;
    a.play().catch(() => {});
  }

  function markUnlocked() {
    if (sfx.unlocked) return;
    sfx.unlocked = true;
    document.dispatchEvent(new Event('sound:unlocked'));
  }

  // Premier clic / première touche, n'importe où : le son est débloqué pour toute la visite.
  // Écouté en phase de capture, pour passer avant les clics des boutons (et le pincement de la vague).
  // Le son n'est considéré comme débloqué que quand le navigateur l'a réellement autorisé :
  // certains gestes (Échap, un toucher qui fait défiler) ne suffisent pas.
  const UNLOCK_EVENTS = ['pointerdown', 'keydown', 'touchend', 'click'];
  function unlockAudio(e) {
    if (e.type === 'keydown' && ['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) return;
    // Retenu au début du geste (pas au « click », qui arrive après le déblocage)
    if (e.type !== 'click') sfx.pendingTarget = sfx.unlocked ? null : e.target;
    sfx.resumeAsked = true;
    if (!sfx.ctx) { markUnlocked(); return; } // sans Web Audio : balises <audio>, autorisées après un geste
    if (sfx.ctx.state === 'running') { markUnlocked(); return; }
    // Aussi après coup : le navigateur peut suspendre le son (onglet en arrière-plan sur iPhone)
    sfx.ctx.resume().then(() => { if (sfx.ctx.state === 'running') markUnlocked(); }).catch(() => {});
  }
  UNLOCK_EVENTS.forEach((type) => window.addEventListener(type, unlockAudio, { capture: true, passive: true }));
  if (sfx.ctx) {
    sfx.ctx.addEventListener('statechange', () => { if (sfx.ctx.state === 'running') markUnlocked(); });
  }

  /* 1. VAGUE DES BOUTONS --------------------------------------------------
     Zigzag de 3 traits, injecté dans chaque bouton portant [data-wave] :
     il se dessine au survol (voir styles.css). Le logo, lui, a sa propre vague (SVG).
     Pour utiliser la vraie vague exportée de Figma, remplace les points de ZIGZAG
     ou la fonction makeWave() par ton SVG. */
  const NS = 'http://www.w3.org/2000/svg';
  const ZIGZAG = [[2, 4], [35, 16], [68, 4], [101, 16], [134, 4], [167, 16], [198, 4]];
  const OFFSETS = [0, 5, 10]; // écart vertical entre les 3 traits

  function makeWave() {
    const wrap = document.createElement('span');
    wrap.className = 'wave';
    wrap.setAttribute('aria-hidden', 'true');

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 200 28');
    svg.setAttribute('preserveAspectRatio', 'none');

    OFFSETS.forEach((dy) => {
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', ZIGZAG.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + (y + dy)).join(' '));
      path.setAttribute('pathLength', '1'); // pour animer le tracé de 0 à 100 %
      svg.appendChild(path);
    });

    wrap.appendChild(svg);
    return wrap;
  }

  function decorateWave(el) {
    const label = document.createElement('span');
    label.className = 'btn__label';
    while (el.firstChild) label.appendChild(el.firstChild);
    el.appendChild(label);
    el.appendChild(makeWave());
  }
  document.querySelectorAll('[data-wave]').forEach(decorateWave);

  /* 2. HERO ---------------------------------------------------------------- */
  const hero = document.querySelector('[data-hero]');
  const header = document.querySelector('[data-header]');
  const title = hero.querySelector('.hero__title');
  const veil = hero.querySelector('.hero__veil');
  const showreelBtn = hero.querySelector('[data-showreel]');
  const video = hero.querySelector('.hero__video');

  // Taille du titre : la plus grande possible dans TITLE_WIDTH de la largeur utile
  // et TITLE_HEIGHT de la hauteur libre entre le header et le bas du hero.
  // Écran en hauteur (téléphone, tablette) : le titre est limité par la largeur, il en prend davantage.
  const TITLE_WIDTH = 0.86;
  const TITLE_WIDTH_PORTRAIT = 0.97;
  const TITLE_HEIGHT = 0.78;
  function fitTitle() {
    const cs = getComputedStyle(veil);
    const portrait = veil.clientHeight > veil.clientWidth;
    const availW = (veil.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) * (portrait ? TITLE_WIDTH_PORTRAIT : TITLE_WIDTH);
    const availH = (veil.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) * TITLE_HEIGHT;
    const probe = 100;

    title.style.setProperty('--title-size', probe + 'px');
    // offsetWidth/Height : insensibles aux transformations de l'animation d'entrée.
    // L'espacement des lettres, lui, est animé (plus large au départ) : on le fige à sa valeur finale
    // le temps de la mesure, sinon le titre serait calculé trop petit.
    const lines = Array.from(title.children);
    lines.forEach((l) => l.style.setProperty('letter-spacing', '-.03em', 'important'));
    const textW = Math.max(...lines.map((l) => l.offsetWidth));
    const textH = title.offsetHeight;
    lines.forEach((l) => l.style.removeProperty('letter-spacing'));
    if (!textW || !textH) return;

    const size = Math.min((probe * availW) / textW, (probe * availH) / textH);
    title.style.setProperty('--title-size', size.toFixed(1) + 'px');
  }

  let fitFrame = 0;
  const scheduleFit = () => {
    cancelAnimationFrame(fitFrame);
    fitFrame = requestAnimationFrame(fitTitle);
  };
  fitTitle();
  window.addEventListener('resize', scheduleFit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);

  // Bascule : vidéo à travers le texte (repos) <-> vidéo en plein fond (survol de « See showreel »)
  let revealed = false;
  function setReveal(on) {
    if (on === revealed) return;
    revealed = on;
    if (on) playSound('hero-reveal');
    hero.classList.toggle('is-reveal', on);
    syncHeader();
    document.dispatchEvent(new Event('cursor:refresh'));
  }
  showreelBtn.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') setReveal(true); });
  showreelBtn.addEventListener('pointerleave', () => setReveal(false));
  showreelBtn.addEventListener('focus', () => { if (showreelBtn.matches(':focus-visible')) setReveal(true); });
  showreelBtn.addEventListener('blur', () => setReveal(false));

  // Vidéo absente (pas encore ajoutée) : on la cache, le dégradé de remplacement reste visible.
  // L'erreur peut survenir avant que ce script ne tourne, d'où la vérification immédiate.
  function whenVideoFails(v, cb) {
    if (v.error || v.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) cb();
    else v.addEventListener('error', cb, { once: true });
  }
  whenVideoFails(video, () => { video.hidden = true; });
  // La vidéo n'apparaît que lorsqu'elle joue vraiment (voir .hero.has-video dans styles.css).
  // Si iOS bloque la lecture automatique (économie d'énergie…), elle reste cachée et le dégradé
  // garde le titre lisible ; si elle finit par se lancer (au premier toucher, par exemple), elle apparaît.
  const markVideoPlaying = () => hero.classList.add('has-video');
  if (!video.paused && video.readyState >= 3) markVideoPlaying();
  else video.addEventListener('playing', markVideoPlaying, { once: true });
  // Lecture automatique refusée : un toucher sur la page compte comme un geste de l'utilisateur,
  // on retente alors (une seule fois), si le hero est visible et que le mouvement n'est pas réduit.
  document.addEventListener('pointerdown', () => {
    if (video.paused && !video.hidden && !reduceMotion.matches && !hero.classList.contains('is-offscreen')) {
      video.play().catch(() => {});
    }
  }, { once: true, passive: true });

  // Mouvement réduit : la vidéo reste à l'arrêt.
  function applyMotionPreference() {
    if (reduceMotion.matches) {
      video.removeAttribute('autoplay');
      video.pause();
    } else if (!video.hidden) {
      video.play().catch(() => {});
    }
  }
  applyMotionPreference();
  reduceMotion.addEventListener('change', applyMotionPreference);

  // Hero hors de l'écran : la vidéo et les animations du hero se mettent en pause (classe is-offscreen,
  // voir styles.css), pour ne pas consommer pendant qu'on lit le reste de la page.
  const heroOffscreen = () => hero.classList.contains('is-offscreen');
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      hero.classList.toggle('is-offscreen', !entry.isIntersecting);
      if (!entry.isIntersecting) video.pause();
      else if (!reduceMotion.matches && !video.hidden && !lbOpen) video.play().catch(() => {});
    }).observe(hero);
  }

  /* 2b. LIGHTBOX (showreel et projets) ---------------------------------------
     Ouverte par tout élément [data-film] : le bouton « See showreel » et les vignettes de Works.
     Elle lit les données du film (vidéo, titre, type, Brief, Concept, Tools) :
       - pour un projet de Works : dans data/works.json (voir section 2d) ;
       - pour le showreel : le projet coché « showreel » dans works.json (« showreel": true) ;
         s'il n'y en a pas (ou si le fichier n'est pas lu), sur le bouton lui-même (data-title, data-meta, data-video…).
     Un film au format 9:16 s'affiche en vertical, avec sa légende à droite.
     Un lien YouTube ou Vimeo (lien externe d'un projet, champ vidéo, ou data-video du showreel)
     est lu dans la lightbox avec le lecteur du site hébergeur (iframe), au lieu d'un nouvel onglet.
     Se ferme : clic en dehors du panneau, Échap, Retour arrière, bouton Précédent du navigateur
     (on empile une entrée d'historique à l'ouverture). */
  const lightbox = document.querySelector('[data-lightbox]');
  const lbVideo = lightbox.querySelector('.lightbox__video');
  const lbPanel = lightbox.querySelector('.lightbox__panel');
  const lbMissing = lightbox.querySelector('.lightbox__missing');
  const lbClose = lightbox.querySelector('[data-lightbox-close]');
  const lbFields = lightbox.querySelectorAll('[data-field]');
  const lbFrame = lightbox.querySelector('.lightbox__frame');
  let lbEmbed = null; // lecteur YouTube / Vimeo en cours (iframe)
  const pageParts = [header, document.getElementById('main'), document.querySelector('.site-footer')];

  let lbOpen = false;
  let lbReturnFocus = null;
  let lbInHistory = false;
  let lbHideTimer = 0;
  let lbToken = 0;

  function filmData(trigger) {
    const card = trigger.closest('.work');
    const work = (trigger.matches('[data-showreel]') && showreelWork) || (card && worksById.get(card.dataset.id));
    if (work) {
      const embed = workEmbed(work);
      return {
        title: work.title,
        meta: workMeta(work),
        embed,
        video: (work.video && work.video.mp4) || '',
        webm: (work.video && work.video.webm) || '',
        poster: '', // l'affiche (817 × 1089) sert de vignette, pas d'image d'attente pour une vidéo 16:9 / 9:16
        // Section masquée dans l'éditeur (hiddenSections) : vide ici, donc sa ligne est masquée
        brief: isShown(work, 'brief') ? work.brief || '' : '',
        concept: isShown(work, 'concept') ? work.concept || '' : '',
        tools: !isShown(work, 'tools') ? '' : Array.isArray(work.tools) ? work.tools.join(', ') : (work.tools || ''),
        vertical: work.format === '9:16' || !!(embed && embed.vertical),
      };
    }
    // Showreel sans projet lié : data-video peut aussi être un lien YouTube / Vimeo
    const d = trigger.dataset;
    const embed = embedFor(d.video);
    return {
      title: d.title || '', meta: d.meta || '', embed, video: d.video || '', webm: d.webm || '', poster: d.poster || '',
      brief: d.brief || '', concept: d.concept || '', tools: d.tools || '',
      vertical: d.format === '9:16' || !!(embed && embed.vertical),
    };
  }

  /* Proportions de la vidéo (largeur ÷ hauteur) : le cadre de la lightbox s'y adapte (--r, styles.css).
     - YouTube / Vimeo : vraies dimensions demandées à leur service oEmbed, dès le survol de la carte
       (la lightbox s'ouvre ainsi le plus souvent directement à la bonne taille), sinon à l'ouverture ;
     - fichier vidéo (MP4 / WebM, sur le site ou chez un hébergeur) : ses dimensions, lues au chargement ;
     - en attendant (ou si la réponse n'arrive pas) : le format du projet (16:9 ou 9:16), ou 9:16 pour un Short.
     Plus haute que large : disposition verticale (légende à côté, cadre sur toute la hauteur). */
  const RATIO_DEFAULT = 16 / 9;
  const RATIO_VERTICAL = 9 / 16;
  const ratioRequests = new Map(); // adresse oEmbed -> promesse des proportions (ou null)
  const ratioKnown = new Map();    // adresse oEmbed -> proportions déjà reçues

  function setRatio(r) {
    const ratio = Math.min(3, Math.max(0.4, r)); // garde-fou contre des dimensions aberrantes
    lightbox.style.setProperty('--r', ratio.toFixed(4));
    lightbox.classList.toggle('is-vertical', ratio < 1);
  }

  function embedRatio(embed) {
    if (!embed || !embed.oembed || !window.fetch) return Promise.resolve(null);
    if (!ratioRequests.has(embed.oembed)) {
      const request = fetch(embed.oembed, { credentials: 'omit' })
        .then((res) => (res.ok ? res.json() : null))
        .then((d) => {
          const r = d && Number(d.width) > 0 && Number(d.height) > 0 ? d.width / d.height : null;
          if (r) ratioKnown.set(embed.oembed, r);
          return r;
        })
        .catch(() => null); // hors ligne, vidéo privée… : on garde le format prévu
      ratioRequests.set(embed.oembed, request);
    }
    return ratioRequests.get(embed.oembed);
  }

  // Demande anticipée : au survol ou au focus d'un élément qui ouvre un film YouTube / Vimeo
  function prefetchRatio(e) {
    const trigger = e.target && e.target.closest && e.target.closest('[data-film]');
    if (!trigger) return;
    const film = filmData(trigger);
    if (film.embed) embedRatio(film.embed);
  }
  document.addEventListener('pointerover', prefetchRatio, { passive: true });
  document.addEventListener('focusin', prefetchRatio);

  function clearEmbed() {
    if (lbEmbed) { lbEmbed.remove(); lbEmbed = null; } // retirer l'iframe coupe aussi le son
  }

  // Lecteur YouTube / Vimeo à la place de la balise vidéo
  function showEmbed(film) {
    lbVideo.hidden = true;
    lbVideo.removeAttribute('src');
    const frame = document.createElement('iframe');
    frame.className = 'lightbox__embed';
    frame.src = film.embed.src;
    frame.title = (film.title ? film.title + ' · ' : '') + film.embed.provider + ' video';
    frame.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media; clipboard-write; web-share';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin'; // demandé par YouTube pour la lecture intégrée
    lbFrame.append(frame);
    lbEmbed = frame;
  }

  function showMissing() {
    lbVideo.hidden = true;
    lbMissing.hidden = false;
  }

  function loadFilm(film) {
    const token = ++lbToken;
    lbFields.forEach((el) => {
      el.textContent = film[el.dataset.field] || '';
      // Brief / Concept / Tools vides : la ligne est masquée (et le bloc entier s'il ne reste rien)
      const row = el.closest('.lightbox__facts > div');
      if (row) row.hidden = !el.textContent;
    });
    const facts = lightbox.querySelector('.lightbox__facts');
    if (facts) facts.hidden = !facts.querySelector(':scope > div:not([hidden])');
    // Proportions : déjà connues (survol de la carte), sinon le format prévu, corrigé dès que possible
    const guess = film.vertical ? RATIO_VERTICAL : RATIO_DEFAULT;
    setRatio((film.embed && ratioKnown.get(film.embed.oembed)) || guess);
    lbMissing.hidden = true;
    clearEmbed();
    if (film.embed) {
      showEmbed(film);
      embedRatio(film.embed).then((r) => { if (r && token === lbToken) setRatio(r); });
      return;
    }
    lbVideo.hidden = false;
    if (film.poster) lbVideo.poster = film.poster; else lbVideo.removeAttribute('poster');
    if (!film.video) { showMissing(); return; }
    // Fichier vidéo : ses propres dimensions, dès qu'elles sont lues
    lbVideo.addEventListener('loadedmetadata', () => {
      if (token === lbToken && lbVideo.videoWidth && lbVideo.videoHeight) setRatio(lbVideo.videoWidth / lbVideo.videoHeight);
    }, { once: true });
    // Vidéo absente (pas encore ajoutée) : message à la place
    lbVideo.addEventListener('error', () => { if (token === lbToken) showMissing(); }, { once: true });
    // WebM s'il existe et que le navigateur le lit, sinon MP4 (lu partout)
    lbVideo.src = film.webm && lbVideo.canPlayType('video/webm; codecs="vp9"') ? film.webm : film.video;
    lbVideo.muted = false;
    lbVideo.play().catch(() => {});
  }

  function openLightbox(trigger) {
    if (lbOpen) return;
    lbOpen = true;
    lbReturnFocus = trigger || document.activeElement;
    clearTimeout(lbHideTimer);

    setReveal(false);
    video.pause(); // la boucle du hero se met en pause pendant la lecture
    document.body.classList.add('has-lightbox');
    pageParts.forEach((el) => { if (el) el.inert = true; });

    loadFilm(filmData(trigger));
    lightbox.hidden = false;
    // Deux images d'attente pour que la transition d'ouverture joue bien
    requestAnimationFrame(() => requestAnimationFrame(() => lightbox.classList.add('is-open')));
    lbClose.focus({ preventScroll: true });

    history.pushState({ film: true }, '');
    lbInHistory = true;
    document.dispatchEvent(new Event('cursor:refresh'));
  }

  function closeLightbox(fromHistory) {
    if (!lbOpen) return;
    lbOpen = false;
    lbToken++;

    lightbox.classList.remove('is-open');
    playSound('lightbox-close');
    lbVideo.pause();
    clearEmbed();
    document.body.classList.remove('has-lightbox');
    pageParts.forEach((el) => { if (el) el.inert = false; });
    if (!reduceMotion.matches && !video.hidden && !heroOffscreen()) video.play().catch(() => {});

    // On cache l'élément et on libère la vidéo une fois la fermeture jouée
    lbHideTimer = setTimeout(() => {
      if (lbOpen) return;
      lightbox.hidden = true;
      lbVideo.removeAttribute('src');
      lbVideo.load();
    }, 350);

    if (lbInHistory && !fromHistory) history.back();
    lbInHistory = false;

    if (lbReturnFocus && lbReturnFocus.focus) lbReturnFocus.focus({ preventScroll: true });
    lbReturnFocus = null;
    document.dispatchEvent(new Event('cursor:refresh'));
  }

  // Délégation : marche aussi pour les cartes créées après le chargement (section 2d)
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('[data-film]');
    if (!trigger) return;
    // Showreel lié à un projet dont le lien n'est ni YouTube ni Vimeo : nouvel onglet, comme sa carte
    if (trigger.matches('[data-showreel]') && showreelWork && opensTab(showreelWork)) {
      window.open(showreelWork.externalUrl, '_blank', 'noopener');
      return;
    }
    openLightbox(trigger);
  });
  lbClose.addEventListener('click', () => closeLightbox());
  // Clic en dehors de la vidéo et du texte : fermeture. Le panneau laisse passer les clics
  // (voir styles.css), donc les espaces vides autour de la vidéo et de la légende comptent comme « dehors ».
  // Le clic doit aussi avoir commencé dehors : une sélection de texte ou un glissé sur la barre
  // de la vidéo relâché à côté ne ferme rien.
  let lbDownInside = false;
  lightbox.addEventListener('pointerdown', (e) => { lbDownInside = lbPanel.contains(e.target); });
  lightbox.addEventListener('click', (e) => {
    if (!lbPanel.contains(e.target) && !lbDownInside) closeLightbox();
    lbDownInside = false;
  });
  document.addEventListener('keydown', (e) => {
    if (!lbOpen) return;
    const typing = e.target.matches('input, textarea, [contenteditable]');
    if (e.key === 'Escape' || (e.key === 'Backspace' && !typing)) {
      e.preventDefault();
      closeLightbox();
    }
  });
  window.addEventListener('popstate', () => { if (lbOpen) closeLightbox(true); });

  /* 2c. WORKS : FILTRES ---------------------------------------------------------
     Chaque chip [data-filter] garde les projets de la catégorie (data-category, voir section 2d). */
  const filterBtns = document.querySelectorAll('[data-filter]');
  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.filter;
      filterBtns.forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      document.querySelectorAll('.work').forEach((w) => {
        const show = f === 'all' || w.dataset.category === f;
        if (show && w.hidden) {
          w.hidden = false;
          w.classList.add('is-in'); // déjà apparu : pas besoin d'attendre le scroll
          w.classList.remove('is-entering');
          void w.offsetWidth; // relance l'animation d'entrée
          w.classList.add('is-entering');
        } else if (!show) {
          w.hidden = true;
        }
      });
      rail.refresh(true); // la ligne a changé : carrousel ou non, retour au début
      document.dispatchEvent(new Event('cursor:refresh'));
    });
  });

  /* 2d. WORKS : PROJETS LUS DANS data/works.json ---------------------------------
     Format : { "version": 1, "works": [ ... ] }. L'ordre du tableau est l'ordre d'affichage ;
     le projet « featured » est affiché en grand, en premier. Un projet avec « externalUrl » :
       - lien YouTube ou Vimeo : la vidéo est lue dans la lightbox (lecteur intégré) ;
       - autre lien : il s'ouvre dans un nouvel onglet.
     Le champ vidéo (video.mp4) accepte aussi un lien YouTube ou Vimeo.
     Le fichier est modifié avec l'outil orikawa-works-editor (dossier voisin du site).
     Ouverture du site en double-cliquant sur index.html : le navigateur bloque la lecture
     du fichier, il faut passer par un serveur local (Live Server). */
  const WORKS_FILE = 'data/works.json';
  const worksList = document.querySelector('[data-works-list]');
  const worksFeatured = document.querySelector('[data-works-featured]') || worksList;
  const worksById = new Map();
  let showreelWork = null; // projet ouvert par « See showreel » (champ « showreel »), sinon les data-* du bouton

  /* Liens YouTube / Vimeo -> adresse du lecteur intégré (ou null si le lien n'en est pas un).
     YouTube : watch?v=, youtu.be/, shorts/ (vertical), embed/, live/ ; « t= » (début) est conservé.
     Lecteur YouTube sans cookies (youtube-nocookie.com), Vimeo sans suivi (dnt). Vimeo non répertorié :
     le code privé du lien (vimeo.com/123/abc… ou ?h=abc…) est conservé. */
  function embedFor(url) {
    if (!url || typeof url !== 'string') return null;
    let u;
    try { u = new URL(url.trim()); } catch (err) { return null; }
    if (!/^https?:$/.test(u.protocol)) return null;
    const host = u.hostname.replace(/^(www|m|music)\./, '');

    let id = null;
    let vertical = false;
    if (host === 'youtu.be') id = u.pathname.split('/')[1];
    else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') id = u.searchParams.get('v');
      else {
        const m = u.pathname.match(/^\/(embed|shorts|live|v)\/([^/]+)/);
        if (m) { id = m[2]; vertical = m[1] === 'shorts'; }
      }
    }
    if (id && /^[\w-]{6,20}$/.test(id)) {
      const p = new URLSearchParams({ autoplay: '1', rel: '0', playsinline: '1' });
      const start = toSeconds(u.searchParams.get('t') || u.searchParams.get('start'));
      if (start) p.set('start', String(start));
      return {
        provider: 'YouTube', vertical, src: 'https://www.youtube-nocookie.com/embed/' + id + '?' + p,
        // Dimensions réelles : seulement si on demande une taille maximale (sinon toujours 16:9)
        oembed: 'https://www.youtube.com/oembed?format=json&maxwidth=2000&maxheight=2000&url=' +
          encodeURIComponent('https://www.youtube.com/watch?v=' + id),
      };
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const m = u.pathname.match(/\/(\d{6,})(?:\/([0-9a-f]{6,}))?\/?$/);
      if (m) {
        const p = new URLSearchParams({ autoplay: '1', dnt: '1', title: '0', byline: '0', portrait: '0' });
        const hash = u.searchParams.get('h') || m[2];
        if (hash) p.set('h', hash);
        return {
          provider: 'Vimeo', vertical: false, src: 'https://player.vimeo.com/video/' + m[1] + '?' + p,
          oembed: 'https://vimeo.com/api/oembed.json?maxwidth=2000&maxheight=2000&url=' +
            encodeURIComponent('https://vimeo.com/' + m[1] + (hash ? '/' + hash : '')),
        };
      }
    }
    return null;
  }
  // « 90 », « 90s », « 1m30s », « 1h2m3s » -> secondes
  function toSeconds(t) {
    if (!t) return 0;
    if (/^\d+$/.test(t)) return Number(t);
    const m = String(t).match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    return m ? (Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0)) : 0;
  }
  // Lecteur intégré d'un projet : son lien externe s'il est YouTube / Vimeo, sinon son champ vidéo
  const workEmbed = (w) => embedFor(w.externalUrl) || embedFor(w.video && w.video.mp4);
  // Projet qui s'ouvre dans un nouvel onglet : lien externe qui n'est ni YouTube ni Vimeo
  const opensTab = (w) => !!w.externalUrl && !embedFor(w.externalUrl);
  const POSTER_ANGLES = [120, 160, 200, 75, 30, 250]; // dégradés d'attente, tant qu'il n'y a pas d'image

  // Ligne de type : « Vertical product video · Concept »
  const workMeta = (w) => [w.summary, w.isConcept ? 'Concept' : ''].filter(Boolean).join(' · ');
  // « hiddenSections » (optionnel) : sections masquées, ex. ["brief", "tools"]. Absent = tout est affiché.
  const isShown = (w, key) => !(Array.isArray(w.hiddenSections) && w.hiddenSections.includes(key));

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function renderWork(w, index) {
    const featured = !!w.featured;
    const external = opensTab(w);
    const li = el('li', 'work reveal' + (featured ? ' work--featured' : ''));
    li.dataset.id = w.id;
    li.dataset.category = w.category;
    if (!featured) li.style.setProperty('--i', String(Math.max(0, index - 1) % 4)); // décalage d'apparition

    // Vignette : ouvre la lightbox, ou le lien externe dans un nouvel onglet
    const media = el(external ? 'a' : 'button', 'work__media');
    if (external) {
      media.href = w.externalUrl;
      media.target = '_blank';
      media.rel = 'noopener';
    } else {
      media.type = 'button';
      media.dataset.cursor = 'play';
      media.dataset.film = '';
    }
    const poster = el('span', 'work__poster');
    poster.style.setProperty('--a', POSTER_ANGLES[index % POSTER_ANGLES.length] + 'deg');
    if (w.poster) poster.style.setProperty('--poster', 'url(' + JSON.stringify(w.poster) + ')');
    media.append(poster, el('span', 'sr-only', (external ? 'Open ' : 'Play ') + w.title + (external ? ' (new tab)' : '')));
    if (external) media.append(el('span', 'work__badge', '↗'));

    const info = el('div', 'work__info');
    if (featured) info.append(el('p', 'work__kicker', 'Featured film'));
    info.append(el('h3', 'work__name', w.title), el('p', 'work__meta', workMeta(w)));
    if (featured && w.description && isShown(w, 'description')) info.append(el('p', 'work__desc', w.description));
    if (featured) {
      const play = el(external ? 'a' : 'button', 'btn btn--ghost work__play', external ? 'Open the project' : 'Play the film');
      if (external) { play.href = w.externalUrl; play.target = '_blank'; play.rel = 'noopener'; }
      else { play.type = 'button'; play.dataset.film = ''; play.dataset.cursor = 'play'; }
      decorateWave(play);
      info.append(play);
    }
    li.append(media, info);
    return li;
  }

  async function loadWorks() {
    if (!worksList) return;
    let data;
    try {
      const res = await fetch(WORKS_FILE, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status + ' ' + res.statusText);
      data = await res.json();
    } catch (err) {
      console.warn('[works] Impossible de lire ' + WORKS_FILE + ' (ouvre le site avec un serveur local, par exemple Live Server).', err);
      worksList.append(el('li', 'works__empty', 'Projects could not be loaded.'));
      return;
    }
    // « draft: true » : projet en préparation dans l'éditeur, jamais affiché sur le site
    const all = (Array.isArray(data && data.works) ? data.works : []).filter((w) => w && !w.draft);
    all.forEach((w) => worksById.set(w.id, w));
    // « showreel: true » : ce projet est lu par le bouton « See showreel » du hero (le premier, s'il y en a plusieurs)
    showreelWork = all.find((w) => w.showreel) || null;
    // Le projet à la une d'abord, puis les autres dans l'ordre du fichier
    const featured = all.find((w) => w.featured);
    const ordered = featured ? [featured, ...all.filter((w) => w !== featured)] : all;
    ordered.forEach((w, i) => {
      const li = renderWork(w, i);
      (w === featured ? worksFeatured : worksList).append(li);
      observeReveal(li);
    });
    rail.refresh();
    document.dispatchEvent(new Event('cursor:refresh'));
  }
  loadWorks();

  /* 2e. WORKS : CARROUSEL ---------------------------------------------------------
     Les projets (hors projet à la une) sont sur une seule ligne. S'ils n'y tiennent pas tous
     (beaucoup de projets, ou écran étroit), la ligne devient un carrousel :
       - elle défile toute seule, lentement, en aller-retour (pause d'un instant à chaque bout) ;
       - le défilement s'arrête quand la souris est dessus, au toucher, au clavier, pendant un film,
         et reprend quelques secondes après ;
       - flèches (une page d'affiches à la fois, alignée sur une affiche) ;
       - glisser à la souris (avec un peu d'élan au lâcher) ; au doigt, le défilement natif ;
       - barre fine sous la ligne : elle suit le défilement, on peut la glisser ou cliquer dessus.
     Mouvement réduit : pas de défilement automatique, le reste fonctionne.
     Réglages : RAIL ci-dessous. */
  const RAIL = {
    speed: 26,          // défilement automatique (px par seconde)
    startDelay: 1500,   // attente avant le premier défilement (ms)
    endPause: 1800,     // pause à chaque bout de la ligne (ms)
    resumeAfter: 3000,  // reprise après une action du visiteur (ms)
    dragThreshold: 6,   // distance avant qu'un appui devienne un glissé (px)
  };
  const rail = initRail(document.querySelector('[data-works-rail]'));

  function initRail(root) {
    const noop = { refresh() {} };
    if (!root || !worksList) return noop;
    const track = worksList;
    const controls = root.querySelector('[data-rail-controls]');
    const bar = root.querySelector('[data-rail-bar]');
    const thumb = root.querySelector('[data-rail-thumb]');
    const prev = root.querySelector('[data-rail-prev]');
    const next = root.querySelector('[data-rail-next]');

    let active = false;       // la ligne déborde : mode carrousel
    let visible = false;      // la ligne est à l'écran
    let hovered = false, focused = false, dragging = false;
    let holdUntil = 0;        // pas de défilement automatique avant cet instant
    let dir = 1, pos = 0, last = 0, frame = 0, inertia = 0, uiFrame = 0;

    const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
    const hold = (ms) => { holdUntil = Math.max(holdUntil, performance.now() + ms); };

    // Largeur d'une affiche + écart, et nombre d'affiches entières visibles
    function metrics() {
      const card = track.querySelector('.work:not([hidden])');
      const cs = getComputedStyle(track);
      const gap = parseFloat(cs.columnGap) || 0;
      const inner = track.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const per = card ? card.getBoundingClientRect().width + gap : inner;
      return { per, perPage: Math.max(1, Math.floor((inner + gap) / per)) };
    }

    // Barre et flèches
    function paint() {
      uiFrame = 0;
      if (!active) return;
      const max = maxScroll();
      const x = Math.min(max, Math.max(0, track.scrollLeft));
      const barW = bar.clientWidth;
      const thumbW = Math.max(32, barW * (track.clientWidth / track.scrollWidth));
      thumb.style.width = thumbW + 'px';
      thumb.style.transform = `translateX(${max ? (x / max) * (barW - thumbW) : 0}px)`;
      prev.setAttribute('aria-disabled', String(x <= 1));
      next.setAttribute('aria-disabled', String(x >= max - 1));
    }
    const schedulePaint = () => { if (!uiFrame) uiFrame = requestAnimationFrame(paint); };

    // Mode carrousel ou non (au chargement, au redimensionnement, après un filtre)
    function refresh(resetScroll) {
      if (resetScroll) { stopInertia(); track.scrollLeft = 0; pos = 0; dir = 1; hold(RAIL.startDelay); }
      active = maxScroll() > 2;
      root.classList.toggle('is-carousel', active);
      controls.hidden = !active;
      if (active) paint();
      start();
    }

    // --- Défilement automatique ---------------------------------------------
    const canRun = () => active && visible && !reduceMotion.matches;
    const paused = () => hovered || focused || dragging || inertia || lbOpen || document.hidden;

    function tick(now) {
      frame = 0;
      if (!canRun()) return;
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (paused()) hold(RAIL.resumeAfter / 2);
      else if (now >= holdUntil) {
        const max = maxScroll();
        if (Math.abs(track.scrollLeft - pos) > 2) pos = track.scrollLeft; // le visiteur a fait défiler
        pos += dir * RAIL.speed * dt;
        if (pos >= max) { pos = max; dir = -1; hold(RAIL.endPause); }
        else if (pos <= 0) { pos = 0; dir = 1; hold(RAIL.endPause); }
        track.scrollLeft = pos;
      }
      frame = requestAnimationFrame(tick);
    }
    function start() {
      if (frame || !canRun()) return;
      last = 0;
      pos = track.scrollLeft;
      frame = requestAnimationFrame(tick);
    }

    // --- Flèches -----------------------------------------------------------------
    function go(step) {
      stopInertia();
      hold(RAIL.resumeAfter);
      const { per, perPage } = metrics();
      const index = Math.round(track.scrollLeft / per) + step * perPage;
      const left = Math.min(maxScroll(), Math.max(0, index * per));
      track.scrollTo({ left, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      pos = left;
      dir = step > 0 ? 1 : -1;
    }
    prev.addEventListener('click', () => { if (prev.getAttribute('aria-disabled') !== 'true') go(-1); });
    next.addEventListener('click', () => { if (next.getAttribute('aria-disabled') !== 'true') go(1); });

    // --- Glisser à la souris (le doigt utilise le défilement natif) -------------
    let drag = null;
    let suppressClick = false;
    function stopInertia() { cancelAnimationFrame(inertia); inertia = 0; }
    function glide(v) { // v : pixels par image, freinée peu à peu
      stopInertia();
      if (reduceMotion.matches || Math.abs(v) < 0.5) return;
      const step = () => {
        track.scrollLeft += v;
        v *= 0.92;
        inertia = Math.abs(v) > 0.5 ? requestAnimationFrame(step) : 0;
        if (!inertia) hold(RAIL.resumeAfter);
      };
      inertia = requestAnimationFrame(step);
    }
    track.addEventListener('pointerdown', (e) => {
      if (!active || e.pointerType !== 'mouse' || e.button !== 0) return;
      stopInertia();
      drag = { id: e.pointerId, x: e.clientX, left: track.scrollLeft, moved: false, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
    });
    track.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved) {
        if (Math.abs(dx) < RAIL.dragThreshold) return;
        drag.moved = true;
        dragging = true;
        track.setPointerCapture(e.pointerId);
        track.classList.add('is-dragging');
      }
      track.scrollLeft = drag.left - dx;
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.v = (e.clientX - drag.lastX) / dt; // px par ms
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
    });
    function endDrag(e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      if (drag.moved) {
        // Le clic qui suit un glissé n'ouvre pas le projet
        suppressClick = true;
        setTimeout(() => { suppressClick = false; }, 0);
        track.classList.remove('is-dragging');
        const recent = e && e.timeStamp - drag.lastT < 80; // la souris bougeait encore au lâcher
        glide(recent ? -drag.v * 16 : 0);
      }
      dragging = false;
      drag = null;
      hold(RAIL.resumeAfter);
    }
    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('lostpointercapture', endDrag);
    track.addEventListener('click', (e) => {
      if (!suppressClick) return;
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
    }, true);
    track.addEventListener('dragstart', (e) => e.preventDefault()); // pas de glisser-déposer des liens / images

    // Doigt, molette, pavé tactile : le visiteur fait défiler lui-même
    ['touchstart', 'wheel'].forEach((type) => track.addEventListener(type, () => { stopInertia(); hold(RAIL.resumeAfter); }, { passive: true }));

    // --- Barre de défilement --------------------------------------------------
    let barDrag = null;
    bar.addEventListener('pointerdown', (e) => {
      if (!active || e.button !== 0) return;
      e.preventDefault();
      stopInertia();
      hold(RAIL.resumeAfter);
      const r = bar.getBoundingClientRect();
      const t = thumb.getBoundingClientRect();
      const thumbW = t.width;
      // Appui hors du curseur : il saute sous la souris, puis suit le glissé
      const grab = e.clientX >= t.left && e.clientX <= t.right ? e.clientX - t.left : thumbW / 2;
      barDrag = { id: e.pointerId, r, thumbW, grab };
      bar.setPointerCapture(e.pointerId);
      bar.classList.add('is-dragging');
      moveBar(e);
    });
    function moveBar(e) {
      if (!barDrag || e.pointerId !== barDrag.id) return;
      const range = barDrag.r.width - barDrag.thumbW;
      const ratio = range > 0 ? (e.clientX - barDrag.r.left - barDrag.grab) / range : 0;
      track.scrollLeft = Math.min(1, Math.max(0, ratio)) * maxScroll();
      hold(RAIL.resumeAfter);
    }
    bar.addEventListener('pointermove', moveBar);
    const endBar = () => { barDrag = null; bar.classList.remove('is-dragging'); hold(RAIL.resumeAfter); };
    bar.addEventListener('pointerup', endBar);
    bar.addEventListener('pointercancel', endBar);

    // --- Pauses : souris dessus, focus clavier dedans --------------------------
    root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') hovered = true; });
    root.addEventListener('pointerleave', () => { hovered = false; });
    root.addEventListener('focusin', () => { focused = true; });
    root.addEventListener('focusout', (e) => { if (!root.contains(e.relatedTarget)) focused = false; });

    track.addEventListener('scroll', schedulePaint, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(() => refresh()).observe(track);
    else window.addEventListener('resize', () => refresh());
    // L'attente avant le premier défilement part de la première apparition de la ligne à l'écran
    let seen = false;
    const onShow = () => { if (!seen) { seen = true; hold(RAIL.startDelay); } start(); };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) onShow();
      }).observe(root);
    } else { visible = true; onShow(); }
    reduceMotion.addEventListener('change', () => start());
    document.addEventListener('visibilitychange', () => start());

    return { refresh };
  }

  /* 3. HEADER ----------------------------------------------------------------
     - fond dès le début du défilement, filet une fois le hero passé ;
     - le lien de la section en cours garde un soulignement discret ;
     - sur une section foncée (data-theme="dark" : Contact, footer), le header passe en nuit. */
  const navLinks = Array.from(document.querySelectorAll('.nav a:not(.btn)'));
  const tracked = [hero, ...document.querySelectorAll('main > section:not(.hero)'), document.querySelector('.site-footer')].filter(Boolean);
  function syncHeader() {
    const y = window.scrollY;
    const line = header.offsetHeight; // la ligne juste sous le header
    const past = y > hero.offsetHeight - line;
    const current = tracked.find((s) => { const r = s.getBoundingClientRect(); return r.top <= line && r.bottom > line; });
    const dark = !!current && current.dataset.theme === 'dark';

    header.classList.toggle('is-scrolled', y > 4);
    header.classList.toggle('is-solid', past && !dark);
    header.classList.toggle('is-dark-section', dark);
    header.classList.toggle('is-on-dark', revealed && !past);

    navLinks.forEach((a) => {
      const on = !!current && !!current.id && a.getAttribute('href') === '#' + current.id;
      a.classList.toggle('is-current', on);
      // Seulement quand ça change : appelé à chaque image du défilement
      if (on !== a.hasAttribute('aria-current')) {
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      }
    });
  }
  let scrollFrame = 0;
  window.addEventListener('scroll', () => {
    cancelAnimationFrame(scrollFrame);
    scrollFrame = requestAnimationFrame(syncHeader);
  }, { passive: true });
  window.addEventListener('resize', syncHeader);
  syncHeader();

  /* 3b. MENU (TABLETTE ET TÉLÉPHONE) -------------------------------------------
     Sous 900 px (MENU_QUERY, même valeur que dans styles.css section 3b), la navigation devient
     un panneau plein écran, ouvert par le bouton « Menu ». Pendant qu'il est ouvert : la page ne
     défile plus et n'est plus atteignable au clavier (inert). Il se ferme avec le bouton (« Close »),
     Échap, en choisissant un lien, ou si la fenêtre redevient assez large. */
  const MENU_QUERY = window.matchMedia('(max-width: 900px)');
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const menuLabel = menuToggle && menuToggle.querySelector('[data-menu-label]');
  const menu = document.getElementById('site-menu');
  const menuOutside = [document.getElementById('main'), document.querySelector('.site-footer')];
  let menuOpen = false;

  function setMenu(open, restoreFocus) {
    if (!menuToggle || open === menuOpen) return;
    menuOpen = open;
    header.classList.toggle('is-menu-open', open);
    document.documentElement.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
    menuLabel.textContent = open ? 'Close' : 'Menu';
    menuOutside.forEach((el) => { if (el) el.inert = open; });
    if (open) {
      const first = menu.querySelector('a, button');
      if (first) first.focus({ preventScroll: true });
    } else if (restoreFocus) {
      menuToggle.focus({ preventScroll: true });
    }
    document.dispatchEvent(new Event('cursor:refresh'));
  }

  if (menuToggle && menu) {
    menuToggle.addEventListener('click', () => setMenu(!menuOpen, true));
    // Un lien choisi (dans le menu, ou le logo) : le menu se ferme, puis la page défile jusqu'à la section
    header.addEventListener('click', (e) => { if (menuOpen && e.target.closest('a[href]')) setMenu(false, false); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && menuOpen) { e.preventDefault(); setMenu(false, true); }
    });
    MENU_QUERY.addEventListener('change', () => { if (!MENU_QUERY.matches) setMenu(false, false); });
  }

  /* 4. APPARITION AU SCROLL ------------------------------------------------ */
  const revealIO = 'IntersectionObserver' in window
    ? new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          revealIO.unobserve(entry.target);
        });
      }, { threshold: 0.2 })
    : null;
  // Aussi appelée pour les cartes de Works, créées après le chargement (section 2d)
  function observeReveal(item) {
    if (revealIO) revealIO.observe(item); else item.classList.add('is-in');
  }
  document.querySelectorAll('.reveal').forEach(observeReveal);

  /* 4b. ABOUT : GIF DES BULLES ------------------------------------------------
     Le GIF est centré au-dessus de sa bulle ; près d'un bord de l'écran (téléphone), on le décale
     juste assez pour qu'il reste entièrement visible (--shift, lu par styles.css). */
  const GIF_EDGE = 12; // marge minimale entre le GIF et le bord de l'écran (px)
  function placeGif(bubble) {
    const gif = bubble.querySelector('.bubble__gif');
    if (!gif) return;
    const r = bubble.getBoundingClientRect();
    const w = gif.offsetWidth;
    const vw = document.documentElement.clientWidth;
    const left = r.left + r.width / 2 - w / 2;
    const fitted = Math.min(Math.max(left, GIF_EDGE), vw - GIF_EDGE - w);
    gif.style.setProperty('--shift', Math.round(fitted - left) + 'px');
  }
  // Calculé dès le chargement et à chaque redimensionnement : même invisible, un GIF qui dépasse
  // de l'écran élargirait la page sur téléphone. Recalculé au survol / au toucher (la bulle a pu bouger).
  const bubbles = Array.from(document.querySelectorAll('.bubble'));
  const placeAllGifs = () => bubbles.forEach(placeGif);

  // Chargement différé : les GIF (data-gif) ne sont téléchargés qu'à l'approche de la section About,
  // au lieu d'alourdir le chargement de la page. Fichier absent : le dégradé reste affiché.
  const gifs = Array.from(document.querySelectorAll('.bubble__gif[data-gif]'));
  const loadGifs = () => gifs.forEach((g) => g.style.setProperty('--gif', 'url(' + JSON.stringify(g.dataset.gif) + ')'));
  const skills = document.querySelector('.about__skills');
  if (skills && 'IntersectionObserver' in window) {
    const gifIO = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      gifIO.disconnect();
      loadGifs();
    }, { rootMargin: '600px 0px' });
    gifIO.observe(skills);
  } else loadGifs();
  bubbles.forEach((b) => {
    b.addEventListener('pointerenter', () => placeGif(b));
    b.addEventListener('focus', () => placeGif(b));
  });
  placeAllGifs();
  let gifFrame = 0;
  window.addEventListener('resize', () => { cancelAnimationFrame(gifFrame); gifFrame = requestAnimationFrame(placeAllGifs); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeAllGifs);

  /* 6. CURSEUR ----------------------------------------------------------------
     Construit sur assets/cursor.svg : un pic de la vague du logo (Λ). La pointe est le point cliqué.
     Couleurs : un trait principal (bleu ; crème seulement sur fond foncé, pour rester visible)
     et deux échos toujours menthe, l'un à 80 %, l'autre à 40 % (ECHO). En mouvement,
     les échos traînent derrière, puis se replient dessous à l'arrêt.
     Le pic se transforme selon ce qui est survolé :
       default  : le pic, incliné comme une flèche de souris classique
       button   : tous les liens et boutons : le pic droit avec ses trois traits, comme dans le logo
       play     : « See showreel » et les vignettes de Works : le pic couché devient ▷, suivi de ses échos
       close    : un pic et son reflet forment une croix
       text     : un pic très étroit, comme un curseur de texte
       disabled : la vague à plat (pas de signal)
       clic     : le pic s'écrase légèrement
     Couleurs claires sur la vidéo, dans la lightbox et sur les sections data-theme="dark".
     Sur un élément : data-cursor="button|play|close|default" force l'état.
     Uniquement avec une souris : le tactile garde son comportement normal. */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  if (finePointer.matches) initCursor();

  function initCursor() {
    const TRAIL = [0.3, 0.17];  // retard des deux échos (1 = aucun retard)
    const MORPH = 0.24;         // vitesse de transformation entre deux formes
    const GAP = 3.6;            // écart entre les trois traits (comme le logo)
    const ECHO = [0.8, 0.4];    // opacité des deux échos menthe (couleur fixe, seule l'opacité varie)
    const TILT = -19;           // inclinaison du pic au repos, en degrés (le bord gauche devient vertical)

    // Le pic de assets/cursor.svg (84 × 90), ramené à ~20 px de haut, pointe en (0,0)
    const S = 0.247;
    const tip = [30.3342, 5.79028];
    const P = [[2.50073, 86.8088], tip, [80.6675, 86.8088]].map(([x, y]) => [(x - tip[0]) * S, (y - tip[1]) * S]);

    // Toutes les formes ont 5 points, pour pouvoir passer de l'une à l'autre en douceur
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const five = (a, b, c) => [a, mid(a, b), b, mid(b, c), c];
    const PEAK = five(P[0], P[1], P[2]);
    const rad = TILT * Math.PI / 180;
    const rotate = (pts) => pts.map(([px, py]) => [px * Math.cos(rad) - py * Math.sin(rad), px * Math.sin(rad) + py * Math.cos(rad)]);
    const SHAPES = {
      pointer: rotate(PEAK),                                                  // le pic incliné (repos)
      peak: PEAK,
      play: PEAK.map(([x, y]) => [-y * 0.75 + 4, x * 0.75]),                // le pic couché : ▷
      caret: [[-1.6, 10], [-0.8, 0], [0, -10], [0.8, 0], [1.6, 10]],
      flat: [[-10, 0], [-5, 0], [0, 0], [5, 0], [10, 0]],
      crossA: five([-6, 6], [0, 0], [6, 6]),                                 // Λ
      crossV: five([-6, -6], [0, 0], [6, -6]),                               // V : avec Λ, une croix
    };

    // Pour chaque état : forme, décalage et comportement de chaque trait.
    //   'trail' = traîne derrière, visible seulement en mouvement
    //   'fixed' = collé au pointeur, à son opacité ECHO
    //   'off'   = masqué
    const STATES = {
      default:  { main: 'pointer', e1: ['pointer', 0, -GAP, 'trail'], e2: ['pointer', 0, GAP, 'trail'] },
      button:   { main: 'peak', e1: ['peak', 0, -GAP, 'fixed'], e2: ['peak', 0, GAP, 'fixed'] },
      play:     { main: 'play', e1: ['play', -6, 0, 'fixed'], e2: ['play', -12, 0, 'fixed'] },
      close:    { main: 'crossA', e1: ['crossV', 0, 0, 'fixed'], e2: ['crossV', 0, 0, 'off'] },
      text:     { main: 'caret', e1: ['caret', 0, 0, 'off'], e2: ['caret', 0, 0, 'off'] },
      disabled: { main: 'flat', mainOpacity: 0.35, e1: ['flat', 0, 0, 'off'], e2: ['flat', 0, 0, 'off'] },
    };

    // --- Éléments -----------------------------------------------------------
    const NS = 'http://www.w3.org/2000/svg';
    const cursor = document.createElement('div');
    cursor.className = 'cursor is-hidden';
    cursor.setAttribute('aria-hidden', 'true');
    const svg = document.createElementNS(NS, 'svg');
    const mkPath = (cls) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', cls); svg.appendChild(p); return p; };
    // Ordre de dessin : échos dessous, puis le liseré de contraste, puis le trait principal.
    // Le liseré (plus épais, couleur opposée) garde le trait lisible sur n'importe quel fond,
    // par exemple sur le bouton crème « See showreel » quand la vidéo est en plein fond.
    const halo = { el: null };
    const layers = {
      e2: { el: mkPath('cursor__echo'), lag: TRAIL[1], echo: ECHO[1] },
      e1: { el: mkPath('cursor__echo'), lag: TRAIL[0], echo: ECHO[0] },
      main: { el: null, lag: 1 },
    };
    halo.el = mkPath('cursor__halo');
    layers.main.el = mkPath('cursor__main');
    cursor.append(svg);
    document.body.appendChild(cursor);

    // État courant de chaque trait (position, décalage, points, opacité), animé vers sa cible
    Object.values(layers).forEach((l) => {
      l.x = -100; l.y = -100; l.dx = 0; l.dy = 0; l.op = 0;
      l.pts = SHAPES.pointer.map((p) => p.slice());
    });

    let x = -100, y = -100;   // position de la souris
    let state = 'default';
    let down = false;
    let frame = 0;

    const INTERACTIVE = 'a[href], button, [role="button"], label[for], select, summary';
    const TEXT_FIELD = 'input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea, [contenteditable="true"]';

    function stateFor(el) {
      if (!el || !el.closest) return { state: 'default' };
      if (el.closest('[disabled], [aria-disabled="true"]')) return { state: 'disabled' };
      if (el.closest(TEXT_FIELD)) return { state: 'text' };
      const explicit = el.closest('[data-cursor]');
      const interactive = el.closest(INTERACTIVE);
      // data-cursor l'emporte s'il est posé sur l'élément interactif lui-même (ou à l'intérieur)
      if (explicit && (!interactive || interactive.contains(explicit))) {
        return { state: explicit.dataset.cursor };
      }
      if (interactive) return { state: 'button' };
      return { state: 'default' };
    }

    // Mesures mises en cache (relues au défilement, au redimensionnement et quand la page change),
    // pour ne jamais forcer le navigateur à recalculer la mise en page pendant que la souris bouge.
    let heroBottom = 0;
    let disabledRects = [];
    function measure() {
      heroBottom = hero.getBoundingClientRect().bottom;
      disabledRects = Array.from(document.querySelectorAll(':disabled'), (el) => el.getBoundingClientRect());
    }

    const DARK_ZONE = '[data-theme="dark"], .site-header.is-dark-section, .site-header.is-menu-open';
    const isDark = (target) => lbOpen || (revealed && y < heroBottom) ||
      !!(target && target.closest && target.closest(DARK_ZONE));

    // Les contrôles désactivés laissent passer la souris (voir styles.css) : on les repère par leur position
    const overDisabled = () => disabledRects.some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom);

    function update(target) {
      const found = overDisabled() ? { state: 'disabled' } : stateFor(target);
      const next = STATES[found.state] ? found.state : 'default';
      const dark = isDark(target);
      if (next === state && dark === cursor.classList.contains('is-dark')) return;
      state = next;
      cursor.dataset.state = state;
      cursor.classList.toggle('is-dark', dark);
      kick();
    }

    // La page change sous une souris immobile (lightbox, bascule du hero, défilement)
    function refresh() {
      measure();
      if (x < 0) return;
      update(document.elementFromPoint(x, y));
    }

    // --- Animation ------------------------------------------------------------
    const approach = (a, b, k) => a + (b - a) * k;
    // Tracé d'un trait, relatif à la souris (le conteneur, lui, est placé sur la souris)
    const pathOf = (l) => l.pts.map(([px, py], i) => (i ? 'L' : 'M') + (l.x - x + l.dx + px).toFixed(1) + ' ' + (l.y - y + l.dy + py).toFixed(1)).join('');
    const setPath = (el, d, cacheOwner) => { if (cacheOwner.d !== d) { cacheOwner.d = d; el.setAttribute('d', d); } };
    const setOpacity = (el, op, cacheOwner) => { const v = op.toFixed(2); if (cacheOwner.o !== v) { cacheOwner.o = v; el.style.opacity = v; } };

    function render() {
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      const still = reduceMotion.matches;
      const s = STATES[state];
      const squash = down ? 0.72 : 1;
      let moving = false;

      Object.entries(layers).forEach(([name, l]) => {
        const spec = name === 'main' ? [s.main, 0, 0, 'fixed'] : s[name];
        const [shape, tdx, tdy, follow] = spec;
        const fullOp = name === 'main' ? (s.mainOpacity ?? 1) : l.echo;
        const target = SHAPES[shape];
        const lag = still ? 1 : (follow === 'trail' ? l.lag : (name === 'main' ? 1 : 0.45));
        const morph = still ? 1 : MORPH;

        l.x = approach(l.x, x, lag);
        l.y = approach(l.y, y, lag);
        l.dx = approach(l.dx, tdx, morph);
        l.dy = approach(l.dy, tdy, morph);
        l.pts.forEach((p, i) => {
          p[0] = approach(p[0], target[i][0], morph);
          p[1] = approach(p[1], target[i][1] * squash, morph);
        });

        // Opacité : les échos « trail » n'apparaissent qu'en mouvement, selon la distance parcourue
        let op;
        if (follow === 'trail') op = still ? 0 : Math.min(1, Math.hypot(x - l.x, y - l.y) / 10) * fullOp;
        else op = follow === 'off' ? 0 : fullOp;
        l.op = approach(l.op, op, still ? 1 : 0.25);

        const d = pathOf(l);
        setPath(l.el, d, l);
        setOpacity(l.el, l.op, l);
        if (name === 'main') {
          setPath(halo.el, d, halo);
          setOpacity(halo.el, l.op, halo);
        }

        if (Math.abs(x - l.x) > 0.05 || Math.abs(y - l.y) > 0.05 || Math.abs(l.op - op) > 0.005 ||
            Math.abs(l.dx - tdx) > 0.05 || Math.abs(l.dy - tdy) > 0.05 ||
            l.pts.some((p, i) => Math.abs(p[0] - target[i][0]) > 0.05 || Math.abs(p[1] - target[i][1] * squash) > 0.05)) {
          moving = true;
        }
      });

      frame = moving ? requestAnimationFrame(render) : 0;
    }
    const kick = () => { if (!frame) frame = requestAnimationFrame(render); };

    // --- Événements -----------------------------------------------------------
    let hidden = true;
    function hide() {
      if (hidden) return;
      hidden = true;
      cursor.classList.add('is-hidden');
    }

    document.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      // Bord d'un lecteur YouTube / Vimeo : la souris passe dans l'iframe, le nôtre s'efface
      if (e.target.tagName === 'IFRAME') { hide(); return; }
      if (x < 0) document.documentElement.classList.add('has-cursor'); // le curseur du système s'efface
      if (hidden) {
        // Retour sur la page (premier mouvement, sortie d'un lecteur ou de la fenêtre) : les traits
        // repartent de la souris, au lieu de traverser l'écran depuis l'endroit où ils avaient disparu
        Object.values(layers).forEach((l) => { l.x = e.clientX; l.y = e.clientY; });
        hidden = false;
        cursor.classList.remove('is-hidden');
      }
      x = e.clientX;
      y = e.clientY;
      update(e.target);
      kick();
    }, { passive: true });

    document.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') { hide(); return; }
      down = true;
      kick();
    });
    document.addEventListener('pointerup', () => { down = false; kick(); });
    // Lecteur YouTube / Vimeo (iframe), ou sortie de la fenêtre : la page ne reçoit plus la souris
    // (le lecteur montre son propre curseur). Le nôtre s'efface, et revient au prochain mouvement sur la page.
    // Avec une souris rapide, l'entrée dans l'iframe ne se voit parfois qu'à la sortie de l'élément
    // précédent (pointerout vers l'iframe, ou vers « rien ») : on écoute les deux.
    document.addEventListener('pointerover', (e) => { if (e.target.tagName === 'IFRAME') hide(); });
    document.addEventListener('pointerout', (e) => {
      const to = e.relatedTarget;
      if (!to || to.tagName === 'IFRAME') hide();
    });
    window.addEventListener('blur', hide);

    document.addEventListener('cursor:refresh', () => requestAnimationFrame(refresh));
    let scrollTick = 0;
    const scheduleRefresh = () => {
      cancelAnimationFrame(scrollTick);
      scrollTick = requestAnimationFrame(refresh);
    };
    window.addEventListener('scroll', scheduleRefresh, { passive: true });
    window.addEventListener('resize', scheduleRefresh);
    measure();

    // Souris débranchée / passage en tactile : on rend le curseur du système
    finePointer.addEventListener('change', () => {
      if (!finePointer.matches) {
        cursor.remove();
        document.documentElement.classList.remove('has-cursor');
      }
    });
  }

  /* 6b. IMAGES ET VIDÉOS PROTÉGÉES ---------------------------------------------
     Pas de menu du clic droit (« Enregistrer l'image sous… », « Ouvrir l'image… ») ni de glisser-déposer
     sur les visuels : photo, affiches, GIF des bulles, vidéos. Les liens gardent leur menu normal
     ailleurs sur la page. Voir aussi styles.css (pas de sélection, pas d'appui long sur iPhone).
     Limite : cela décourage la copie, sans l'empêcher (outils du navigateur, capture d'écran). */
  const PROTECTED = 'img, video, svg image, .work__media, .work__poster, .about__frame, .bubble__gif, .hero__media, .lightbox__frame';
  const isProtected = (t) => !!(t && t.closest && t.closest(PROTECTED));
  document.addEventListener('contextmenu', (e) => { if (isProtected(e.target)) e.preventDefault(); });
  document.addEventListener('dragstart', (e) => { if (isProtected(e.target)) e.preventDefault(); });

  /* 7. CONTACT : E-MAIL ET GRANDE VAGUE ---------------------------------------- */
  // L'adresse e-mail se copie au clic (« copy » devient « copied »).
  // Si la copie est impossible, on ouvre le logiciel de messagerie à la place.
  document.querySelectorAll('[data-copy]').forEach((btn) => {
    const label = btn.querySelector('.contact__copy');
    let timer = 0;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        label.textContent = 'copied';
        playSound('copy');
        clearTimeout(timer);
        timer = setTimeout(() => { label.textContent = 'copy'; }, 1800);
      } catch (err) {
        window.location.href = 'mailto:' + btn.dataset.copy;
      }
    });
  });

  /* La vague du logo, en grand, en bas de la section Contact (canvas).
     - à l'arrivée sur la section, elle se déplie depuis une ligne plate ;
     - elle ondule doucement en permanence, et s'amplifie sous la souris ;
     - seule la vague elle-même est cliquable (le curseur passe en mode bouton dessus) ;
     - un clic la pince comme une corde : elle vibre, ses trois traits s'écartent puis se rejoignent,
       un halo menthe s'ouvre au point touché et deux ondes partent vers les côtés ;
     - tant que le son wave-pluck joue (durée lue dans le fichier), on ne peut pas la pincer à nouveau.
     Elle ne tourne que lorsque la section est visible. Mouvement réduit : dessin fixe, son seul.
     Réglages : WAVE ci-dessous. */
  const WAVE = {
    period: 112,     // largeur d'un aller-retour du zigzag (px)
    gap: 12,         // écart entre les trois traits
    bottom: 120,     // distance entre la vague et le bas de la section
    base: 12,        // amplitude au repos
    hover: 54,       // amplitude ajoutée sous la souris
    radius: 240,     // largeur de la zone amplifiée sous la souris
    hit: 44,         // zone cliquable : distance maximale à la vague (px, au-dessus et au-dessous)
    pluck: 62,       // amplitude de la vibration au point pincé
    freq: 3.2,       // vitesse de vibration (allers-retours par seconde)
    ring: 42,        // amplitude des ondes qui partent vers les côtés
    fallback: 2.2,   // durée de l'animation si le son est coupé ou absent (s)
    speed: 0.32,     // vitesse de défilement
    lines: [         // du haut vers le bas, comme le logo : menthe, puis crème
      'rgba(41,227,190,.9)',
      'rgba(255,247,221,.4)',
      'rgba(255,247,221,.85)',
    ],
  };
  const contact = document.querySelector('.contact');
  if (contact) initWaves(contact);

  function initWaves(section) {
    const canvas = section.querySelector('.contact__waves');
    const ctx = canvas.getContext('2d');
    const still = () => reduceMotion.matches;
    let W = 0, H = 0;
    let visible = false, frame = 0, last = 0;
    let phase = 0, intro = 0, hover = 0, px = 0, targetX = 0, inside = false;
    let pointer = null;   // dernière position de la souris (écran), convertie au prochain dessin
    let localY = -1e4;    // hauteur de la souris dans la section
    let pluck = null;     // pincement en cours : { x, t, dur }
    let armed = false;    // la souris est sur la vague et un pincement est possible

    // Zigzag de -1 à 1 (même forme que la vague du logo)
    const tri = (u) => 1 - 4 * Math.abs(Math.round(u) - u);
    const baseY = () => H - WAVE.bottom;
    const nearWave = (y) => Math.abs(y - baseY()) < WAVE.hit;
    const locked = (now) => !!pluck && now < pluck.t + pluck.dur * 1000;

    // Sur la vague (et pincement possible) : le curseur passe en mode bouton
    function setArmed(on) {
      if (on === armed) return;
      armed = on;
      if (on) section.dataset.cursor = 'button';
      else delete section.dataset.cursor;
      document.dispatchEvent(new Event('cursor:refresh'));
    }

    function readPointer() {
      if (!pointer) return;
      const r = section.getBoundingClientRect();
      targetX = pointer.x - r.left;
      localY = pointer.y - r.top;
      pointer = null;
    }

    // Le canvas ne couvre que la bande du bas où la vague (et son halo) se dessine, pas toute la section :
    // bien moins de pixels à effacer et à envoyer à l'écran à chaque image.
    // Les calculs restent en coordonnées de la section (la bande est décalée par setTransform).
    const BAND_ABOVE = 380; // hauteur réservée au-dessus de la vague (amplitude, vibration, halo)
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = section.clientWidth;
      H = section.clientHeight;
      const band = Math.min(H, WAVE.bottom + BAND_ABOVE);
      canvas.style.height = band + 'px';
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(band * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, (band - H) * dpr);
      if (!px) px = targetX = W * 0.5; // bosse de repos au centre, sous le texte centré
      if (still() || !frame) draw(performance.now());
    }

    function draw(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const t = now / 1000;
      const calm = still();
      readPointer();
      setArmed(inside && nearWave(localY) && !locked(now));
      if (pluck && !locked(now)) pluck = null;

      if (calm) { intro = 1; hover = 0; }
      else {
        phase += dt * WAVE.speed;
        intro = Math.min(1, intro + dt / 1.8);
        hover += ((inside ? (armed ? 1 : 0.45) : 0) - hover) * 0.08;
        px += (targetX - px) * 0.12;
      }
      const unfold = 1 - Math.pow(1 - intro, 3);
      const by = baseY();

      // Pincement : âge, avancement (0 → 1) et énergie restante
      let age = 0, life = 1, energy = 0;
      if (pluck && !calm) {
        age = (now - pluck.t) / 1000;
        life = Math.min(1, age / pluck.dur);
        energy = Math.exp(-3 * life) * (1 - life);
      }

      ctx.clearRect(0, 0, W, H);

      // Halo menthe qui s'ouvre au point pincé
      if (energy > 0.002) {
        const rad = 40 + 300 * Math.sqrt(life);
        const g = ctx.createRadialGradient(pluck.x, by, 0, pluck.x, by, rad);
        g.addColorStop(0, `rgba(41,227,190,${0.3 * energy})`);
        g.addColorStop(1, 'rgba(41,227,190,0)');
        ctx.fillStyle = g;
        ctx.fillRect(pluck.x - rad, by - rad, rad * 2, rad * 2);
      }

      // Points de chaque trait : les sommets du zigzag, plus 3 points entre deux sommets
      // (pour que la vibration se courbe en douceur), décalés par le défilement
      const half = WAVE.period / 2;
      const step = half / 4;
      const offset = ((phase * WAVE.period) % half + half) % half;
      const xs = [];
      for (let x = -half + offset; x <= W + half; x += step) xs.push(x);

      const amps = [], envs = [];
      xs.forEach((x) => {
        let a = WAVE.base * (1 + 0.3 * Math.sin(t * 0.9 + x / 380));
        a += WAVE.hover * hover * Math.exp(-(((x - px) / WAVE.radius) ** 2));
        let env = 0;
        if (energy > 0.002) {
          // deux ondes qui partent vers les côtés
          const ring = Math.abs(x - pluck.x) - age * 620;
          a += WAVE.ring * Math.exp(-((ring / 110) ** 2)) * (1 - life);
          // la zone qui vibre s'élargit avec le temps
          env = Math.exp(-(((x - pluck.x) / (120 + 700 * life)) ** 2));
        }
        amps.push(a * unfold);
        envs.push(env);
      });

      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      WAVE.lines.forEach((color, i) => {
        // chaque trait vibre avec un léger décalage : les trois traits s'écartent puis se rejoignent
        const swing = energy > 0.002 ? Math.sin(2 * Math.PI * WAVE.freq * age - i * 0.75) : 0;
        ctx.strokeStyle = color;
        ctx.shadowColor = 'rgba(41,227,190,.8)';
        ctx.shadowBlur = i === 0 ? 18 * energy : 0; // lueur sur le trait menthe pendant la vibration
        ctx.beginPath();
        xs.forEach((x, k) => {
          const spread = (i - 1) * WAVE.gap * (1 + 1.6 * energy * envs[k]);
          const y = by + spread + amps[k] * tri(x / WAVE.period - phase) + WAVE.pluck * energy * envs[k] * swing;
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        });
        ctx.stroke();
      });
      ctx.shadowBlur = 0;
    }

    function loop(now) {
      draw(now);
      frame = visible && !still() ? requestAnimationFrame(loop) : 0;
    }
    const start = () => { if (!frame && visible && !still()) { last = 0; frame = requestAnimationFrame(loop); } };

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      section.classList.toggle('is-offscreen', !visible); // pause du dégradé du titre (styles.css)
      if (visible) start();
      else { inside = false; setArmed(false); }
    }, { threshold: 0 }).observe(section);

    if ('ResizeObserver' in window) new ResizeObserver(resize).observe(section);
    else window.addEventListener('resize', resize);
    resize();

    section.addEventListener('pointermove', (e) => {
      pointer = { x: e.clientX, y: e.clientY }; // lu au prochain dessin
      inside = true;
      if (still()) draw(performance.now()); // pas de boucle en mouvement réduit
    }, { passive: true });
    section.addEventListener('pointerleave', () => { inside = false; setArmed(false); });
    section.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      const now = performance.now();
      const r = section.getBoundingClientRect();
      if (!nearWave(e.clientY - r.top) || locked(now)) return; // seulement sur la vague, et pas pendant le son
      pluck = { x: e.clientX - r.left, t: now, dur: soundDuration('wave-pluck') || WAVE.fallback };
      playSound('wave-pluck');
      setArmed(false);
      start();
    });
    reduceMotion.addEventListener('change', () => { if (still()) draw(performance.now()); else start(); });
  }

  /* 8. SONS : BOUTON, SURVOLS, CLICS -------------------------------------------
     Bouton du header [data-sound-toggle] : coupe / réactive les sons (choix mémorisé dans le navigateur).
     Son annotation (« sound on » / « sound off ») suit l'état.
     Les vidéos (hero, lightbox) ne dépendent pas de ce bouton : le film de la lightbox garde son propre son.
     Les navigateurs bloquent tout son avant le premier clic ou la première touche du visiteur :
     d'ici là, le bouton « attend » (traits qui respirent doucement, classe is-pending), puis s'anime.
     Un clic sur le bouton pendant cette attente active le son au lieu de le couper. */
  const soundToggle = document.querySelector('[data-sound-toggle]');
  const soundState = soundToggle && soundToggle.querySelector('.sound-toggle__state');
  const STORE_KEY = 'orikawa-sound';

  function setSound(on) {
    sfx.on = on;
    if (soundToggle) {
      soundToggle.setAttribute('aria-pressed', String(on));
      soundState.textContent = on ? 'on' : 'off';
    }
    try { localStorage.setItem(STORE_KEY, on ? 'on' : 'off'); } catch (err) { /* stockage indisponible */ }
    if (on) Object.keys(SOUNDS).forEach(loadSound); // préchargement
  }

  if (soundToggle) {
    const syncPending = () => soundToggle.classList.toggle('is-pending', !sfx.unlocked);
    syncPending();
    document.addEventListener('sound:unlocked', syncPending);

    soundToggle.addEventListener('click', () => {
      // Clic alors que le son attendait encore le premier geste : le visiteur veut entendre, pas couper
      const activate = !!sfx.pendingTarget && soundToggle.contains(sfx.pendingTarget);
      sfx.pendingTarget = null;
      if (activate && sfx.on) { playSound('toggle-on'); return; }
      if (sfx.on) { playSound('toggle-off'); setSound(false); }
      else { setSound(true); playSound('toggle-on'); }
    });
  }

  // Survols : un son par élément survolé (vignette, bulle de compétence, ou lien / bouton)
  let hoverEl = null;
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = e.target.closest('.work__media, .bubble, a[href], button');
    if (el === hoverEl) return;
    hoverEl = el;
    if (!el || el.matches('[data-showreel]')) return; // « See showreel » a son propre son (hero-reveal)
    if (el.matches('.work__media')) playSound('card-hover');
    else if (el.matches('.bubble')) playSound('bubble-' + ((Array.from(el.parentElement.children).indexOf(el) % 6) + 1));
    else playSound('ui-hover');
  });

  // Clics : ui-click sur chaque lien ou bouton (filtres, vignettes, lightbox compris).
  // Seul le bouton des sons a ses propres sons (toggle-on / toggle-off).
  document.addEventListener('click', (e) => {
    const el = e.target.closest('a[href], button');
    if (el && !el.matches('[data-sound-toggle]')) playSound('ui-click');
  });

  // État de départ : actif, sauf si le visiteur a coupé le son lors d'une visite précédente
  let stored = null;
  try { stored = localStorage.getItem(STORE_KEY); } catch (err) { /* stockage indisponible */ }
  setSound(stored !== 'off');
})();
