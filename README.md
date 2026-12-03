# ThyHorizon

Jeu 3D contemplatif et personnel : un monde procédural infini, entre océan et montagnes, à explorer à pied. Aucune pression, la lumière au centre.

## Mise en route (Windows, PowerShell)
```powershell
git pull        # récupérer la dernière version
npm install     # une seule fois (et après chaque changement de dépendances)
npm run dev     # lance le jeu ; ouvre l'adresse affichée (http://localhost:5173) dans Chrome ou Edge
```
Clique sur « Entrer dans le monde ». Commandes (clavier) : ZQSD (déplacement), flèches (regard, comme la souris), souris, Maj = courir, V = vol, H = aide, Échap = pause.

## Jouer en ligne (sans rien installer)
Adresse : https://horizon.thierry-morin.com (CNAME chez Squarespace vers thymori.github.io, fichier public/CNAME, HTTPS forcé) ; ancienne adresse https://thymori.github.io/ThyHorizon/ (mise à jour automatiquement à chaque livraison, environ 1 à 2 minutes).
Réglage unique, à faire par toi : dépôt GitHub → Settings → Pages → « Build and deployment » → Source : **GitHub Actions**. Le suivi se voit dans l'onglet Actions. Les sauvegardes restent dans ton navigateur (propres à chaque adresse).

## Commandes utiles
| Commande | Rôle |
|---|---|
| `npm test` | tests de la logique |
| `npm run build` | contrôle de types + construction dans `dist/` |
| `npm run bump -- patch\|minor\|major "texte"` | nouvelle version |
| `npm run version:check` | cohérence des numéros |

## Architecture
- `src/core/` : logique pure testée (bruit, terrain, tuiles, soleil, mouvement, réglages, sauvegarde).
- `src/world/` : tuiles calculées dans des Web Workers (`chunkWorker.ts`) et gérées par `chunkManager.ts`.
- `src/render/` : scène, ciel, océan.
- `src/player/` : contrôles. `src/ui/` : HUD, panneaux, messages. `src/game.ts` : boucle principale.

## Fonctions livrées
### 1.0.0 — Étape 1 : le monde et la marche
- Terrain infini : côte, plage, collines, montagnes arrondies (graine fixe « horizon »).
- Marche à la première personne, course, mode vol (V). Interdit de marcher en eau profonde (il faudra un bateau).
- Soleil, lune, étoiles, brume ; cycle jour/nuit (durée réglable, départ 17 h 24 face à l'océan).
- Océan animé (vagues, reflet du soleil).
- Réglages de qualité (éco / équilibré / beau, distance, ombres, résolution), compteur d'images par seconde.
- Sauvegarde automatique locale (position, heure), écran de secours « Réinitialiser et recharger ».

### 1.1.0 — Plein écran à l'entrée
- « Entrer dans le monde » et « Reprendre » passent le jeu en plein écran et capturent la souris. Échap quitte les deux ; « Reprendre » les remet.

### 1.2.0 — Planète cousine de la Terre, étape 1 : coordonnées et vrai soleil
- Le monde a un lieu : **Lannion, 48,73° N, 3,46° O** (là où Thierry est né). Affiché dans Réglages → Temps.
- Le soleil suit la vraie astronomie : sa hauteur et son point de lever/coucher dépendent de la latitude, du jour de l'année et de l'heure. À Lannion : soleil à ~18° à midi le 21 décembre, ~65° le 21 juin ; jour de ~8 h en hiver, ~16 h en été.
- L'heure du jeu est l'**heure solaire locale** (midi = soleil plein sud), pas l'heure d'horloge : pas de décalage lié au fuseau ni à l'heure d'été.
- Nouveau : une **date** (curseur sur l'année, sauvegardée) et un réglage « Les jours passent » (actif par défaut : un jour de plus à chaque minuit du jeu).
- Une partie neuve commence à la date réelle du jour, une heure avant le coucher du soleil.
- Les anciennes sauvegardes sont reprises (date du jour, heure conservée).
- (Étape 3 livrée en 1.7.0 : le relief et les côtes sont maintenant ceux de la vraie Terre ; ce qui suit est l'ancien état) la mer de Lannion est au nord). La lune est simplement à l'opposé du soleil, sans phases.

### 1.3.0 — Un vrai ciel étoilé
- **5 044 vraies étoiles** (catalogue Hipparcos, magnitude ≤ 6, fichier `src/data/stars.json`) avec leur vraie position, leur éclat et leur couleur (bleutées, blanches, jaunes, orangées).
- Le ciel tourne comme le vrai : autour de l'étoile Polaire, inclinée selon la latitude, et il avance d'environ 1° par jour avec les saisons (la Polaire reste à ~48,7° de hauteur à Lannion).
- Les étoiles sont dessinées derrière le relief et l'eau (elles ne s'affichent plus sur le terrain) et s'éteignent près de l'horizon.
- Régénérer le fichier : `node scripts/build-stars.mjs chemin/vers/stars.6.json` (source : paquet npm `d3-celestial`, licence BSD-3 dans `src/data/STARS-LICENSE.txt`).
- Pas encore : Voie lactée, planètes, phases et vraie position de la lune, scintillement.

### 1.3.1 — Origine flottante (voyager loin sans défaut d'image)
- Le rendu n'utilise plus de grandes coordonnées : tout ce qui est envoyé à la carte graphique (tuiles, caméra, ciel, ombres, grain du sol, vagues) est exprimé par rapport à une **origine** qui saute sous le joueur par pas de 1 024 m dès qu'il s'en éloigne de plus de 1 536 m (`src/core/origin.ts`).
- Les positions du monde, le terrain et la sauvegarde restent inchangés (double précision).
- Constaté avant correction à 3 000 km de l'origine : grain du sol en bandes pixélisées, ombres du soleil cassées (sol sombre), vagues rayées. Après : identique à ce qu'on voit près de l'origine.
- Le saut d'origine est invisible (comparaison image par image : 0 % de pixels différents).
- Vérifié par tests jusqu'à 22 000 km (raccord exact du grain et des vagues) et en images à 3 000 km. Pas testé : un voyage réel d'une heure, ni une carte graphique réelle.

### 1.4.0 — Application installable (PWA) : mise à jour et installation
- **Bandeau « Nouvelle version disponible »** (`src/pwa/updates.ts`, `src/pwa/pwa.ts`) : le jeu cherche une nouvelle version à l'ouverture, au retour sur l'onglet et toutes les 30 min. Rien ne se recharge tout seul : bouton **Mettre à jour** (ou ✕ pour plus tard). Pendant qu'on joue, le bandeau est caché et un message discret prévient.
- **Invitation à installer** sur l'écran d'accueil (`src/pwa/install.ts`, règles pures dans `src/core/install.ts`) : « Plus tard » la reporte d'une semaine, trois fois au plus ; elle disparaît une fois installé. Bouton « Installer l'application » dans le menu, guide par appareil (ordinateur Chrome/Edge, Android, iPhone/iPad, Safari Mac, Firefox).
- Bouton **À jour ? Recharger** dans le menu (cherche la dernière version puis recharge).
- `public/sw.js` : service worker « réseau d'abord » (dernière version si en ligne, copie en cache hors ligne). Sa version est mise à jour par `npm run bump`. Il n'est pas actif avec `npm run dev`, seulement sur la version construite/en ligne.
- Icônes PNG + ICO + SVG (`public/icons/`), `public/manifest.webmanifest`.
- Pas testé : l'invite d'installation réelle de ton navigateur, l'installation sur ton Android, et l'arrivée réelle d'une mise à jour (elle se verra à la publication de la version suivante).

### 1.4.1 — Regard aux flèches et souris plus directe
- Les flèches font maintenant tourner la tête (≈ 92°/s, suit la sensibilité) et ne servent plus à marcher : on peut regarder et avancer en même temps au clavier.
- Capture de souris « brute » (`unadjustedMovement`) : pas d'accélération Windows ; repli automatique si le navigateur ne la gère pas. Les sauts de souris aberrants (> 600 px d'un coup) sont ignorés.
- Pas testé : le ressenti réel (pas de souris dans mon navigateur de test).

### 1.4.2 — Plus de message d'erreur de souris, plein écran permanent
- Quand le navigateur refuse la capture de la souris (typiquement juste après Échap ou pendant le passage en plein écran), le jeu réessaie sans bruit (2 fois) ; s'il échoue encore, seul le bouton « Clique pour reprendre » s'affiche, plus de message rouge.
- Plein écran : il est repris au premier clic ou à la première touche (sauf Échap) dès qu'il a été perdu, même sur les menus. Un navigateur interdit le plein écran sans geste de l'utilisateur : le tout premier clic suffit.
- Application installée : `display: fullscreen` dans le manifeste, donc ThyHorizon s'ouvre directement en plein écran, sans geste (à vérifier après réinstallation).
- Pas testé : le plein écran réel (mon navigateur de test ne l'accorde pas).

### 1.4.3 — Un seul clic pour entrer dans le monde
- Le plein écran et la capture de la souris étaient demandés en même temps : le navigateur refusait la souris et il fallait cliquer une deuxième fois. Maintenant le plein écran est établi d'abord, puis la souris est capturée, avec un seul clic.
- Pas testé : le comportement réel (mon navigateur de test n'accorde pas le plein écran).

### 1.5.0 — Commandes tactiles (téléphone, tablette)
- **Moitié gauche** de l'écran : un joystick flottant apparaît sous le pouce (zone morte, vitesse proportionnelle, à fond = course). **Moitié droite** : glisser pour regarder. Les deux se font en même temps (multi-doigts).
- Boutons à droite : **Courir** (bascule), **Vol** (bascule) ; en vol, ▲ et ▼ (maintenir) montent et descendent. **☰** (haut droite) ouvre le menu ; le bouton **Retour** du téléphone aussi.
- Détection automatique : écran tactile principal au démarrage, puis le dernier type de pointeur utilisé (doigt ou souris) décide quand on est dans un menu.
- Logique pure et testée : `src/core/touch.ts` ; interface : `src/player/touchUi.ts`. Plein écran demandé à l'entrée dans le monde ; pas de capture de souris au doigt.
- Vérifié en simulation de téléphone 360 px (doigts simulés) : marche, regard, les deux ensemble, Vol, ▲▼, menu, Retour. Pas testé : un vrai téléphone (confort du pouce, tailles, Firefox Android), un vrai iPhone.
- Pas encore : gyroscope (option B, à ajouter plus tard), réglage de sensibilité tactile distincte de la souris.

### 1.6.0 — Étoiles lumineuses et halo lumineux (bloom)
- **Étoiles** : on ne garde que les plus brillantes (magnitude ≤ 4, soit ≈ 520 sur 5 044), mais chacune a un cœur lumineux et un halo doux, d'autant plus grand qu'elle est brillante. Le catalogue complet reste dans `stars.json` (réglage `MAX_STAR_MAGNITUDE` dans `src/core/stars.ts`).
- **Réglage « Halo lumineux (soleil, étoiles) »** (bloom) : actif seulement dans le préréglage **Beau** (case modifiable à part dans Réglages, qui passe alors la qualité en « Personnalisée »). Il passe par une chaîne d'effets (`render/scene.ts`) : image en haute dynamique, 4 échantillons d'anticrénelage, halo autour des zones plus lumineuses que le seuil, recopie à l'écran.
- L'image avec bloom est volontairement **identique** à celle sans bloom (couleurs du ciel, brume, rendu cinéma) : seul le halo s'ajoute. Pour cela, les deux cibles de rendu sont déclarées « XR » (astuce Three.js ; à revérifier si on change de version de Three.js). Le ciel y est plafonné à 0,95 (hors disques du soleil et de la lune) pour que seuls le soleil, la lune et les étoiles brillent.
- **Anticrénelage** : déjà actif partout (MSAA natif du navigateur) ; avec bloom il est conservé (4 échantillons).
- Pas testé : le coût réel sur ta carte graphique et sur téléphone (mon navigateur de test n'a pas de GPU : ~10 i/s dans tous les cas), la compatibilité de la chaîne d'effets sur Firefox Android.

### 1.7.0 — Le vrai relief de la Terre (étape 3)
- Chaque point du monde a une vraie latitude et longitude (`src/core/geo.ts`, 1 m du jeu = 1 m réel, nord = −z). Le relief général (océans, côtes, plaines, massifs) vient de la grille réelle **ETOPO** (NOAA, domaine public, cases de 10 minutes d'arc ≈ 18 km) : `src/data/relief.bin` (0,9 Mo), fabriqué par `scripts/build-relief.mjs` (licence et origine dans `src/data/RELIEF-LICENSE.txt`). **Ne pas le modifier à la main.**
- Le terrain (`src/core/terrain.ts`) lit cette grille (interpolation cubique) puis ajoute un détail inventé (collines, bosses, crêtes) dont l'amplitude suit la **rugosité réelle** du lieu : la Bretagne a des collines douces, les Alpes de vraies montagnes. Les côtes sont redressées (plages, falaises) et ondulées (caps, baies).
- **Départ** : on part du bord de la Manche, ≈ 11 km au nord de Lannion (la ville est dans les terres), face à la mer (cap nord). Les anciennes sauvegardes (version 1) sont ignorées : leurs positions n'ont plus de sens.
- Couleurs adaptées aux vraies altitudes : herbe jusqu'à ~450 m, lande, roche vers 1 000–1 500 m, **neige** au-dessus de ~2 200 m (en attendant les biomes, étape 4).
- Chargement : `src/world/reliefLoader.ts` télécharge et décompresse le fichier (`DecompressionStream`, navigateurs de 2023 et après), puis le passe aux calculs de terrain en arrière-plan.
- Vérifié par tests (147) : mer au nord de Lannion et terre au sud, Atlantique, Alpes > 2 000 m, Himalaya, fond marin plafonné, pôles et ligne de changement de date sans erreur, départ à terre au bord de l'eau. Vérifié en captures : côte nord de Lannion, plaine bretonne, neige des Alpes.
- Pas testé : un long voyage à pied ou en vol à travers les continents ; les performances sur ta carte graphique (relief plus riche = tuiles un peu plus coûteuses à calculer) ; Firefox Android (`DecompressionStream`).
- Limites connues : résolution de ~18 km (une côte peut se décaler de quelques km par rapport à la réalité), pas de fleuves ni de lacs, un monde plus plat en Bretagne que l'ancien monde inventé, la vue est limitée à la distance d'affichage (en vol haut on ne voit plus le sol).

### 1.8.0 — Vue plus lointaine, étoiles plus naturelles, constellations
- **Distance d'affichage** : Éco 10, Normal 20, Beau 28 tuiles (le curseur va jusqu'à 36 ≈ 2,3 km).
- **Étoiles** : couleurs plus nuancées (proches du blanc, un léger bleu ou orangé), et **scintillement** discret propre à chaque étoile, plus marqué près de l'horizon.
- **Constellations** : traits des 89 constellations (d3-celestial, BSD-3 ; `src/data/constellations.json` fabriqué par `scripts/build-constellations.mjs`, **ne pas modifier à la main**). Touche **L**, bouton **✦** sur téléphone, ou case « Constellations » dans Réglages (réglage mémorisé, hors préréglages de qualité). Les traits pulsent doucement, apparaissent en fondu et ne se voient que la nuit.
- Vérifié : tests (155), build, captures de nuit (traits alignés sur les étoiles : Orion, Grande Ourse…) et de jour (invisibles). Pas testé : GPU réel, téléphone, coût en images/s de la distance 28 en mode Beau.
- Limite : la vue lointaine est limitée par la distance d'affichage (on voit encore le bord du monde en vol haut).

### 1.8.1 — Temps réel
- Réglages → Temps : case **Temps réel (vraie heure, journées de 24 h)**. L'heure et la date du jeu suivent alors la vraie horloge UTC, **à l'endroit où tu te trouves** (nuit à Paris = jour à Sydney ; depuis 1.12.1 l'heure et la latitude du soleil suivent ta position). `realSolarClock` (`src/core/geo.ts`) : heure solaire = heure UTC + longitude / 15 (midi solaire ≈ 11 h 46 UTC, soit 12 h 46 en heure d'hiver de Paris et 13 h 46 en heure d'été). L'équation du temps est ignorée (± 15 min).
- Tant que la case est cochée, les réglages date, heure, « les jours passent » et durée de journée sont grisés. En la décochant, le jeu repart de l'heure courante.
- Vérifié : tests (159), capture : un midi forcé est bien remplacé par la vraie heure (nuit). Pas testé : sur ton téléphone, ni le lever/coucher en vrai.

### 1.8.2 — Constellations plus discrètes
- Traits deux fois plus transparents (intensité 0,4 → 0,2 dans `LINE_VERTEX`, `src/render/sky.ts`). Se règle en une ligne si c'est encore trop ou pas assez.

### 1.9.0 — Les biomes : le vrai climat de la Terre (étape 4a)
- Le sol prend les couleurs du **vrai climat** du lieu : classification de **Köppen-Geiger** (grille de 0,5° ≈ 55 km, Kottek et al. 2006), fichier `src/data/climate.json` (78 Ko, inclus dans le code, fabriqué par `scripts/build-climate.mjs` — **ne pas le modifier à la main** ; origine et citation dans `src/data/STARS-LICENSE.txt`).
- `src/core/climate.ts` : un biome par classe (couleurs de la végétation basse, altitude de la neige), **mélangé en douceur** entre les 4 cases voisines (pas de frontière nette). La mer est remplie avec la terre la plus proche (les côtes ont un climat).
- Effets : désert ocre (Sahara), savane dorée, forêt équatoriale vert profond, taïga sombre, toundra brune, glace blanche aux pôles. La **limite des neiges** et les seuils lande/roche suivent le climat : 5 000 m sous les tropiques, 2 450 m en Bretagne et dans les Alpes, 700 m en toundra, glace partout en Antarctique. La Bretagne garde exactement ses couleurs d'avant.
- Pas encore : arbres et végétation (étape 4b, version suivante), saisons qui changent les couleurs.
- Limites : le climat est moyen sur 55 km (une vallée alpine et son sommet partagent la même classe ; seule l'altitude les distingue), pas de lacs ni de fleuves.

### 1.9.1 — Menu « Lieux du monde »
- Menu pause → **Lieux du monde** : 17 lieux (un par grand climat : Lannion, Provence, Alpes, Sahara, Sahel, Gobi, Atacama, Outback, Congo, Amazonie, Mékong, Pampa, Kazakhstan, Sibérie, Tibet, Groenland, Antarctique). Un appui = voyage au sol, face au nord. Liste dans `src/core/places.ts` (testée : sur la terre ferme, bon climat), fenêtre dans `src/ui/placesPanel.ts`.
- Vérifié : 176 tests, clic réel sur « Sahara » (position et fermeture), pas de débordement à 360 px. Pas vérifié visuellement : le rendu de la fenêtre (les captures du navigateur sans GPU n'affichent pas les fenêtres).

### 1.10.0 — Carte du monde (touche M) (étape 5)
- **M** (en jeu ou depuis le menu) ouvre une carte plein écran du monde : relief réel ombré, couleurs du climat (comme dans le jeu), quadrillage tous les 30°. Rond ambre = toi. **Glisser** pour se déplacer (le monde se referme sur lui-même), **molette** ou boutons +/− pour zoomer (jusqu'à ≈ 2,8 km par pixel), **clic** pour choisir un lieu, **Y aller** ou Entrée pour s'y rendre ; **M** referme. Bouton « Moi » pour recentrer.
- Voyage : on se pose au sol, face au nord. Un clic **en mer** envoie sur la côte la plus proche (recherche jusqu'à 6°) ; s'il n'y a aucune terre à moins de 6° (milieu du Pacifique), un message le dit et rien ne bouge.
- Technique : `src/core/worldmap.ts` (projection, zoom, couleurs, recherche de terre ; testé), `src/ui/worldMap.ts` (dessin). L'image du monde (1080 × 540) est calculée à la première ouverture, par morceaux (≈ 1 s), puis gardée.
- Vérifié : 189 tests, carte dessinée et vérifiée sur capture (continents, déserts, forêts, calottes), clic en mer au large du Sénégal → posé sur la côte, fermeture de la carte. Pas testé : au doigt, sur ta carte graphique, l'atterrissage dans des endroits très escarpés.
- Limites : pas de noms de pays ni de villes, pas de zoom au doigt (pincer), la mer ne montre pas la profondeur (relief marin plafonné à −200 m).

### 1.11.0 — Jour et nuit sur la carte
- La carte (M) assombrit la **nuit** d'après l'heure et la date du jeu (crépuscule en dégradé), avec un point jaune là où le soleil est au zénith. Bouton **Nuit** pour l'afficher ou le cacher. `subsolarPoint`, `sunElevationAt`, `nightAlpha` dans `src/core/worldmap.ts` : testés contre le vrai ciel du jeu (même hauteur de soleil à Lannion et ailleurs).
- L'ombre est calculée à chaque ouverture de la carte (le temps est figé tant qu'elle est ouverte). Elle ne montre pas la lune ni les saisons autrement que par la position du soleil.
- Vérifié : 195 tests, capture à 23 h 30 solaire en novembre (nuit sur l'Europe et l'Afrique, soleil dans le Pacifique sud). Pas testé : en « Temps réel » avec ton horloge.

### 1.12.0 — Arbres et forêts par climat (étape 4b)
- Des arbres bas-polygones, placés selon le **climat réel** (`src/core/trees.ts`) : forêt dense en Amazonie et au Congo, feuillus en Bretagne et en Europe, conifères en taïga et en altitude, **acacias à cime plate** en savane et au Sahel, presque rien dans les déserts, rien sur la glace. Les forêts forment de grandes taches avec des clairières ; en savane, des arbres isolés.
- Règles : pas sur la plage ni dans l'eau, pas sur les pentes de plus de ~29°, pas au-dessus de 60 % de la limite des neiges. Arbres plus petits près des pôles. Même graine = mêmes arbres.
- Rendu : les arbres sont ajoutés au maillage de chaque tuile (un seul objet 3D par tuile, 1 case de 8 m = au plus 1 arbre, ≈ 64 arbres par tuile au maximum). Tuiles proches : arbres détaillés ; tuiles moyennes (6 à 11 tuiles) : moitié moins nombreux et un peu plus gros ; au-delà : pas d'arbres. Ils projettent des ombres sur les tuiles proches.
- Vérifié : 204 tests (placement par climat, règles de terrain, forme, indices 16 bits), captures en forêt bretonne, au Congo (forêt dense avec ombres) et au Sahel (acacias). Pas testé : les performances sur ta carte graphique (jusqu'à ~12 000 arbres à l'écran en forêt dense), la taïga en capture, les montagnes boisées.
- Limites : pas de buissons ni d'herbes, pas de saisons (feuilles toujours vertes), les arbres lointains disparaissent d'un coup au-delà de ~11 tuiles (la couleur du sol reste verte).

### 1.13.0 — Le voilier jouable (simulation maritime, étape 1)
- **B** près de l'eau : met un voilier de croisière de 9,5 m à l'eau (l'eau profonde la plus proche, côté regard) et te fait monter à bord. **B** à moins de 18 m d'une côte : tu débarques, le bateau reste amarré (remonte avec **B** à moins de 45 m). Aussi : bouton « Voilier » du menu.
- Première personne sur le pont, au poste de barre. **A/D** : barre (elle revient au milieu quand on lâche ; **Espace** la recentre). **S** borde l'écoute, **Z** (touche W en QWERTY) la choque. Flèches et souris : regarder autour. Le pont tourne avec le bateau, la caméra gîte avec lui.
- **Le vent** (`src/core/wind.ts`) est simulé d'après les grandes ceintures de la Terre (alizés, vents d'ouest, vents d'est polaires) + météo lente (variation avec le lieu et l'heure) + rafales. Même lieu + même instant = même vent. Au large de Lannion on obtient typiquement 10 à 20 nœuds d'ouest-sud-ouest.
- **La physique** (`src/core/sailing.ts`, tests dans `sailing.test.ts`) : vent apparent = vent vrai − vitesse du bateau ; voile = aile (portance, traînée, décrochage à ~18°) ; l'angle de la bôme est min(écoute, angle du vent) donc une écoute trop choquée fait faseyer la voile ; quille = aile verticale (dérive 1 à 9°) ; résistance de coque avec vagues qui explosent vers 7 nœuds (vitesse de coque) ; gîte (couple de la voile contre redressement) qui crée de la barre au vent ; safran qui ne dirige que si le bateau avance ; échouage quand la coque touche le fond (profondeur < 1,6 m). Réglages mesurés par tests (12 nœuds de vent) : ≈ 5,3 nœuds au travers, ≈ 4,2 nœuds à 45° du vent vrai, ≈ 4,8 nœuds vent arrière, gîte ≈ 15° au près, impossible d'avancer face au vent.
- **Instruments** (en bas à droite) : rose (bateau, voile, vent vrai fin, vent apparent épais), cap compas, vitesse en nœuds, vent vrai et apparent (force + angle + bord), gîte, écoute, allure (au près, au travers, au largue…) et un conseil quand ça ne va pas (voile qui faseye, décrochée, trop de gîte, face au vent, échoué).
- Le bateau monte et descend avec les vagues visibles (`src/core/waves.ts`, partagé avec le shader de l'océan). Voiles recalculées à chaque image : creux côté sous le vent, battement quand elles faseyent.
- Limites connues (étapes suivantes) : pas de tangage ni de roulis dû à la houle ni de sillage (1.14), pas de vent réel (1.15), le bateau n'apparaît pas sur la carte (1.16), pas de sauvegarde du bateau (au rechargement, tu repars à l'endroit où tu as embarqué), la carte (M) ou un voyage te fait quitter le bateau (il reste en mer).
- Sauvegarde : à bord, c'est le point d'embarquement qui est enregistré (sinon on rechargerait en pleine mer).

### 1.13.1 — Un bien plus beau voilier
- Nouveau modèle 3D construit par le code (aucun fichier externe, donc aucun souci de droits) : coque galbée à étrave inclinée, carène antifouling rouge, liseré bleu et ligne de flottaison, tableau arrière, pont avec liston de teck, rambardes et balcons, cockpit creusé avec plancher et banquettes en teck, rouf aminci vers l'avant avec trois hublots par bord, entrée de descente (sombre pour l'instant), écoutille, aérateur, mât effilé avec barres de flèche, haubans, étai et pataras, bôme et écoute de grand-voile qui suit la bôme, grand-voile à lattes et rond de chute, foc sur enrouleur, quille à bulbe, safran, feux de navigation, treuils.
- Poste de barre à roue (la roue tourne avec le safran) ; tes yeux sont dans le cockpit derrière elle.
- Le plan du bateau est dans `LAYOUT` (`src/core/hull.ts`, testé) : il servira aux collisions pour marcher sur le pont (prochaine étape) et à la cabine intérieure ensuite.

### 1.13.2 — Rouf arrondi
- Le rouf n'est plus une boîte : flancs inclinés, toit bombé, nez arrondi vers l'avant (`buildCabin`, `src/render/boatParts.ts`).

### 1.14.0 — Penons et instruments cachables
- Trois paires de **penons** (rubans rouge côté tribord, vert côté bâbord) cousus sur la grand-voile. Droits vers l'arrière : voile bien réglée. Ruban du côté du vent qui se soulève : trop choqué (borde). Ruban sous le vent qui flotte : trop bordé, la voile décroche (choque). Sans vent, ils pendent.
- Touche **I** (et case dans Réglages) : cache ou montre les instruments, pour naviguer comme sur un vrai bateau. Logique pure : `penonFlow` dans `src/core/sailing.ts` (testée) ; dessin : `src/render/penons.ts`.

### 1.15.0 — Manœuvres de voiles : affaler, ris, foc roulé
- **Y** hisse (≈ 18 s) ou affale (≈ 7 s) la grand-voile ; **U** déroule ou roule le foc ; **X** prend un ris (jusqu'à 3), **C** en largue un. Les manœuvres sont progressives, la voile se déforme et descend sous tes yeux (paquet de toile sur la bôme, foc enroulé sur l'étai).
- Physique : surface et centre de voilure changent (`sailPlan` dans `src/core/sailing.ts`, testé). Moins de voile = moins de gîte ; sans grand-voile le bateau abat, sans foc il lofe. Nouvelle ligne « Voilure » dans les instruments (GV = grand-voile) et conseils (« prends un ris »).

### 1.16.0 — Marcher sur le pont et pilote automatique
- **E** : quitte la barre et te laisse marcher sur le pont (WASD ; **R** borde, **F** choque l'écoute). **E** près de la roue la reprend. Le rouf, la roue et les filières bloquent le passage (`src/core/deck.ts`, testé) ; le sol est plus bas dans le cockpit.
- **Pilote automatique (P)** : tient le cap du moment (régulateur PID, `autopilotHelm`) et règle l'écoute (`autoTrim`). Il s'allume tout seul quand tu quittes la barre ; A/D à la barre le coupe. Toucher R/F (ou S/Z à la barre) reprend l'écoute à la main.
- Pas encore : l'intérieur de la cabine (la porte reste fermée), marcher sur le rouf.

### 1.17.0 — Météo hors ligne évolutive (nuages, pluie, brume)
- Le temps change tout seul, de façon cohérente avec le **lieu** (climat de Köppen : désert sec, tropiques avec saison des pluies, étés secs méditerranéens, hivers de dépressions…), la **saison** (hémisphère compris) et le **temps qui passe** (des perturbations traversent le monde en quelques jours). Logique pure : `src/core/weather.ts` (testée).
- Visible : **nuages** qui dérivent avec le vent et se grisent (ciel couvert = pas de soleil direct, pas d'étoiles), **pluie** (traînées devant la caméra), **brume** et brouillard (visibilité réduite, surtout au petit matin par temps calme).
- Le **vent** simulé est renforcé dans une perturbation et calmé sous un anticyclone. Le temps du lieu s'affiche dans les instruments du voilier.
- En ligne, la vraie météo la remplacera (1.19). Essai : `?debug` puis `__thy.weather({cloud:0.9, rain:0.6})`.

### 1.18.0 — Mer cohérente avec la météo
- La **houle** et le **clapot** dépendent du vent (loi de Pierson–Moskowitz) et des perturbations : une dépression lève une houle longue qui arrive et retombe lentement (environ 2 min 30 pour monter, 1 min 30 pour baisser). Logique pure : `src/core/sea.ts` (testée).
- Visible : **moutons** sur les crêtes quand la mer est forte, **eau translucide** (on devine le fond près du bord), **écume de rivage** où les vagues viennent mourir, **tangage et roulis** du bateau avec la houle (caméra comprise).
- Les instruments affichent l'état de mer (calme, belle, agitée, forte…). Essai : `?debug` puis `__thy.sea(3)` (hauteur significative en mètres).
- Pas encore : la mer ne freine pas encore la coque.

### 1.19.0 — Météo et houle réelles (option, Open-Meteo)
- **Réglages → Temps → « Météo et houle réelles du lieu (Internet) »**, **désactivée par défaut**. Tant qu'elle est coupée, rien n'est envoyé sur Internet : tout reste local.
- Activée : le jeu demande à [Open-Meteo.com](https://open-meteo.com) le vent à 10 m, les nuages, la pluie, la pression, la visibilité et la hauteur des vagues pour **ta position arrondie à 0,5° (≈ 55 km)** — jamais ta position exacte, sans cookie ni identifiant. Une requête au plus toutes les 15 minutes, ou quand tu changes de case.
- Le vent réel remplace le vent simulé (lissé sur ≈ 20 s, avec de petites rafales ajoutées) ; les nuages/pluie/brume suivent la mesure ; la pression donne la « perturbation » ; la houle suit la hauteur réelle des vagues (le clapot et les moutons suivent le vent). Les instruments affichent « météo réelle ».
- **Hors ligne ou en erreur** : le jeu garde (ou retrouve) la météo simulée, le dit une fois, et réessaie 5 minutes plus tard. Sur terre, l'API de mer ne donne pas de vagues : on garde la houle simulée.
- Limites connues : la **direction** des vagues réelles n'est pas utilisée (les vagues du jeu ont des directions fixes) ; c'est le temps **actuel** du lieu, indépendant de l'heure du jeu ; Open-Meteo est gratuit pour un usage non commercial.
- Logique pure et testée avec un faux serveur : `src/core/realWeather.ts`. Le seul fichier qui touche Internet : `src/net/openMeteo.ts`. Le service worker ne met jamais ces appels en cache (il ignore les autres sites).
- Données météo : Open-Meteo.com, licence CC BY 4.0.
- Essai sans réseau : `?debug` puis `__thy.real({wind:{speed:13,from:4.71},weather:{front:0.8,cloud:0.9,rain:0.5,fog:0.1,pressure:990},hs:3})` (et `__thy.real(null)` pour revenir au simulé).

### 1.20.0 — Courant et direction réelle de la houle
- Avec la météo réelle activée, la requête « mer » (la même, pas de requête de plus) rapporte aussi le **courant** (vitesse, direction VERS laquelle il coule) et la **direction DE laquelle viennent les vagues**.
- **Courant** : il emporte le bateau (sa position), sans changer sa vitesse dans l'eau, son vent apparent ni ses voiles. Les instruments affichent la **vitesse sur le fond** (courant compris) et la **route** quand un courant joue, et la ligne de météo indique « courant X nd ». Sans courant (option coupée, hors ligne, ou terre), rien ne change.
- **Direction de la houle** : toute la mer (rendu et physique du bateau, même formule) est tournée pour que la houle principale vienne de la direction mesurée. La mer ne tourne que pour un écart de plus de 15° (sinon elle « sauterait » à chaque mise à jour) ; la rotation est instantanée, la mer change d'aspect d'un coup.
- Limites : Open-Meteo calcule le courant à ≈ 8 km de résolution — **pas fiable près des côtes** (note de leur documentation) ; le courant est borné à ≈ 8 nœuds ; la vitesse de courant est lue en km/h (unité par défaut) et le sens des directions suit leur documentation, mais **n'a pas été vérifié sur le vrai réseau**.
- Essai : `__thy.real({..., waveFrom: 4.71, current:{x:1.2,z:0}})` (x = est, z = sud, en m/s).

## Droits / migrations
Sans objet : jeu local, sans compte ni serveur.

## Dépannage
- Écran de secours après 8 s : « Réinitialiser et recharger » (garde tes sauvegardes).
- Saccades : choisis le préréglage « Éco » dans Réglages.
- Le jeu ne se met pas à jour : menu → « À jour ? Recharger ». Si ça bloque, « Réinitialiser et recharger ».
- La souris ne se capture pas : clique dans la fenêtre du jeu ; Échap libère la souris.

### 1.21.0 — Pluie plus fine et gouttes sur l'écran
- **Gouttes sur la « lunette »** : quand il pleut, de petits « ploc » apparaissent sur l'écran (goutte qui s'écrase puis s'étale, reflet clair en bas, point brillant en haut, quelques minuscules éclaboussures) et s'effacent en 1 à 2 s ; les plus grosses coulent un peu. Plus il pleut, plus il y en a (28 au maximum). Rien sous la bruine très légère, rien en pause ou dans les menus, rien si ton appareil réduit les animations. Logique pure et testée : `src/core/lensDrops.ts` ; dessin : `src/render/lensDrops.ts` (couche 2D transparente, ne bloque ni souris ni toucher).
- **Pluie plus fine** : plus de gouttes (5 200), chacune plus discrète, longueurs et intensités variées, traînée qui se fond vers la queue.
- Essai : `?debug` puis `__thy.weather({cloud:0.9, rain:0.8})`.

### 1.22.0 — Son : ambiance synthétisée (vent, pluie, mer)
- Tout le son est **synthétisé par le navigateur** (Web Audio) : aucun fichier à télécharger, gratuit, hors ligne. Il démarre au premier clic ou appui sur une touche (règle des navigateurs), se coupe quand l'onglet est caché, et baisse dans les menus.
- Couches : **vent** (souffle dont le timbre ondule avec les rafales, ressenti en vent apparent à bord, sifflement dans le gréement quand il forcit), **pluie** (chuintement + corps grave + gouttes isolées « plic »), **houle** (clapotis qui respire au rythme des vagues, selon la hauteur réelle de la mer), **déferlement au rivage** (la vague monte, déferle, se retire ; plus fort près de l'eau et avec la mer forte), **eau le long de la coque** (selon la vitesse).
- **Réglages → Son → Volume** (0 = coupé). Logique pure et testée : `src/core/soundMix.ts` (niveaux selon le monde, proximité du rivage) ; moteur : `src/audio/ambient.ts` ; démarrage : `src/audio/audioSystem.ts`.
- Pas encore (prochaines versions) : oiseaux, insectes, grenouilles selon l'heure et le biome ; nappes de musique douces ; bruits du bateau (craquements, voiles) et pas sur le pont.
- Limite honnête : je ne peux pas **écouter** le résultat. Vérifié : niveaux cohérents, aucune valeur invalide, pas de saturation, volume 0 = silence. Le **rendu agréable** reste à juger par tes oreilles : dis-moi ce qui est trop fort, trop aigu ou trop répétitif.

### 1.23.0 — Son : vie sauvage selon l'heure, le biome et la météo
- **Oiseaux** : chœur à l'aube (plus fort le matin que le soir), chants plus rares en journée, plus nombreux en forêt ; ils se taisent sous la pluie forte, dans la tempête, sur l'eau, sur la neige et dans le froid. Trois sortes de chants (sifflement, trille, gazouillis), placés au hasard à gauche ou à droite avec un petit écho de clairière.
- **Goélands** près des côtes (de jour), quelques-uns seulement au large ; **grillons** les soirs et nuits chauds (plus rapides quand il fait plus chaud) ; **cigales** en pleine chaleur du jour dans les climats secs, méditerranéens et tropicaux ; **grenouilles** la nuit (ou sous la pluie) dans les climats humides et tièdes, plus près de l'eau ; **chouette** la nuit en forêt ; **vent dans les feuilles** selon le vent et le nombre d'arbres (plus grave dans les conifères).
- La **saison** compte : un soir d'été en Bretagne a ses grillons, un soir d'hiver non ; l'hémisphère sud est inversé. Rien à terre au-dessus de la limite des neiges ni dans le froid polaire.
- Logique pure et testée : `src/core/wildlife.ts` (qui chante, à quel rythme) ; les voix sont synthétisées dans `src/audio/ambient.ts`.
- Même limite qu'en 1.22 : je ne peux pas **écouter**. Vérifié : bonne espèce au bon moment (tests), aucune valeur invalide, pas de saturation. Le **rendu** (naturel ? agaçant ? répétitif ?) est à juger par tes oreilles : dis-moi quelles voix sonnent faux, trop fort ou trop souvent.

### 1.24.0 — La vraie Lune (phases, lever et coucher)
- La Lune n'est plus « toujours pleine et à l'opposé du soleil » : sa **position** et sa **phase** viennent de la **vraie date** (formules astronomiques simplifiées : ≈ 0,3° pour la position, quelques minutes pour les levers et couchers). L'année du jeu est l'année en cours ; en « Temps réel », c'est exactement le ciel d'aujourd'hui.
- Elle se **lève à l'est et se couche à l'ouest**, avec ≈ 50 minutes de retard par jour (certains jours n'ont pas de lever), haute en hiver pour une pleine lune, basse en été. Elle est cohérente avec les étoiles (même rotation du ciel).
- Le disque est une vraie **sphère éclairée par le soleil** : croissants, quartiers, gibbeuses, dont le côté éclairé regarde le soleil ; taches sombres (mers lunaires) et faible lueur cendrée sur la face cachée. On la voit aussi **pâle en plein jour** quand elle est levée.
- Sa **lumière** dépend de la phase (nuit de pleine lune bien plus claire qu'une nuit de nouvelle lune) et de sa hauteur (rien quand elle est couchée).
- **Réglages → Temps** affiche la phase du jour (nom, % éclairé, dans le ciel ou sous l'horizon).
- Vérifié contre des dates réelles : nouvelles et pleines lunes de janvier–février 2024 et de l'an 2000, quartiers, durée du cycle ; la nouvelle lune du 18 janvier 2026 sort bien à 0 %. Limites : le Soleil du jeu ignore l'équation du temps (± 15 min, comme avant) ; calendrier de 365 jours (le 31 décembre d'une année bissextile est décalé d'un jour) ; la parallaxe de la Lune (≈ 1°) n'est pas corrigée ; le disque est grossi ≈ 4× pour être visible.
- Essai : `?debug` puis `__thy.setDay(26)`, `__thy.setHours(19)` et `__thy.moon()` donne où regarder.

### 1.25.0 — Musique d'ambiance (nappes douces)
- Une **musique très discrète**, synthétisée dans le jeu (aucun fichier) : quelques accords tenus (4 à 8 par « moment »), parfois une note claire qui tinte avec un long écho, puis **un long silence** (1 à 3 minutes). Pas de mélodie ni de rythme : elle accompagne sans prendre la place du vent et de la mer.
- Elle suit le monde : **gamme** selon le moment (aube lumineuse, jour franc, soir chaud, nuit sombre, ciel gris plus sobre), **timbre** plus clair en plein soleil et plus sourd la nuit ou dans la brume, **tonalité** stable plusieurs heures (elle ne change jamais au milieu d'une nappe).
- Elle **se tait** dans la tempête (vent > 16 m/s ou pluie très forte), baisse quand le vent monte ou qu'il pleut, et s'arrête si la souris n'est pas capturée (menus).
- Réglages → Son : curseur **Musique** (50 % par défaut ; 0 = coupée), en plus du volume général.
- Logique pure et testée : `src/core/music.ts` (humeur, gammes, accords, déroulement jouer / se taire) ; voix et écho dans `src/audio/music.ts`.
- Même limite qu'avant : je ne peux pas **écouter**. Vérifié : notes dans la gamme, bons silences, niveau doux (≈ 0,015 efficace, crête ≈ 0,1), aucune valeur invalide. Le côté agréable est à juger par tes oreilles. Essai : `?debug` puis `__thy.musicTest('major')`.

### 1.26.0 — Bruits du bateau (voile, craquements, pas)
- **Voile qui claque** : quand une voile faseye (écoute trop choquée), elle claque par coups secs rapprochés (1 à 3), plus souvent et plus fort quand le vent monte. Rien si les voiles sont affalées, bien réglées ou sans vent. Le message « borde (S) » devient donc aussi un signal sonore.
- **Craquements** du bois et des cordages : très rares par mer d'huile, plus fréquents et plus appuyés par houle, quand le bateau roule, gîte ou file vite.
- **Pas sur le pont** quand tu marches à bord : cadence réelle selon ta vitesse (un pas = 0,75 m), pied gauche puis droit, « toc » sourd de pont en bois ; sous la pluie le pont est mouillé (petit chuintement en plus). Rien à la barre ni arrêté, ni quand tu butes contre un obstacle.
- Tout est silencieux hors du bateau.
- Logique pure et testée : `src/core/boatSound.ts` ; voix dans `src/audio/ambient.ts`. Essai : `__thy.audioTest(over, life, boat)` (?debug).
- Même limite : je ne peux pas **écouter**. Vérifié : bons déclenchements (tests), niveaux sains (efficace ≈ 0,01–0.02, crête ≤ 0,15), aucune valeur invalide. Dis-moi si les claquements, craquements ou pas sonnent faux, trop forts ou trop fréquents.

### 1.27.0 — Arbres plus beaux, troncs solides, accroupi
- **Arbres refaits, dans l'esprit de Wurm** : troncs épais, évasés au pied, légèrement tordus et rayés comme de l'écorce ; **feuillus** à grosses branches et touffes de feuillage bosselées (plusieurs nuances de vert, dessous sombre, dessus ensoleillé), quelques-uns à **écorce claire de bouleau** ; **sapins** à six étages aux branches retombantes et irrégulières ; **acacias** en fourche avec des étages plats de feuillage.
- Les arbres proches sont détaillés ; ceux de loin gardent une forme simplifiée (même coût qu'avant à l'horizon).
- **On ne traverse plus les arbres** : chaque tronc est un obstacle rond (rayon proportionnel à sa taille) ; on glisse autour au lieu de s'arrêter net. Même placement que le dessin : ce qu'on voit est ce qu'on heurte. Pas de collision en vol libre ni à bord.
- **Accroupi** : touche **C** (tenue) à pied : le regard descend (0,95 m) et on avance à pas lents (1,6 m/s). En vol, C descend toujours ; à bord, C larguait déjà un ris.
- Logique pure et testée : `src/core/treeCollide.ts` (collision, mémoire des tuiles), `src/core/trees.ts` (formes, `trunkRadius`), `src/core/movement.ts` (accroupi).
- Limites : pas d'ombre propre ni de feuilles individuelles (maillage à couleurs de sommets, sans texture) ; on ne se heurte pas aux branches, seulement aux troncs ; les arbres lointains (tuiles moyennes) ne sont pas solides, mais on ne les atteint qu'en s'approchant, donc ils deviennent détaillés et solides avant.

### 1.27.1 — Plus de découpe des troncs de près
- Quand on s'approchait d'un tronc, on voyait « dedans » : le plan de coupe proche de la caméra (0,5 m) découpait l'écorce, alors que la collision t'arrêtait à 0,35 m de la surface. Corrigé : le plan de coupe passe à 0,3 m et le joueur est arrêté à 0,6 m du centre + rayon du tronc (`PLAYER_RADIUS`, doit rester plus grand que le plan de coupe `near` de `render/scene.ts`).
- Effet de bord : un peu moins de précision de profondeur au loin (négligeable), et un peu plus d'espace entre toi et un tronc.

### 1.28.0 — Mains, boussole fonctionnelle, 3ᵉ personne (préparée)
- **Deux bras avec leurs mains**, construits doigt par doigt (paume, quatre doigts à trois phalanges, pouce, ongles, poignet) et vêtus d'un manteau vert. Les bras sont posés par cinématique inverse (épaule → coude → poignet) : les épaules suivent le corps, les mains suivent le regard avec un léger retard, se balancent à la marche et respirent.
- **La main gauche tient une boussole fonctionnelle** : la rose tourne sous une vitre, le nord est vrai (le haut du cadran = là où tu regardes, trait rouge de visée). Elle a l'inertie d'une vraie rose (elle dépasse un peu, puis se pose ; la marche la secoue légèrement). Elle marche aussi à bord et en vol. Repères lumineux verts sur le N, les points cardinaux et l'aiguille pour la nuit. **G (tenue)** la lève devant les yeux pour la lire.
- **Troisième personne préparée** : **T** bascule entre la vue d'yeux et la vue de dos (caméra à 3,4 m derrière l'épaule, jamais sous le sol, fondu en douceur). Le corps est **provisoire** (formes simples) ; la structure est prête pour un vrai personnage plus tard. Pas disponible à bord pour l'instant.
- Réglages → Affichage : case **Mains et boussole** (pour les cacher).
- Logique pure et testée : `core/compass.ts` (cap, rose à inertie, noms des directions), `core/arm.ts` (bras à deux os), `core/handPose.ts` (poses des doigts), `core/cameraRig.ts` (caméra 3ᵉ personne). Dessin : `render/hand.ts`, `render/compassModel.ts`, `render/avatar.ts`.
- Limites : la boussole indique le **nord géographique** (pas de déclinaison magnétique) ; les mains sont modélisées sans texture (peau unie, sans plis) ; le corps de la 3ᵉ personne est un mannequin simple (jambes qui balancent, pas de pose accroupie ni de bras animés au-delà de la boussole) ; à bord et en vol libre le corps ne suit pas le sol ou le pont.
- Essai : `?debug` puis `__thy.compass()` (cap et angle de la rose), `__thy.view('third')`.

## 1.29 — Constructions qui restent + version du monde

- **Le monde est calculé, pas stocké** : même graine + même code = même Lannion à chaque visite, où que tu sois allé entre-temps.
- **Tes modifications sont enregistrées à part** (IndexedDB, sur cet ordinateur) et posées par-dessus le monde calculé. Pour l'instant une seule : le **cairn** (touche **K** pour en poser un à 1,6 m devant toi sur la terre ferme, **Maj+K** pour retirer le plus proche à moins de 3 m). Plus tard : maison, objets…
- **Numéro de version du monde** (`WORLD_VERSION` dans `src/core/worldVersion.ts`, distinct du numéro du jeu) : on ne le monte que si une évolution du générateur déplace ou transforme des choses déjà visitées. Chaque sauvegarde et chaque construction note le sien. Une sauvegarde d'un jeu plus récent est en lecture seule (rien n'est écrasé).
- Navigation privée / IndexedDB bloqué : le jeu marche, mais les constructions disparaissent au rechargement (message affiché).
- Limite : tout reste sur CET appareil et CE navigateur (pas de synchronisation entre PC et téléphone). Vider les données du site efface les constructions.

## 1.30 — Les villes du monde (villages, panneaux, carte)

- **Les vraies villes de 5 000 habitants et plus** (≈ 49 000) ont un village à leur place : `src/data/cities.bin` (1,4 Mo), fabriqué par `scripts/build-cities.mjs` (**ne pas le modifier à la main** ; origine et licence **GeoNames, CC BY 4.0** dans `src/data/CITIES-LICENSE.txt`, à garder aussi dans l'aide du jeu).
- **Taille selon la population** : de 10 maisons (5 000 hab.) à 160 maisons (très grandes villes, plafonnées : Paris ou Tokyo restent jouables). Rue principale le long des courbes de niveau, rues parallèles et transversales pour les villes moyennes et grandes. Aucune maison sur une pente trop forte, sur une plage ou sur une autre maison.
- **Recalage** : le relief du jeu est flou ; ~5 % des villes tombent en mer. Elles sont déplacées vers la terre ferme la plus proche (jusqu'à 8 km, sinon ignorées).
- **Style des maisons selon le climat réel** (Köppen, `src/core/villageStyle.ts`) : atlantique (granit, ardoise : Bretagne), méditerranéen (ocre, tuiles), continental (bois, toits raides), aride (briques de terre, toits plats), tropical (toits à quatre pentes, chaume), polaire. Tous les villages d'un même climat se ressemblent encore : le style par pays et par région se raffinera plus tard.
- **Panneaux** avec le vrai nom, aux deux bouts de la rue principale, tournés vers celui qui arrive (texte dessiné sur un canevas, aucun HTML).
- **Pas d'arbres dans les villages** (même calcul dans les workers et pour la collision) ; **on ne traverse pas les murs** (collision rectangle tourné) ; les maisons ne sont pas posées sur un cairn que tu as construit (et un cairn ne se pose pas dans une maison).
- **Carte (M)** : les villes s'affichent en points (plus on zoome, plus on voit de petites villes), les noms apparaissent à fort zoom ; un clic près d'une ville la choisit et « Y aller » t'amène dans son village.
- Le village est **déterministe** (même ville → même plan à chaque fois) et se calcule à la demande, sans rien enregistrer. Distances réelles : Lannion–Paris = 425 km à vol d'oiseau.
- Limites connues : pas d'intérieur (maisons pleines, portes dessinées), pas de rues dessinées au sol, pas d'église ni de bâtiments spéciaux, pas de terrain aplani sous les maisons (fondations enterrées sur 2,4 m de pente au plus), un seul style par grande famille de climat.

## 1.31 — Panneaux au centre, style médiéval, carte à fort zoom

- **Panneaux au centre du village** : un poteau au milieu de la rue principale, sur une place dégagée de maisons (rayon 6 m), avec quatre planches (deux le long de la rue, deux en travers, sur deux hauteurs) : on lit le nom depuis toutes les rues. Les planches sont devant le poteau (il ne cache pas le texte). Choisir une ville sur la carte t'amène sur la place, face au panneau.
- **Style médiéval** (`villageStyle.ts`, `villageMesh.ts`) : colombage (poutres sombres, croix de saint André) sur 60 à 75 % des maisons en climat océanique ou continental, étages en surplomb (0,4 m), rez-de-chaussée en pierre, toits plus raides, maisons jusqu'à 3 étages, légères irrégularités d'alignement. Méditerranée, désert, tropiques et pôles gardent leur style propre, un peu plus ancien. Pas d'église ni de château encore.
- **Carte** : zoom jusqu'à 12 000 pixels par degré (≈ 9 m par pixel) ; à partir de ≈ 1 km par pixel, la carte dessine le **vrai terrain du jeu** (côtes et altitudes telles que tu les verras), calculé par petits morceaux (rien ne fige). Les coordonnées affichées gagnent des décimales avec le zoom. Si le point choisi est à terre dans le jeu, on arrive **exactement dessus** (plus de recalage sur la grille floue) ; en mer, on est posé sur la côte la plus proche.
- Limites : la couche de détail est un aplat de couleurs (pas d'arbres, ni de maisons) ; le village ne bouge pas en fonction de ce que tu construis, mais une maison n'est jamais posée sur un cairn.

## 1.32 — Chemins de terre entre les villes

- Chaque ville est reliée à ses voisines par un **chemin de terre** (jusqu'à 35 km). Deux villes sont reliées si aucune troisième ville n'est plus proche des deux : des liaisons courtes, sans croisement inutile (`core/roads.ts`, `RoadSystem`). Exemple : Lannion ↔ Perros-Guirec, Guingamp, Saint-Martin-des-Champs.
- Le tracé suit le relief (recherche A* : pentes douces, jamais dans l'eau, ni au-dessus de 2 300 m), puis est lissé. Il est identique à chaque visite et dans les deux sens.
- Le chemin est **peint sur le sol** (couleur de terre, 4,4 m de large), les **arbres s'écartent** de ses bords, et les **rues des villages** sont aussi en terre.
- Ce ne sont pas les vrais tracés du monde (pas de données OpenStreetMap) : ce sont de vraies liaisons entre de vraies villes.
- Limites : pas de pont (un chemin ne traverse jamais l'eau, il contourne ou n'existe pas), pas de chemin vers une ville à plus de 35 km, une seule largeur.

## 1.33 — Rivières et lacs (hydrographie réaliste, étape 1)

- Des **rivières** et des **lacs** sont calculés à partir du relief du jeu : l'eau s'écoule de chaque point vers son voisin le plus bas jusqu'à la mer, les cuvettes se remplissent en lacs jusqu'à leur col puis débordent (`core/hydro.ts`).
- Une rivière apparaît quand environ 1 km² de terrain s'y déverse ; elle s'élargit vers l'aval (3 à 28 m). Dans les climats secs (désert) il faut un bassin 8 fois plus grand, donc peu de rivières.
- Le **lit est creusé** dans le sol (`Terrain.heightAt` en tient compte partout : marche, arbres, maisons) et l'**eau est dessinée** dans les tuiles (carrés plats, couleur selon la profondeur).
- **Marche** : on traverse à gué une eau de 1,2 m au plus ; au-delà (lacs, grandes rivières) on ne marche plus. Les arbres s'écartent de l'eau et de ses rives, les maisons aussi.
- Ce ne sont pas les vraies rivières : elles sont plausibles et cohérentes avec la côte et le relief du jeu. Les vrais grands fleuves viendront ensuite (étape A).
- Limites actuelles : pas encore d'eau animée ni de reflets, pas de ponts (les chemins de terre traversent les rivières « à gué » même si elles sont profondes), pas de bateau sur les rivières, les lacs sont rares, la carte n'affiche pas l'eau douce.
- Calcul par blocs de 8 km (60 à 120 ms chacun), préparés à l'avance autour du joueur.

## 1.34 — Eau animée et reflets

- La surface des rivières et des lacs est un maillage à part avec son propre matériau (`render/freshWater.ts`), animé : des **rides** qui suivent le courant de la rivière (dans un lac, une légère brise les pousse).
- La surface **reflète le ciel** (plus on regarde rasant, plus elle reflète), le **soleil scintille** sur les rides, l'eau est **transparente** près de la rive (on voit le fond) et **opaque** en profondeur, avec une fine bande claire le long de la rive. Elle s'assombrit la nuit et se fond dans la brume.
- Les rides se raccordent d'une tuile à l'autre (période de 4 096 m) et le courant descend la pente de la rivière.
- Limites : le reflet est celui du ciel, pas des arbres ni des collines ; pas de bruit d'eau ni de sensation de courant sur le joueur ; l'eau n'est pas encore animée sur la carte.

## 1.35 — Gués aménagés sur les chemins

- Là où un chemin de terre traverse une rivière ou un lac, le fond est **remonté** pour former un **gué** : l'eau n'y dépasse jamais 0,4 m, avec une pente douce de 2,5 m de chaque côté (`FORD_DEPTH`, `FORD_MARGIN` dans `core/hydro.ts`). Le fond du gué prend la couleur de la terre du chemin, l'eau coule par-dessus.
- Tous les chemins entre villes sont donc **franchissables à pied** (testé sur les trois chemins de Lannion).
- Le reste de la rivière ne change pas, et les villes dont les rues croisent l'eau ne sont pas concernées pour l'instant.
- Pas de pont visible : un gué convient aux rivières de 3 à 28 m ; de vrais ponts (planches, pierre) viendront plus tard si tu en veux.

## 1.36 — Ponts de bois sur les grandes rivières

- Quand un chemin de terre croise une rivière **large d'au moins 9 m** (`BRIDGE_MIN_W`), un **pont de bois** l'enjambe : tablier de 4 m de large à 1,1 m au-dessus de l'eau, rampes qui rejoignent le sol, garde-corps avec poteaux, pieux dans l'eau (`core/bridgeMesh.ts`). Les rivières plus étroites gardent leur gué (1.35).
- On marche sur le tablier (le terrain répond « tablier » à `heightAt`, « sol » à `bedHeightAt`) ; sous le pont, le lit reste profond (pas de gué).
- Les ponts sont **rares** : les rivières de Bretagne sont petites, on en trouve surtout sur de plus grands cours d'eau. Exemple pour tester : route entre Spolète et Foligno (Italie, x ≈ 1 318 636, z ≈ 649 836 en `?debug`).
- Limites : les rues de village n'ont pas de pont ; pas encore de pont de pierre ; les grands fleuves réels (Rhin, Loire…) ne sont pas dans le jeu (rivières plausibles, pas réelles).

## 1.37 — Bruits de l'eau douce

- Près d'une rivière, d'un ruisseau ou d'un lac, tu **entends** l'eau : un **gargouillis** aigu pour l'eau vive (plus aigu quand la pente est forte), un **grondement** grave pour les grosses rivières, un **clapotis** lent pour les lacs et l'eau calme. Le son baisse avec la distance (audible à 45 m au plus) et la pluie le couvre un peu.
- Tout est synthétisé (aucun fichier son), comme le reste (`core/waterSound.ts`, pur et testé ; `audio/ambient.ts` joue les couches). Le réglage de volume général s'applique.
- Rien de nouveau dans les Réglages. Non testé à l'oreille (mesuré hors ligne : niveaux raisonnables, aucune valeur invalide).

## 1.38 — Flore au sol (monde peuplé, étape 1)

- De près (à moins de 160 m), le sol se couvre de **plantes** : touffes d'herbe (en plaques hautes ou rases), fleurs (blanches, jaunes, violettes, rouges, bleues : une couleur par prairie), fougères sous les arbres, bruyère sur les landes, buissons en lisière, rochers (plus nombreux en altitude), et **roseaux** sur les rives des rivières et lacs.
- Elles suivent le climat : presque rien dans le désert (des rochers), rien sur la plage ni dans la neige, ni dans les villages et sur les chemins. Même graine → mêmes plantes (`core/flora.ts`, pur et testé).
- Les plantes ne gênent pas la marche (on passe au travers). De loin, elles disparaissent (comme les détails des arbres). Pas encore de saisons.
- Coût : environ +25 % de triangles autour de toi ; non mesuré sur une vraie carte graphique.

## 1.39 — Les saisons

- Les **arbres feuillus** (chênes, bouleaux…) ont des feuilles vert vif au printemps, bien vertes l'été, puis **roussies** (jaune, orange, rouge, selon la touffe) à l'automne ; elles **tombent touffe par touffe** en octobre-novembre et les branches restent **nues** l'hiver. Les **conifères** et les acacias gardent leurs feuilles toute l'année.
- Les **fleurs** éclosent d'avril à septembre et disparaissent l'hiver ; l'**herbe** et la bruyère jaunissent l'été puis brunissent ; les **fougères** rousissent et se couchent l'hiver ; les **roseaux** dorent puis sèchent ; les buissons perdent leurs feuilles comme les feuillus. Les ombres suivent : plus d'ombre de feuillage en hiver.
- Les saisons dépendent du **jour de l'année** et de la **latitude** : inversées dans l'hémisphère sud, presque absentes sous les tropiques (`core/season.ts`, pur et testé). Pour essayer vite : `__thy.setDay(jour)` avec `?debug` (20 = hiver, 115 = printemps, 200 = été, 290 = automne).
- Aucun maillage n'est refait quand la saison change : chaque sommet porte une « classe de saison » et le shader du terrain cache ou colore (`render/seasonShader.ts`).
- Pas encore : le sol (l'herbe du terrain reste verte), la neige, les climats secs ou à saison des pluies (seule la latitude compte), les arbres qui fleurissent.

## 1.40 — La neige

- Le jeu a maintenant une **température de l'air** (`core/temperature.ts`, pur et testé) : elle dépend de la latitude, de la saison (inversée au sud), de l'heure (fraîche la nuit, surtout par ciel dégagé), de l'**altitude** (−6,5 °C par 1 000 m) et du temps (une perturbation refroidit un peu). Elle s'affiche dans le bandeau météo du bateau.
- Quand il **tombe de l'eau et qu'il gèle** (autour de 0 °C), la pluie devient **neige** : de vrais flocons qui se balancent et dérivent avec le vent (`render/snow.ts`), plus de traînées de pluie, plus de gouttes sur l'écran, plus de bruit de pluie.
- Le **sol blanchit** par plaques puis entièrement : les faces tournées vers le ciel (sol, dessus des branches de conifères, buissons, herbe) deviennent blanches, les pentes raides gardent leur couleur. Le shader du terrain fait tout (`SNOW_BODY` dans `render/scene.ts`), sans refaire de maillage.
- La neige **fond** quand il fait plus doux (plus vite à 6 °C qu'à 2 °C), tient par grand froid, et disparaît d'un coup si tu te téléportes dans un lieu chaud (au-dessus de ~10 °C elle ne peut pas exister).
- À Lannion, la neige est rare (hiver doux), comme dans la vraie Bretagne ; elle est fréquente en montagne et vers les pôles. Pour essayer vite avec `?debug` : `__thy.weather({cloud:0.9, rain:0.8})`, `__thy.temperature(-4)`, `__thy.snow(1)` (impose la neige au sol), `__thy.temperature(null)` rend la température calculée.
- Pas encore : la neige est la même partout autour de toi (une seule épaisseur « locale », pas une carte), les arbres n'ont pas de neige qui glisse, pas de lacs gelés, pas de bruit de pas dans la neige, le froid n'a pas encore d'effet sur le joueur.

## 1.40.1 — Rochers infranchissables, arbres plus hauts

- Les **rochers** arrêtent le joueur comme les troncs : on glisse autour (`core/rockCollide.ts`, même placement que le dessin).
- Les **arbres** sont 35 % plus grands (`TREE_GROWTH` dans `core/trees.ts`) ; le tronc grossit avec, donc la collision suit.

## 1.40.2 — Petits rochers franchissables

- Un rocher de moins de **40 cm** de haut (taille < 0,77) s'enjambe ; les plus hauts bloquent toujours (`ROCK_STEP_SIZE` dans `core/rockCollide.ts`).
- Garde-fou testé : même avec les arbres plus grands, la caméra reste à plus de 0,3 m de l'écorce (`trunkClearance.test.ts`).

## 1.41.0 — Des arbres tous différents

- Chaque arbre a sa **hauteur** (0,8 à 1,3 ×) et la **largeur de sa cime** (0,82 à 1,2 ×) : plus de forêt de clones. Le bouleau est plus élancé.
- Un résineux sur trois est un **pin** (long tronc nu, petite cime en haut), les autres des épicéas étagés.
- **Âges** : environ 12 % de jeunes pousses (moitié moins grandes), quelques très vieux arbres (+25 %).
- **La forêt vit et meurt** : environ 3,5 % d'arbres **morts sur pied** (tronc gris, branches nues cassées), 2 % de **souches**, 1,5 % de **troncs tombés** au sol (on les enjambe, on ne les traverse pas : ils ne bloquent pas ; souches et arbres morts bloquent comme un tronc).
- Tout reste déterministe (même graine, mêmes arbres). Champ `Tree.form` (`core/trees.ts`) ; tests dans `treeVariety.test.ts`.
- Pas encore : les arbres ne grandissent ni ne meurent avec le temps (ce sera le rôle de la simulation du monde vivant), pas de troncs creux, pas de champignons ni de lierre.

## 1.42 — La faune visible (monde peuplé, étape 2)

- **Oiseaux chanteurs** (surtout en forêt, le jour, pas sous la pluie), **mouettes** (près de la côte et des grands plans d'eau), **rapaces** qui planent très haut, **papillons** (prairies, journées douces), **libellules** (près de l'eau, l'été), **lapins** (prairies, surtout à l'aube et au crépuscule, ils s'écartent quand tu approches), **cerfs** (forêts, aube et crépuscule, ils se tiennent à une quarantaine de mètres), **moutons** et **vaches** (pâturages autour des villages, plus calmes la nuit).
- **Aucun état à simuler** : chaque bête est une fonction du lieu et de l'heure (`core/fauna.ts`, pur et testé). Même endroit + même heure = mêmes bêtes ; le monde « vit » donc sans calcul pendant ton absence. Les bêtes sortent selon l'heure, la température (pas de papillons sous 12 °C), la pluie et la neige.
- Dessin en **instances** (une seule demande à la carte graphique par espèce, `render/fauna.ts`), modèles simples (boîtes et ailes) ; les battements d'ailes sont calculés dans le shader. Rien n'est envoyé en grande coordonnée (origine flottante).
- Pas encore : pas de bruit d'animaux (chants, bêlements), pas d'animaux marins, les bêtes ne se mangent ni ne se reproduisent pas, pas de pattes animées (elles glissent en sautillant), pas d'option pour les désactiver (à ajouter si la fluidité en souffre sur ton téléphone).
- Debug (`?debug`) : `__thy.fauna()` donne le nombre de bêtes par espèce et les 40 plus proches.

## 1.43 — La voix des animaux

- Les animaux que tu vois **crient vraiment** (`core/faunaSound.ts`, pur et testé) : oiseaux chanteurs, mouettes, rapaces (long cri plaintif), **moutons** (bêlement tremblant), **vaches** (meuglement grave), **cerfs** (aboiement quand ils s'alarment et fuient), **lapins** (coups de patte sur le sol quand ils détalent). Papillons et libellules restent silencieux.
- Chaque cri vient **d'une bête précise** : un mouton à ta gauche bêle à gauche, un cri lointain est plus faible et plus sourd (filtre), tout près le son est centré. Tourne la tête, le côté change. Le vent fort et la pluie couvrent les voix.
- Les chœurs d'oiseaux de fond de 1.22 (aube, forêt) restent : ce sont deux couches qui s'ajoutent.
- Tout est synthétisé (aucun fichier son). Essai hors ligne avec `?debug` : `__thy.audioTest({ voice: 'cow' })` (aussi `sheep`, `deer`, `rabbit`, `songbird`, `gull`, `raptor`) mesure le niveau sans haut-parleur.
- Pas encore : pas de bruit de pas des animaux, pas de cris de papillons ni d'insectes (les grillons du fond existent depuis 1.22), les sons ne sont pas réverbérés selon la forêt.

## 1.43.1 — Tests plus patients sur GitHub

- Le test des gués (`roads.test.ts`) dépassait parfois 5 s sur les machines de GitHub et faisait échouer la publication. La limite passe à 30 s pour tous les tests (`testTimeout` dans `vite.config`). Aucun changement dans le jeu.

## 1.44 — Textures procédurales

- Le sol, les troncs, les rochers et les falaises ont maintenant du **grain** (`core/surfaceTexture.ts` pour les réglages, `render/surfaceTexture.ts` pour le shader) : aucune image à charger, tout est calculé.
- **Sol** : plaques de teinte chaude ou froide, moucheture, et petits cailloux sombres et clairs visibles seulement de près.
- **Parois** (troncs, rochers, falaises) : sillons d'écorce verticaux et strates horizontales de roche. De loin, le détail s'efface pour ne pas scintiller.
- Les plantes (feuillage, herbe, fleurs, fougères) gardent leur couleur : leur texture reste celle des saisons.
- Pas de nouveau réglage : si ça ralentit, dis-le-moi et j'ajoute un interrupteur.
- Limites : un tronc et un rocher ont la même texture de paroi (le shader ne sait pas les distinguer) ; je n'ai pas vu le rendu sur un vrai GPU ni sur téléphone.

## 1.45 — Temps réel, horloge unique, export et import (étape 1 de la feuille de route)

- **Le jeu est toujours en temps réel.** Les réglages « Temps réel », « Les jours passent », date, heure et « Durée d'une journée » n'existent plus : l'heure solaire et la date sont celles de la vraie horloge, au lieu où tu te trouves (nuit à Lannion pendant qu'il fait jour à Sydney). Les réglages restent lisibles dans Réglages → Temps (heure et date en lecture seule).
- **Une seule horloge** : `core/worldClock.ts` (`worldClock.now()`, `.solar(lon)`). Plus aucun autre fichier ne lit l'heure de l'ordinateur ; le test `noRawClock.test.ts` casse si quelqu'un écrit `Date.now()` ou `new Date()` ailleurs (seule exception : `pwa/install.ts`, rappel d'installation). Les chronomètres d'image (`performance.now()`) ne sont pas une heure : permis.
- **Avance rapide pour les tests** : seulement avec `?debug` (`__thy.setHours(h)`, `setDay(d)`, `advance(ms)`, `resetClock()`, `clock()`). Elle décale l'horloge du monde ; rien dans le jeu normal n'y touche.
- **La sauvegarde ne contient plus l'heure ni la date de jeu** (inutiles en temps réel) mais `savedAt` : l'instant où tu as quitté, pour le futur « journal de bord au retour ». Les anciennes sauvegardes se lisent toujours (la position est gardée).
- **Chaque construction a un auteur** (`author`, « moi » ici ; les anciennes constructions reçoivent « moi »). Prépare le partage avec les enfants (étape 9).
- **Exporter / importer** (Réglages → Sauvegarde) : « Exporter ma partie » télécharge `thyhorizon-AAAA-MM-JJ.json` (position + constructions + versions). « Importer une partie… » vérifie tout le fichier (format, graine du monde, entrées abîmées ignorées et comptées), demande confirmation, **remplace** la partie actuelle puis recharge. Un fichier d'un monde plus récent s'ouvre en lecture seule ; un fichier d'une autre graine ou d'un format plus récent est refusé avec une phrase qui dit quoi faire.
- Vérifié : 703 tests dont l'aller-retour complet « cairn posé, exporté, navigateur vide, importé, retrouvé » ; en navigateur de test, export réel puis import réel dans un navigateur vierge (la construction revient, affichée) ; fenêtre Réglages à 360 px sans débordement.
- Pas vérifié : sur téléphone (le téléchargement de fichier y passe par un dialogue du navigateur) ; en vrai avec ton horloge sur plusieurs jours.

## 1.46 — Planter et cultiver (étape 2 de la feuille de route)

- **Quatre plantes** : carotte (adulte en 4 jours), tournesol (14 jours), noisetier (60 jours), chêne (365 jours). Durées « plus rapides » que la vraie vie, choisies par toi.
- **Gestes** : <kbd>P</kbd> plante devant toi (1,6 m), <kbd>1</kbd> à <kbd>4</kbd> ou la molette changent d'espèce, <kbd>O</kbd> observe la plus proche (âge, stade, taille), <kbd>Maj</kbd>+<kbd>P</kbd> arrache la plus proche (à moins de 3 m).
- **La taille se calcule à partir de la date de plantation** (`core/plants.ts`, `growth`, `plantHeight`) : rien n'est stocké de la taille. Les plantes poussent donc même quand le jeu est fermé, avec la seule horloge du monde.
- **Où planter** : à pied, sur la terre ferme (pas dans l'eau, pas dans une maison, pas sur un arbre ou un rocher), avec un écart entre plants selon l'espèce (de 0,4 m à 3 m). Maximum 5 000 plantes. Les plantes sont des constructions : elles sont sauvegardées, exportées et importées avec le reste, et réservent leur place dans les villages comme un cairn.
- Pas de `WORLD_VERSION` : les plantes sont posées par-dessus le monde, elles ne le déplacent pas.
- Vérifié : tests (`plants.test.ts`, `worldEdits.test.ts`) ; en navigateur de test avec l'avance rapide, le texte et la taille suivent le temps (2 jours : carotte 50 %, 30 jours : tournesol et carotte adultes, 400 jours : chêne de 8 m) ; doublon refusé ; un arbre à la place refuse le noisetier avec un message ; aucune erreur dans la console.
- Pas encore : récolte et inventaire (étape 3), saisons sur ces plantes, collision sur les plantes, geste tactile. Pas vérifié : sur téléphone, ni la fluidité avec des milliers de plantes.

## 1.47 — La console (touche / ou ²)

- **Une console dans le jeu**, sans `?debug` : <kbd>/</kbd> ou <kbd>²</kbd> l'ouvre (ligne de saisie en haut de l'écran, le monde reste visible), <kbd>Entrée</kbd> exécute, <kbd>↑</kbd>/<kbd>↓</kbd> rappellent les commandes précédentes, <kbd>Tab</kbd> complète le nom, <kbd>Échap</kbd> (ou ² sur une ligne vide) ferme et reprend la partie. Au clavier seulement (pas sur téléphone).
- **Commandes** (accents et majuscules sans importance) : `aide`, `avance 30j` (s, min, h, j, sem, mois, an ; négatif = recule ; cumulable : `avance 1j 12h`), `heure 14:30`, `jour 200`, `reel` (heure réelle), `horloge`, `tp sahara` ou `tp 48.7 -3.4`, `vol`, `plante chene`, `plantes`, `meteo pluie` (clair, nuageux, pluie, averse, brouillard, auto), `temperature -5` (ou auto), `neige 0,5`, `position`.
- **Attention au temps décalé** : `avance`, `heure` et `jour` décalent l'horloge du monde, ce décalage disparaît au rechargement. Une plante posée pendant un décalage garde sa date décalée (elle aurait l'air « pas encore plantée » après rechargement). `reel` revient à l'heure réelle ; l'horloge dit « décalé de … » quand c'est le cas.
- Le code : `core/console.ts` (pur, testé : lit une ligne et rend une commande typée ou une phrase d'erreur), `ui/gameConsole.ts` (la ligne et le journal), `Game.runConsole` (exécute). `?debug` reste pour les essais automatiques.
- `donner` (objets) a été ajouté en 1.49 avec l'inventaire.
- Vérifié : 19 tests de lecture des commandes ; en navigateur sans `?debug`, ouverture par ² et /, chaque commande répond (avance de 30 jours, heure, téléportation au Sahara, chêne planté, météo, neige, position), Tab, Échap ; fenêtre à 360 px sans débordement ; aucune erreur. Pas vérifié : avec un vrai clavier AZERTY (j'ai simulé les touches), ni sur téléphone.

## 1.48 — Motte de terre et graine dans la main

- **Une petite motte de terre** reste à l'endroit où tu as planté (`render/editObjects.ts`, `buildPlanted`) : tu repères la plantation avant que ça pousse. Son rayon dépend de l'espèce (`PLANTS[...].mound`, de 20 cm pour la carotte à 42 cm pour le chêne, toujours moins que la moitié de l'écart minimum entre deux plants). Elle ne grandit pas : seule la plante au-dessus grandit. Elle ne bloque pas le passage (comme la plante).
- **La main droite porte la graine choisie**, paume vers le haut, quand tu es à pied : une petite carotte, des graines rayées de tournesol, des noisettes, des glands (`render/heldItem.ts`, un peu plus gros que nature pour rester lisibles). La molette ou 1 à 4 changent l'objet tenu. À bord ou en vol, la main reste détendue et vide. Le passage détendue / paume en l'air est adouci (`HOLD_SEED` dans `core/handPose.ts`).
- Vérifié : 741 tests (dont celui des mottes et de la pose) ; captures en navigateur : motte de carotte et de chêne visibles au sol, glands et carotte dans la main droite, aucune erreur. Pas vérifié : la graine de tournesol vue de près (elle est petite : ~1,5 cm, grossie ×1,8), le rendu sur téléphone.
- Pas encore : la motte ne disparaît pas quand la plante est adulte (voulu : repère permanent), et l'objet tenu ne s'anime pas au moment de planter.

## 1.49 — Abattre, souche, rondins (étape 3a de la feuille de route)

Inspiré de Wurm : le bois se gagne par des gestes répétés, les gros arbres donnent plus, les rondins sont lourds, on ne porte pas tout.
- **F (maintenue)** : la hache passe dans la main droite et frappe l'arbre en face (jusqu'à 2,6 m). Une jauge en bas d'écran montre l'avancement ; relâcher met le travail en pause, il reprend où il en était. Durée : `3 + 4 × taille` secondes (`core/forestry.ts`). L'arbre ne tombe pas tout seul : quand la jauge est pleine, la **souche** reste et un **tronc couché** apparaît.
- **F maintenue sur le tronc couché** le débite en **rondins** (1 à 5 selon la taille de l'arbre, 1,7 m chacun).
- **E** ramasse le rondin le plus proche ; **Maj+E** en pose un devant toi ; **J** montre l'inventaire. Charge maximale **60 kg** : la hache (2 kg, jamais perdue ni posée) et deux rondins (24 kg chacun). Trop lourd : un message le dit.
- **La souche suit les dates** (`stumpState`, aucun état stocké) : 40 % repoussent (un jeune chêne apparaît après 60 à 150 jours) ; les autres vieillissent, s'assombrissent, rapetissent puis disparaissent au bout de 1 à 3 ans. Avec l'avance rapide de la console (`avance 400j`), on le voit.
- **Les arbres abattus disparaissent aussi du terrain et de la collision** : la liste des arbres abattus (`core/felled.ts`) est envoyée au worker, qui exclut ces arbres ; les tuiles concernées sont refaites.
- Console : `donner rondin 2`, `donner hache`. Essais (`?debug`) : `__thy.chop(secondes)`, `__thy.pick(drop)`, `__thy.inventory()`, `__thy.wood()`.
- Sauvegarde : l'inventaire est dans la sauvegarde (`SaveData.inventory`, nettoyé par `sanitizeInventory`) ; souches, troncs et rondins sont des constructions (`stump`/`trunk`/`log`, avec `size` et `kind`), donc exportés et importés comme le reste.
- Pas encore (3b) : planches (scie), mur de 2 m (clic pose, Maj+clic retire). Limites : l'avancement d'un coup de hache en cours n'est pas gardé si on recharge la page ; pas de son de hache ; le rejet d'une souche est toujours un jeune chêne ; les arbres lointains (niveau de détail 2) ne sont pas retirés.

## 1.50 — Planches (scie) et murs de 2 m (étape 3b de la feuille de route)

Suite de l'abattage (1.49), toujours dans l'esprit de Wurm : on scie, on compte les planches, on bâtit case par case.
- **N** change l'outil en main : hache → scie → planche (mode bâtir) → graine. Un message dit ce que chacun fait.
- **Scie** : porte un rondin (E), scie en main, **F tenue** pendant 4 s → **6 planches** (une planche pèse 4 kg : six planches pèsent comme un rondin, scier ne change pas la charge). Départ : une hache (2 kg) et une scie (3 kg) ; limite de charge toujours 60 kg.
- **Mode bâtir** (planche en main) : un aperçu translucide montre le mur (vert = possible, rouge = refusé). **Clic** = pose un mur de 2 m (4 planches) ; **Maj+clic** = retire le mur visé et rend ses 4 planches (si tu as la place de les porter).
- **Grille de 2 m** : un mur occupe un côté d'une case (`core/walls.ts`, `nearestEdge`). Les murs se raccordent donc toujours bout à bout, sans trou ni chevauchement ; c'est la base de la maison en chantier (étape 4). Le côté choisi est le plus proche du point visé, 1,8 m devant toi.
- Refus : déjà un mur ici, trop près de toi (0,55 m), arbre ou rocher dans le passage, eau ou mer.
- On ne traverse pas un mur (collision, comme les rochers ; on glisse le long). Hauteur 2,4 m, épaisseur 14 cm, pied enfoncé de 20 cm pour suivre la pente.
- Les murs sont des constructions (`wall`) : enregistrés, exportés et importés comme le reste. Console : `donner planche 8`.
- Pas encore : portes et fenêtres, toit et sol (étape 4), planches posées au sol, mur à angle libre, chantier qui avance avec le temps. Limites : l'avancement du sciage en cours n'est pas gardé si on recharge ; pas de son de scie.

## Feuille de route
**Planète cousine de la Terre** (monde inventé, relief et climats guidés par la vraie Terre, départ à Lannion) :
1. ✅ Coordonnées lat/long + vrai soleil et saisons (1.2.0)
2. ✅ Déplacement de l'origine du rendu (voyager loin sans défaut d'image) (1.3.1)
3. ✅ Carte réelle de relief et d'océans à basse résolution, détail inventé par-dessus (1.7.0)
4. Biomes : a) ✅ climat réel → couleurs du sol, neige, désert, glace (1.9.0) ; b) ✅ arbres par biome (1.12.0)
5. ✅ Carte du monde et voyage (1.10.0) ; reste : saisie de coordonnées, noms de lieux

**Simulation maritime** : 1. ✅ voilier jouable, vent simulé, instruments (1.13.0) ; 2. ✅ beau modèle de bateau (1.13.1) → marcher sur le pont → cabine (refuge) → ✅ météo et mer cohérentes (1.17–1.18) → ✅ ambiance sonore (1.22–1.25 : vent, mer, vie sauvage, musique ; 1.26 : bruits du bateau) → sillage ; 3. ✅ météo et houle réelles Open-Meteo avec repli (1.19.0) ; 4. navigation (bateau et route sur la carte, mouillage, polaires) ; puis cabine habitable, autres bateaux, sauvegarde du bateau.

**Monde peuplé** (vision à long terme, une étape à la fois) : 1. ✅ flore au sol (1.38) ; 2. faune visible (oiseaux, papillons, poissons, lapins, cerfs, moutons et vaches près des villages) ; 3. villageois qui vivent leur journée (jour/nuit, chemins) ; 4. familles, âges, métiers ; 5. naissances, décès et mémoire des rencontres. Principe : simulation à plusieurs niveaux (statistique au loin, individus près du joueur, seules les personnes rencontrées sont enregistrées dans une liste à part posée sur le monde déterministe, avec « rattrapage » du temps écoulé au retour). Idée plus lointaine : une « bulle temporelle » (jouer dans une autre époque, ex. 1589) avec un calque de données par époque.

**Ensuite** : Construction de maison · Couche JDR solo (journal, oracle, dés) · Sauvegardes IndexedDB (modifications du monde) · Son.

## Feuille de route détaillée (décidée le 27 novembre 2026)
Elle **complète** la feuille de route ci-dessus et la remplace là où elles se contredisent (temps réel, ordre des étapes). Texte repris tel que décidé ; l'état réel du dépôt est comparé plus bas.

### La vision
Une planète vivante en temps réel, où l'on navigue, se promène et laisse son empreinte, sans courir après l'XP.
Le plaisir de Sailaway et Flight Simulator (planète, météo, temps réels), avec ce qu'on fait dans Wurm et Minecraft.
Un « petit labo de patience » et un monde refuge.

### Avant de coder (à faire par Claude)
1. Lire le CLAUDE.md, le README et le code du dépôt ThyMori/ThyHorizon.
2. Dire ce qui existe déjà dans cette feuille de route, et ce qui la contredit.
3. Proposer uniquement la première étape, puis attendre l'accord.

### Règles décidées
- Temps réel, toujours : ni accélération ni ellipse dans le jeu.
- Météo et mer réelles. Hors ligne : simulées, cohérentes avec le lieu, la date et la saison, puis retour progressif au réel.
- En mon absence, le monde avance du temps écoulé.
- Pas d'XP à accumuler avant de pouvoir faire quelque chose.
- Ce que je fais dans le monde reste.
- Bateau réaliste (référence : Sailaway).
- Jeu seul d'abord ; le partage avec mes enfants est un plus, pour plus tard.
- Ordinateur d'abord.

### Survie, terre, habitants
- Vraie survie pour moi : faim, froid, sommeil, naufrage mortel.
- Difficulté réglable par joueur (sans danger, légère ou vraie), pour mes enfants.
- Mort : retour au refuge. Le monde et mes constructions restent. Hypothèse : je perds ce que je portais.
- Naufrage : si le bateau coule, je me réveille à mon port d'attache, choisi par moi, où je le retrouve abîmé ou à remettre en état. Pas de perte définitive.
- Gestes (hypothèse à confirmer avant l'étape 3) : petits gestes en quelques secondes ; gros ouvrages en chantier qui avance même en mon absence.
- À terre, d'abord : planter et cultiver, bâtir une maison.
- Habitants : les observer d'abord ; plus tard échanger, puis faire partie du village.

### Refuge
Le refuge est le dernier abri sûr où j'ai dormi (dormir quelque part suffit, sans menu).

| Situation | Où je me réveille après une mort |
|---|---|
| Au début | La cabine du bateau |
| J'ai dormi à bord, puis je meurs à terre | La cabine, là où se trouve le bateau |
| J'ai une maison et j'y ai dormi | Ma maison |
| Naufrage | Mon port d'attache |
| Abri inutilisable (bateau échoué ou perdu) | Mon port d'attache |

- Port d'attache au début : Lannion, modifiable ensuite.
- Dormir à bord ne me tue pas en soi, mais le bateau reste exposé s'il n'est ni à l'ancre ni au port.

### Navigation, voyage, chantiers
- Sans personne à la barre : je choisis en partant entre garder un cap ou un angle au vent.
- Téléportation (carte M) : réservée aux tests et à la difficulté « sans danger ».
- Un chantier ne démarre qu'avec tous les matériaux réunis.

### En mon absence
Mon personnage est protégé (ni faim, ni froid, ni mort). Le bateau, lui, reste exposé : il peut s'échouer ou s'abîmer.

| Situation au départ | Le bateau |
|---|---|
| Voiles établies | Continue sa route avec la météo réelle, au cap ou à l'angle au vent choisi |
| Voiles affalées, sans ancre mouillée | Dérive |
| Voiles affalées, ancre mouillée | Reste au mouillage (hypothèse sur « sauf s'il a une ancre ») |

La route se calcule au retour, à partir de la météo de la période écoulée. À vérifier avant de coder : quelles données météo passées sont disponibles, et que faire sans elles.

### Principes techniques
- Une seule horloge du monde : rien d'autre ne lit l'heure de l'ordinateur.
- Avance rapide réservée aux tests, invisible dans le jeu.
- L'état d'une chose se calcule à partir de ses dates (planté le, commencé le), pas image par image.
- Sauvegarde : le monde généré reste identique, on n'enregistre que les modifications (position, type, date, auteur).
- Sauvegarde versionnée, avec le numéro de version du monde ; une mise à jour ne doit rien effacer.
- Export et import de la sauvegarde dans un fichier (le stockage du navigateur peut être vidé).
- Calculs (croissance, chantiers, météo simulée) dans des fonctions pures, testées.

### Étapes (une à la fois, testée avant la suivante)
| N° | Étape | Terminé quand |
|---|---|---|
| 1 ✅ | Horloge unique et sauvegarde des modifications | Une marque posée dans le monde est retrouvée après fermeture, export et import compris |
| 2 ✅ | Planter et cultiver | La taille correspond au temps écoulé, vérifié avec l'avance rapide de test |
| 3 ✅ (1.49, 1.50) | Couper, obtenir du bois, poser un mur | Le mur et le stock de bois sont retrouvés le lendemain |
| 4 | Bâtir une maison en chantier | Le chantier avance en mon absence ; la maison devient un refuge |
| 5 | Survie et réglage de difficulté | Manger, dormir, avoir froid, mourir et revenir au refuge ; aucun effet sur le personnage pendant l'absence |
| 6 | Journal de bord au retour | Il dit ce qui a changé depuis la dernière visite |
| 7 | Vie : faune puis habitants à observer | Ils naissent, vivent, meurent près de moi ; au loin, calcul résumé |
| 8 | Façonner le terrain et sentiers | Le terrain modifié reste ; les passages répétés marquent le sol |
| 9 | Partage avec les enfants (empreintes) | Chacun voit les constructions des autres ; droits validés en tableau avant de coder |
| Plus tard | Échanger avec les habitants, puis faire partie du village | |

### En parallèle : le bateau
Une petite amélioration à la fois (comportement à la voile, houle, courant, vie à bord, cabine refuge), à planifier après l'inventaire du code. L'ancre et la navigation en mon absence en font partie.

### État du dépôt face à cette feuille (comparé en 1.44.0)
| Point de la feuille | Dans le dépôt | Écart |
|---|---|---|
| Temps réel, toujours | ✅ 1.45 : plus aucun réglage de durée de journée ; heure et date = vraie horloge au lieu du joueur | — |
| Une seule horloge du monde | ✅ 1.45 : `core/worldClock.ts`, garde-fou `noRawClock.test.ts` | — |
| Météo et mer réelles, repli simulé | ✅ Open-Meteo (1.19), repli simulé sans exception ; mais option **OFF par défaut** | Pas de « retour progressif au réel » vérifié |
| Le monde avance en mon absence | Faune et météo sont des fonctions du temps (bon socle) ; en mode accéléré rien n'avance hors jeu ; rien pour le bateau ni les chantiers | À construire (étapes 4 à 7) |
| Sauvegarde des modifications, versionnée | ✅ `EditStore` + IndexedDB (1.29), `WORLD_VERSION`, lecture seule si la sauvegarde vient d'un jeu plus récent ; ✅ 1.45 : champ **auteur**, **export/import** en fichier | Un seul type de construction (`cairn`) |
| Marque posée retrouvée (étape 1) | ✅ 1.45 : retrouvée après fermeture, export et import (test automatique) | Étape 1 terminée |
| Planter, couper, mur, maison, chantiers | Planter fait (1.46) ; rien pour couper, bois, inventaire, mur, maison | Étapes 3 et 4 entières |
| Survie, difficulté, mort, sommeil, refuge | Rien. **Vocabulaire** : `CLAUDE.md` dit « Refuge = l'ambiance visée » ; la feuille dit « Refuge = dernier abri où j'ai dormi » | Renommer l'un des deux avant l'étape 5 |
| Journal de bord au retour | Rien | Étape 6 |
| Faune puis habitants | ✅ faune visible et sonore (1.42, 1.43) ; villages = maisons, panneaux, rues, **sans habitants** | Habitants : étape 7 |
| Sentiers marqués par les passages | Chemins de terre fixes entre villes voisines (1.32), pas d'usure | Étape 8 (monter `WORLD_VERSION` à ce moment) |
| Téléportation réservée aux tests / « sans danger » | La carte (M) voyage partout, toujours | À restreindre avec la difficulté (étape 5) |
| Bateau | ✅ voilier, pilote automatique, pont marchable, échouage ; ancre = **décor seulement** (proue) ; ni mouillage, ni naufrage, ni cabine refuge, ni dérive en absence | Chantier « en parallèle » |
| Partage avec les enfants | Rien (tout est local) | Étape 9, droits en tableau avant de coder |

À confirmer avant l'étape concernée (déjà notés dans la feuille) : perte de ce que je porte à la mort ; gestes courts et gros chantiers (avant l'étape 3) ; ancre et bateau en absence ; données météo passées disponibles.

En ligne : https://horizon.thierry-morin.com (depuis 1.0.2).

## Moteur : signaux d'alerte avant de changer de technologie (décidé le 3 décembre 2026)
**Décision** : on reste en TypeScript + Three.js + Vite tant qu'aucun signal ci-dessous n'apparaît. Le langage n'est pas le problème : les vraies limites sont celles du navigateur (mémoire d'un onglet, rendu WebGL, calcul sur un seul cœur). Changer de moteur sans problème mesuré coûterait des mois pour rien.

Les seuils chiffrés sont des **propositions à confirmer** par Thierry ; ils se mesurent sur son PC (Dell Latitude 5320, carte graphique intégrée Intel Iris Xe), avec `?debug` (`window.__thy`) pour les statistiques.

| Signal | Comment le constater | Pourquoi c'est un vrai mur |
|---|---|---|
| Fluidité | Moins de 30 images/s sur ton PC, réglages par défaut, dans une scène chargée (village, forêt, mer), après les optimisations habituelles (niveaux de détail, budgets de sommets) | Le rendu WebGL de Three.js est au bout de ce que fait la carte graphique intégrée |
| Monde peuplé (étape 7) | Le calcul de la simulation dépasse environ 8 ms par image (budget de 16,7 ms à 60 images/s), même déplacé dans un Web Worker (calcul en arrière-plan) | JavaScript n'exploite pas bien plusieurs cœurs ; beaucoup d'habitants en continu devient lourd |
| Sauvegardes | Le navigateur refuse d'écrire (quota d'IndexedDB dépassé), ou le plafond de 20 000 constructions (`worldEdits.ts`) est atteint en jouant normalement | Le navigateur limite l'espace de stockage d'une page |
| Mémoire | L'onglet plante ou se recharge seul (message « Aïe ! » / « Aw, Snap ») après une longue session | Un onglet a un plafond de mémoire que l'on ne contrôle pas |
| Océan | Une houle fine, de l'écume ou des reflets voulus sont impossibles à 60 images/s sur ta carte graphique avec Three.js | Un océan très réaliste est un calcul lourd pour le navigateur |

**Ce qui n'est PAS un signal** : l'envie d'un rendu plus photoréaliste « parce que d'autres jeux l'ont », ou la peur sans mesure. On mesure d'abord.

**Si un signal apparaît** : on compare **Godot** (gratuit, léger, utilisable en C#) et **Unity** (C#, très documenté, océans prêts à l'emploi ; Unreal est trop lourd pour la carte graphique actuelle) en prototypant UNIQUEMENT l'élément bloquant (par exemple l'océan ou la foule), avant de décider.

**Ce qui se réutiliserait** :
- les données : `src/data/` (relief, climat Köppen, villes, étoiles), le format du fichier d'export ;
- les algorithmes et leurs tests : la logique pure de `src/core/` (terrain, soleil, vent, voilier, villages, saisons) est du code sans DOM ni réseau, donc facile à traduire ; les tests `*.test.ts` servent alors de cahier des charges ;
- la feuille de route et les règles ci-dessus.

**Ce qu'il faudrait refaire** : l'affichage (shaders, maillages, interface) ET la traduction de la logique de TypeScript en C# (c'est une réécriture guidée par les tests, pas une copie).
