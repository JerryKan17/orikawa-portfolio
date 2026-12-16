# orikawa laurentin — site

Toutes les sections sont en place : hero, Works, About, Contact, lightbox, et le site s'adapte à toutes les tailles d'écran (voir « Tailles d'écran »). Il reste à remplacer les contenus provisoires (voir « À faire de ton côté »).

## Ouvrir le projet dans VS Code

1. Décompresse le dossier, puis dans VS Code : Fichier > Ouvrir le dossier.
2. Installe l'extension **Live Server** (Ritwick Dey).
3. Clic droit sur `index.html` > **Open with Live Server**. La page se recharge à chaque enregistrement.

## Fichiers

- `index.html` : la structure. Chaque section commence par un commentaire qui explique comment la remplir.
- `styles.css` : les variables en haut (couleurs, polices, espacements, durées) puis le style de chaque partie.
- `main.js` : la vague des boutons, le titre qui remplit la largeur, la bascule du hero, la lightbox, les filtres de Works, le header (section en cours), l'apparition au scroll, le menu du téléphone, le curseur, la section Contact (e-mail, grande vague), les sons.
- `assets/` : tes vidéos et images (voir `assets/LISEZ-MOI.txt`).

## À faire de ton côté

1. **Polices Adobe** : vérifie dans `styles.css` les noms `--font-title` et `--font-script` et la graisse Heavy (800) d'Effra.
2. **Vidéos** : la boucle du hero (`assets/hero-loop.mp4`, avec son image d'attente `assets/hero-poster.jpg`) est en place ; tant qu'elle est absente, le dégradé animé la remplace. Pour la changer : 1920 × 1080, sans son, moins de 5 Mo, encodée par exemple avec `ffmpeg -i source.mp4 -an -c:v libx264 -preset veryslow -crf 26 -profile:v high -pix_fmt yuv420p -g 50 -movflags +faststart assets/hero-loop.mp4`. Le showreel (`assets/showreel.mp4`) et les films des projets viendront plus tard. Tant qu'une vidéo est absente, la lightbox affiche « coming soon ».
3. **Works** : remplace les noms « Project 02 » à « Project 05 », les types, la description (lorem ipsum) du film mis en avant et les textes `[1–2 lines]` de la lightbox. Pour le showreel : coche « Showreel » sur un projet dans l'éditeur (voir plus bas) ; sinon, remplace les textes écrits sur le bouton « See showreel ».
4. **Filtres de Works** : « All », « DSP », « Music » et « Other ». Range chaque projet dans sa ou ses catégories avec `data-type` (voir la section Works ci-dessous).
5. **About** : la note sous le titre, l'accroche, le lorem ipsum et la liste des compétences sont à réécrire. Photo du studio : faite. Ajoute un GIF par bulle (dans `assets/gifs/`, voir About).
6. **Contact** : remplace `hello@example.com` (3 endroits dans la section : `href`, `data-copy` et le texte affiché). Les liens Instagram et WhatsApp seront ajoutés plus tard.
7. **Sons** : les fichiers sont en place dans `assets/sounds/` ; la liste des sons branchés est l'objet `SOUNDS` en haut de `main.js`.
8. **Vague des boutons** : modifie `ZIGZAG` dans `main.js` ou remplace `makeWave()` par la vague exportée de Figma.

## Direction artistique (telle qu'appliquée dans le code)

- **Couleurs** : crème `#FFF7DD` (fond), sable `#F6EAC4` (fond d'About), nuit `#131522` (texte, fond de Contact et du footer), bleu `#323A72` (texte secondaire), menthe `#29E3BE` (accent, et couleur de surlignage du texte sélectionné). Jaune et magenta : sur la planche, pas encore utilisés.
- **Passage d'une section à l'autre** : Works sur crème, About glisse doucement vers le sable, puis tout en bas du sable vers la nuit (en passant par le bleu) pour amener Contact. Pas de filet entre les sections.
- **Typographies** : Effra (titres, boutons, interface), EB Garamond (corps de texte, annotations en italique), Emily Austin (touches manuscrites).
- **Annotations** : phrases en EB Garamond italique, couleur douce, sans trait devant (note du hero, notes sous les titres, types des projets). Touches manuscrites en Emily Austin (légende de la photo, « copy », lien du footer). Tailles réglables en haut de `styles.css` : `--note-size` et `--script-size`. Le bouton « sound on / off » est en Effra.
- **Motif** : la vague à 3 traits du logo (menthe, bleu, nuit) :
  - sous les boutons au survol ;
  - en fines bandes qui défilent lentement entre les sections (bords en fondu ; version claire sur fond foncé) ;
  - en grand, en bas de la section Contact (voir plus bas).
- **Formes** : pastilles (boutons, filtres, bulles), coins arrondis 8 et 16 px pour les médias, et le pic Λ de la vague (`assets/cursor.svg`) pour le curseur.
- **Curseur** : construit sur `assets/cursor.svg`, un pic de la vague du logo. La pointe est le point cliqué ; au repos, le pic est incliné comme une flèche de souris classique. Trait principal bleu (crème sur la vidéo, dans la lightbox et sur les sections foncées), deux échos toujours menthe (80 % et 40 %), et un liseré de contraste qui le garde lisible sur n'importe quel fond. En mouvement, les échos traînent derrière. Seulement avec une souris.

| État | Quand | Rendu |
|---|---|---|
| default | partout | le pic incliné |
| button | tous les liens et boutons (menu, filtres, bulles d'About, vague de Contact…) | le pic droit avec ses trois traits, comme dans le logo |
| play | « See showreel », vignettes de Works, « Play the film » | le pic couché devient ▷, vers la droite, suivi de ses deux échos |
| close | dans la lightbox, en dehors du panneau | un pic et son reflet forment une croix |
| text | champs de saisie | un pic très étroit, comme un curseur de texte |
| disabled | éléments désactivés | la vague à plat (pas de signal) |
| pressed | pendant le clic | le pic s'écrase |
| hidden | souris hors de la fenêtre | fondu |

Pour forcer un état sur un élément : `data-cursor="play"` (ou `button`, `close`, `default`). Réglages dans `main.js` (section 6) : `TILT`, `ECHO`, `TRAIL`, `MORPH`, `GAP`, `SHAPES` et `STATES`.

## Sons

Tous les sons de l'interface sont branchés dans `main.js` (moteur en section 0, déclencheurs en section 8). Ils sont actifs par défaut : le visiteur peut les couper avec le bouton « vague » du header, à gauche de « Start a project ». Le bouton est annoté « sound on » / « sound off » (italique, comme les notes du site) ; ses traits ondulent comme un égaliseur quand le son est actif et passent à plat quand il est coupé. Le choix est mémorisé. `ui-click` joue à chaque clic sur un lien ou un bouton. Un fichier absent est ignoré. Les vidéos ne dépendent pas de ce bouton.

**Premier clic obligatoire** : les navigateurs interdisent tout son avant le premier clic (ou la première touche) du visiteur ; le survol et le défilement ne suffisent pas, et aucun site ne peut passer outre. Le site se débloque donc au premier clic n'importe où sur la page, et le son reste actif pour toute la visite. Avant ce clic, les traits du bouton respirent doucement (« en attente ») ; si ce premier clic est sur le bouton « sound on », il active le son au lieu de le couper. Les sons passent par Web Audio (plus réactif) ; sans serveur local, le site revient aux balises `<audio>`.

Réglages : objet `SOUNDS` (volume de chaque son, délai minimum entre deux lectures) et `MASTER` (volume général).

## Header

- Fond crème dès que la page défile, filet une fois le hero passé.
- Le lien de la section en cours (Works, About, Contact) garde un soulignement discret.
- Sur les sections foncées (Contact, footer : `data-theme="dark"`), le header passe en nuit avec un texte crème.
- Sous 900 px, les liens, le bouton des sons et « Start a project » passent dans un **menu plein écran** sur fond nuit, ouvert par le bouton « Menu » (il devient « Close »). Les liens sont en grand, le lien de la section en cours est en menthe ; le bouton des sons et « Start a project » sont en bas. Il se ferme avec ce bouton, Échap, ou en choisissant un lien ; la page derrière ne défile pas tant qu'il est ouvert. Sur un téléphone à l'horizontale, il se resserre pour tout montrer sans défiler.

## Tailles d'écran

Vérifié de 280 px (petit téléphone) à 2560 px (grand écran), en hauteur et à l'horizontale. Les règles sont dans la section 9 de `styles.css`.

| Largeur | Ce qui change |
|---|---|
| ≥ 1800 px | 6 affiches visibles dans Works |
| ≤ 1080 px | 4 affiches visibles ; les bulles d'About passent sur plusieurs lignes |
| ≤ 960 px | About en une colonne (photo, puis texte) ; lightbox avec la légende sous la vidéo 16:9 |
| ≤ 900 px | menu plein écran ; un peu plus de 3 affiches visibles (la suivante dépasse) |
| ≤ 760 px | téléphone : header plus bas, note et boutons du hero en colonne, filtres sous le titre, film mis en avant en colonne, un peu plus de 2 affiches visibles (1,75 sous 480 px), boutons de Contact l'un sous l'autre, footer en colonne |
| ≤ 400 px | petit téléphone : marges de 20 px, les deux boutons du hero peuvent passer sur deux lignes |
| hauteur ≤ 560 px, à l'horizontale | hero à la hauteur de l'écran, lightbox avec la légende à côté de la vidéo |

- **Titre du hero** : toujours ajusté à l'écran par `main.js` ; sur un écran en hauteur, il prend presque toute la largeur.
- **Écrans tactiles** : les effets de survol (vague des boutons, zoom des vignettes…) sont neutralisés, car un toucher les laisserait « collés » ; un léger retour apparaît au toucher. Les zones de toucher font au moins 44 px. Le GIF d'une bulle d'About s'affiche quand on la touche, décalé si besoin pour rester dans l'écran. La touche « esc » n'est plus affichée sur le bouton Close de la lightbox.
- **Lightbox** : si son contenu dépasse la hauteur de l'écran (téléphone à l'horizontale, longue légende), elle défile.

## Works

Les petites vignettes sont au **format affiche 817 × 1089** (≈ 3:4, comme sur les autres portfolios) : dépose des images à cette taille (ou un multiple, par exemple 1634 × 2178 pour les écrans haute densité) dans le champ `poster`, de préférence en **WebP** (5 à 20 fois plus léger qu'un PNG ; les PNG d'origine ont été convertis à côté). Réglage : `--poster-ratio` dans `styles.css` (section 5c). Le film mis en avant garde une vignette en **16:9** : son `poster` est donc une image 16:9 (1920 × 1080 par exemple).

Un film mis en avant (vignette 16:9 à gauche ; à droite le nom, le type, une courte description et le bouton « Play the film »), puis les autres projets en petites affiches, **sur une seule ligne** (5 visibles ; 6 au-delà de 1800 px, 4 sous 1080 px, un peu plus de 3 sous 900 px, de 2 sous 760 px, 1,75 sous 480 px). Filtres en chips : All, DSP, Music, Other. Chaque vignette ouvre la lightbox : la vidéo au centre, et sa légende à droite (nom et type, puis Brief, Concept, Tools).

**Carrousel** : quand les projets ne tiennent plus sur la ligne (beaucoup de projets, ou écran étroit), elle devient un carrousel (`main.js`, section 2e) :
- elle défile toute seule, lentement, en aller-retour, avec une pause à chaque bout ; le défilement commence un instant après l'arrivée sur la section ;
- il s'arrête quand la souris est sur la ligne, au toucher, au clavier et pendant la lecture d'un film, puis reprend quelques secondes après ;
- flèches ← → sous la ligne (une page d'affiches à la fois, toujours alignée sur une affiche ; la flèche s'estompe au bout) ;
- glisser à la souris (avec un peu d'élan au lâcher ; un glissé n'ouvre pas le projet) ; au doigt, défilement natif ;
- barre fine sous la ligne : elle suit le défilement, on peut la glisser ou cliquer dessus ;
- mouvement réduit (réglage du système) : pas de défilement automatique.

Réglages : objet `RAIL` dans `main.js` (vitesse, pauses) ; nombre d'affiches visibles : `--cols` dans `styles.css` (une valeur non entière laisse dépasser l'affiche suivante).

Les projets sont décrits dans **`data/works.json`**, lu par `main.js` (section 2d), qui construit les cartes. Ils ne sont plus écrits dans `index.html`.
- Pour les modifier : l'outil **orikawa-works-editor** (dossier voisin du site, `npm start`), ou le fichier à la main.
- L'ordre du fichier est l'ordre d'affichage ; le projet `"featured": true` (un seul) est affiché en grand, en premier.
- Champs : `id`, `title`, `year`, `category` (`dsp`, `music`, `other`), `format` (`16:9` ou `9:16`), `featured`, `isConcept` (ajoute « · Concept » au type), `summary` (le type, une ligne), `description` (texte du projet à la une), `brief`, `concept`, `tools` (liste), `video` (`mp4`, `webm` : adresse chez l'hébergeur ou chemin relatif), `poster` (l'image de la vignette : 817 × 1089, ou 16:9 pour le projet à la une ; elle n'est pas reprise dans la lightbox), `durationSeconds`, `externalUrl` (lien **YouTube ou Vimeo** : la vidéo est lue dans la lightbox avec le lecteur intégré ; **autre lien** : il s'ouvre dans un nouvel onglet ; le champ `video.mp4` accepte aussi un lien YouTube ou Vimeo), `hiddenSections` (optionnel : sections masquées sur le site, parmi `description`, `brief`, `concept`, `tools` ; absent = tout est affiché), `draft` (optionnel : `true` = projet en préparation, ignoré par le site ; absent = publié), `showreel` (optionnel : `true` = projet ouvert par le bouton « See showreel » du hero).
- **Showreel** : le bouton « See showreel » ouvre le projet publié marqué `"showreel": true` (le premier s'il y en a plusieurs) : sa vidéo ou son lien YouTube / Vimeo, son titre, son type, Brief, Concept et Outils (sections masquées comprises). Un lien qui n'est ni YouTube ni Vimeo s'ouvre dans un nouvel onglet. Le projet reste aussi dans la liste Works. Sans projet showreel (ou si `works.json` n'est pas lu), le bouton utilise ses propres attributs `data-title`, `data-meta`, `data-video`… d'`index.html`. La boucle vidéo du fond du hero (`assets/hero-loop.mp4`) n'en dépend pas.
- Dans la lightbox, la vidéo est au centre et la légende à droite. **Le cadre prend les proportions réelles de la vidéo** (16:9, 4:3, 1:1, 9:16…) : pour YouTube et Vimeo, le site leur demande les vraies dimensions (dès le survol de la carte, pour que la lightbox s'ouvre directement à la bonne taille) ; pour un fichier MP4 / WebM (sur le site ou chez un hébergeur comme Cloudflare R2), il les lit dans le fichier. En attendant, ou si la réponse n'arrive pas, il utilise le champ « format » du projet (16:9 ou 9:16). Une vidéo plus haute que large passe en disposition verticale.
- **YouTube / Vimeo** : liens reconnus : `youtube.com/watch?v=…`, `youtu.be/…`, `youtube.com/shorts/…` (affiché en vertical), `youtube.com/embed/…`, `vimeo.com/123456789` (et les liens non répertoriés `vimeo.com/123456789/abc…`). Le moment de départ `?t=…` est conservé. Lecteur YouTube sans cookies (youtube-nocookie.com), Vimeo sans suivi. Le bouton « See showreel » accepte aussi un lien YouTube ou Vimeo dans `data-video`. Pour qu'une vidéo YouTube se lise intégrée, l'intégration doit être autorisée dans ses réglages YouTube (c'est le cas par défaut).
- Le site doit être servi par un serveur local (Live Server) pour lire le fichier ; en double-cliquant sur `index.html`, le navigateur bloque la lecture.

Pour ajouter un filtre : un bouton `<button class="chip" type="button" data-filter="motcle" aria-pressed="false">Mot clé</button>` à côté des autres, et la catégorie dans le schéma de l'outil (`lib/schema.js`).

## About

Photo du studio (4:5, légende manuscrite) et texte côte à côte, la colonne de texte gardant une largeur de lecture confortable ; puis les compétences en bulles, sur une seule ligne (elles passent à la ligne sous 1080 px ; photo et texte s'empilent sous 960 px). Au survol ou au focus clavier d'une bulle, son GIF apparaît au-dessus.
- Photo : `assets/photos/studio.webp` (balise `<img>` dans `.about__frame`, recadrée en 4:5). Pour la changer, remplace ce fichier (WebP, environ 1200 px de large).
- GIF d'une bulle : `assets/gifs/<nom-de-la-bulle>.webp`, en **WebP animé** (5 à 10 fois plus léger qu'un GIF ; minuscules, tirets : `motion-design.webp`, `3d.webp`, `vfx.webp`…), déjà branché par `data-gif` sur son `.bubble__gif` (format 4:3). Chargé seulement à l'approche de la section.
- Ajouter une compétence : copie une ligne `<li class="bubble">`.

## Contact

Dernière section, sur fond nuit, centrée : grand titre « Let's unfold / your next film. » (la seconde ligne en dégradé menthe et crème), une phrase, le bouton « Start a project » (ouvre la messagerie) et l'adresse e-mail, qui se copie au clic (« copy » devient « copied »).

L'effet : la vague du logo, en grand, en bas de la section (dessinée en canvas par `main.js`, section 7) :
- à l'arrivée sur la section, elle se déplie depuis une ligne plate ;
- elle ondule doucement en permanence, et s'amplifie sous la souris ;
- seule la vague elle-même est cliquable (le curseur passe en mode bouton quand il est dessus ; réglage `hit`) ;
- un clic la pince comme une corde : elle vibre, ses trois traits s'écartent puis se rejoignent, le trait menthe s'illumine, un halo s'ouvre au point touché et deux ondes partent vers les côtés ;
- tant que le son `wave-pluck` joue, on ne peut pas la pincer à nouveau : l'animation dure exactement la durée du fichier (2,2 s si le son est coupé ou absent).

Elle ne tourne que lorsque la section est visible ; avec le mouvement réduit, elle reste fixe. Réglages : objet `WAVE` dans `main.js`.

## Logo

Le logo du header est une copie en ligne de `assets/logo.svg`, dans `index.html`, pour que ses couleurs suivent le header (crème sur la vidéo et sur les sections foncées). Si tu modifies le logo, ré-exporte le SVG puis recopie les tracés dans `index.html`.

## Ce qui est une proposition (à valider)

- Couleurs des sections (crème, sable, nuit) et passage en dégradé entre elles.
- Bandes de vague entre Works et About, et dans le passage vers Contact.
- Entrée du titre au chargement : chaque ligne monte, se révèle (flou → net) et se resserre.
- Lightbox : fond nuit flouté, vidéo exactement au centre de l'écran, légende sur le côté droit (alignée sur le bas d'une vidéo 16:9, centrée en hauteur face à une vidéo 9:16). Les lignes Brief / Concept / Tools vides sont masquées. Sur tablette, une vidéo verticale garde sa légende à côté ; sur téléphone, et pour le 16:9 sous 960 px, la légende passe dessous. Se ferme en cliquant n'importe où en dehors de la vidéo et des lignes de texte (les espaces vides autour comptent comme « dehors », le curseur y devient une croix), avec Échap, Retour arrière ou le bouton Précédent du navigateur.
- Appel « Explore works » avec une flèche qui descend doucement, dans le bas du hero.
- Boutons : petits et texte centré au repos, la pastille s'agrandit vers le bas au survol pour laisser la place à la vague.
- Durées : 150 ms, 250 ms, 600 ms. Apparition au scroll : montée de 24 px, décalage de 80 ms.

## Prochaines étapes

Contenus réels (projets, textes, photo, GIF, e-mail) > liens Instagram et WhatsApp > essai sur de vrais téléphones (iPhone / Safari et Android / Chrome).
