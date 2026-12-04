# 8 idées (agent créatif)
1. MOITIÉ : couper une forme irrégulière qui glisse pile en deux moitiés égales ; tap = coupe ; écart affiché (49/51), multiplicateur si <3 % ; formes de plus en plus tordues/tournantes. Diff 2/5. Risque : calme, peu de tension.
2. PHARE : faisceau tournant, éclairer les bateaux avant les récifs ; maintenir = faisceau étroit long lent, relâcher = large court rapide ; vagues, brouillard. Diff 2/5. Risque : un mode dominant.
3. PÔLES : bille chargée monte dans un champ de plots +/- ; tap = inverser la charge (attraction/répulsion), orbites, étoiles, plots mortels ; niveaux générés. Diff 3/5. Risque : bille ingérable.
4. CUVE : bulles qui gonflent dans un bocal, plus grosses = plus de points, si elles se touchent elles éclatent en chaîne ; tap = récolter ; chaînes volontaires. Diff 2/5. Risque : spam.
5. TIGE : plante qui pousse vers un soleil mobile, ombres mobiles ; tap sur la tige = créer une branche ; branches à l'ombre meurent. Diff 3/5. Risque : lisibilité.
6. PRISME : laser + miroir pivotant (glisser), prisme qui change la couleur, cibles colorées qui défilent ; rebonds. Diff 3/5. Risque : compréhension en 5 s.
7. INSTANT : le monde n'avance que quand tu glisses le doigt ; couloir de pièges ; chrono réel continue. Diff 3/5. Risque : souris peu naturelle.
8. MOUSSE : semer des spores sur une pierre, colonies qui s'étendent seules contre une colonie rivale ; 45 s, score = surface. Diff 3/5. Risque : peu de « waouh ».

Contraintes : débutant, Phaser 4, ~1 semaine par prototype, 1 touche/tap/glisser, compris en 5 s, partie 30 s-3 min, iPhone portrait + PC 16:9, graphismes géométriques, strictement original.

# Analyse du marché (agent analyste, sources secondaires surtout)
- Activité web dominée par hypercasual (~79 %) et puzzle (~21 %) (source secondaire, PocketGamer.biz avril 2026).
- Populaires : idle, match-3, mahjong, voitures, 2 joueurs, habillage, plateforme ; Poki 2025 : Plonky, SnapStyle Dress Up.
- CrazyGames : entrer dans le gameplay immédiatement, relecture humaine (fluidité, qualité, fun). Poki : joueur actif presque tout le temps ; immédiateté ; 46 % abandonnent à cause du chargement.
- Exemple : session 4:50 → 6:23 après réordonnancement du contenu (collection de mini-jeux).
- Éviter au début : multijoueur/serveur, gros 3D.
- Critères : compris <5 s sans tutoriel ; genre à large audience ; boucle 30-60 s action continue + envie de rejouer ; pouce + souris, léger ; pas de serveur ; UN mécanisme original dans un genre éprouvé + vignette lisible ; rejouabilité pas chère (génération, scores, déblocages) ; playtest avant envoi. Viser CrazyGames d'abord.

# Verdicts (2026-12-02)
- Juge (/25) : PHARE 21, PÔLES 20, MOITIÉ 19, CUVE 19, TIGE 17, PRISME 16, INSTANT 16, MOUSSE 12.
- Critique (recherche web) : jeter INSTANT (trop proche de SUPERHOT), PÔLES (inversion de polarité déjà dans Magnet Hunter, Polarity…), MOITIÉ (saturé : Perfect Half, Equal Cut…). Défend CUVE ; PHARE en second (thème « phare » déjà pris, mais pas le mécanisme étroit/large).
- Choix : prototype 1 = CUVE ; prototype 2 = PHARE, devenu LIGHTKEEP (défense de phare incrémentale, dossier 02-lightkeep).
- CUVE, corrections exigées : tap précoce = très peu de points ; bulles qui éclatent seules (coût de l'attente) ; score de chaîne exponentiel ; signature visuelle/sonore (bulles qui tintent en gamme pendant une chaîne). Test le moins cher d'abord : simuler en JS « tout taper dès que possible » contre « attendre et faire des chaînes » ; si la 2e stratégie ne gagne pas nettement, revoir la règle.
- PHARE, correction : chaque mode utile dans un cas précis (récifs visibles seulement dans le faisceau large, bateaux lointains seulement avec le faisceau étroit) ; tester la stratégie « toujours large ».

# Jeu 4 : course auto (2026-12-03)
Déclencheur : reel Instagram « Tung racing app » (jeu de course GT3/DTM en préparation, vidéo non visible sans compte).
Idées gardées (Claude) :
- ASPIRATION : course vue de dessus, glisser = changer de file ; rester derrière une voiture remplit l'aspiration ; la lâcher = dépassement avec boost. Dilemme : déboîter tôt (sûr, petit gain) ou tard (gros boost, risque). Recommandée.
- TRAJECTOIRE : avant chaque virage, tracer au doigt la trajectoire ; serrée = rapide mais risque de sortie. Original, moins clair en 5 s.
- ARRÊT AU STAND : la voiture roule seule, on choisit quand passer au stand (pneus, pluie). Stratégie, peu d'action.
Demande d'Antonin : la voiture conduit seule, elle s'améliore, le joueur fait les choix stratégiques et gère 2 voitures (une écurie de 2).
Idées du sous-agent (écurie de 2, voitures autonomes ; jeux proches à ne pas copier : GPRO, iGP Manager, Motorsport Manager, Racing Manager Roblox, UnitedGP, idle racers Race Clicker / Upgrade the CARS) :
- ÉQUIPIER 21/25 (recommandé) : 3 ordres à recharge (Passe = échange de places, Bouclier = l'équipier gêne le rival, Sacrifice = l'équipier pousse le leader) ; points constructeurs = somme des 2.
- RELAIS 19/25 : un seul réservoir d'énergie partagé, tap « Pousser » sur A ou B.
- TRAIN 17, DEUX CAPS 17 (curseur prudent/attaque par voiture), STAND UNIQUE 16 (un seul mécanicien).

## Équipier : demandes d'Antonin (2026-12-03, pendant le rendu)
À ajouter, il trouve qu'il en manque :
- arrêts au stand (pit stops) ;
- gestion des pneus (usure, choix) ;
- casse moteur possible ;
- améliorations des voitures (garage déjà prévu, à enrichir) ;
- préparation de la saison suivante (intersaison) ;
- classements (pilotes, écuries, historique…) ;
- plus d'autres idées trouvées par un sous-agent (lancé le 2026-12-03).

### Idées du sous-agent (2026-12-03), principe : chaque ajout = un dilemme « A ou B ? » ou « maintenant ou plus tard ? »
- Stand : 1 tap « rentre au prochain passage », ~3 s perdues, pneus neufs ; les 2 voitures en même temps = embouteillage (+2 s).
- Pneus : 3 gommes (tendre / medium / dure), jauge d'usure ; sous 30 % la voiture ralentit. Dure au moins 3 % plus lente.
- Casse moteur : jauge de risque (attaques répétées, pneus usés, moteur bas), voyant d'alerte avant, jamais sans prévenir.
- Garage : + 1 pièce spéciale par voiture (turbo de départ, freins, refroidisseur).
- Intersaison : 3 cartes au choix (recruter pilote, sponsor, R&D), budget limité, les voitures vieillissent un peu.
- Classements : 3 onglets (pilotes, écuries, historique des saisons).
- Nouvelles : ordre Économie (gratuit, ralentit, recharge l'énergie, ménage pneus et moteur) ; échange A/B gratuit 1 fois par course ;
  aspiration entre équipières ; pilotes à traits ; sponsors à objectifs par course ; pluie annoncée 15 s avant ; voiture de sécurité ;
  rivalité nommée ; circuits variés ; défi du jour ; course rapide.
- Top 5 conseillé : Économie, stand + pneus, échange A/B + aspiration, pilotes à traits, sponsors à objectifs.
- Pièges : stratégie dominante, trop de menus (max 3 écrans entre deux courses), casse injuste, surcharge visuelle, effet boule de neige.
- (2026-12-03) Antonin : les voitures doivent vraiment doubler (visible) ; plusieurs styles de caméra ; retravailler animations et effets plus tard.
- (2026-12-03) Antonin : interface dédiée quand on rentre au stand ; écran dédié de fin de course ; « un vrai jeu », de vrais écrans pleins, pas des fenêtres (modales) superposées à la course.
- (2026-12-03) Antonin : élargir la route, améliorer le circuit et le comportement des voitures (fait en v0.3 : trajectoire de course, arbres, tribune, graviers, stands refaits).
- (2026-12-03) Antonin, pour plus tard : plus de voitures en course et des accidents possibles ; une vue plus détaillée (fausse 3D / 2,5D ou 2D plus fine) ; plus de variétés de pneus.

### Idées de contenu du testeur (2026-12-03), classées plaisir / effort
- Manques observés : courses trop semblables (1 circuit, 5 tours, mêmes rivaux), peu de moments à raconter, progression sans surprise.
- Top 3 : rivalité nommée (un pilote rival désigné, prime si on le bat) ; cartes d'événements avant la course (« Moteurs fragiles », « Énergie x2 »…) ; médailles d'exploit (gagner sans stand, 10 dépassements…).
- Ensuite : nombre de tours variable (sprint 3, endurance 7) ; défi du jour à graine fixe ; ralenti du meilleur dépassement au podium ; circuits variés ; pluie annoncée ; pièces spéciales au garage (turbo de départ, refroidisseur, freins).
- (2026-12-03) Antonin : optimiser le jeu pour avoir plus d'images par seconde (fps).

### Autres idées de contenu (2e chercheur, 2026-12-03)
- Top 3 : livrée et nom d'écurie (2 couleurs, un motif, nom tiré de syllabes) ; consigne de départ en 1 tap (Prudent / Équilibré / Fonceur) ; radio d'équipe (phrase de l'ingénieur + réponse Oui/Non, petit bonus ou malus).
- Ensuite : pari de course (miser sur un objectif) ; mode « Chef de stand » (tap au bon moment = arrêt plus court) ; humeur et confiance des pilotes (un pilote trop sacrifié refuse un ordre) ;
  mode accessibilité (daltonien, gros boutons, course lente) ; code de partage de saison (graine + garage, sans serveur) ; équipe fantôme (rejouer contre sa meilleure saison) ; musique en couches selon la tension.

### Idées du 3e chercheur (2026-12-03)
- Drapeaux jaunes (secteur bloqué 8 s, dépassements interdits : bon moment pour le stand) ; duel contre le fantôme de sa meilleure course ; météo sur un seul secteur ;
  appel radio « Tous à la fois » (1 par course, A et B attaquent ensemble) ; ralenti du meilleur dépassement au podium ; écuries IA à personnalité visible (Azur agressive, Prune prudente).
- Optimisations faites en v0.3 : décor en texture, couleurs de texte mises en cache, traînées allégées, particules sans réallocation, pas de simulation plafonné. Restent : HUD redessiné seulement si changement, standings calculé une fois par pas, pool de textes « pop », moteur audio mis à jour seulement si changement.
- (2026-12-03) Antonin : ajouter différents circuits par la suite (un tracé par course ou par saison).
- (2026-12-03) Antonin, pour plus tard : un mode difficile avec gestion de l'essence (carburant à doser, ravitaillement au stand).

### Équipier v0.4 (2026-12-03) : fait
- Conduite moins arcade : profil de vitesse calculé (rayon des virages, freinage 16, accélération qui faiblit à haute vitesse), adhérence qui compte surtout en virage, air sale derrière une voiture en courbe, feux stop, glisse plus forte sur pneus usés, déports latéraux lents, tête-à-queue qui ralentit.
- Dépassement en vrai duel côte à côte (fini la téléportation de 8 m), la voiture attaquée serre l'autre côté.
- Secteurs : 3 par tour, repères sur la piste, temps violet / vert / jaune dans les cartes.
- Meilleur tour (+1 point, médaille « Chrono »), commentateur en bas du circuit, annonce du dernier tour.
- Bugs du testeur : contour penché des boutons, onglets à 44 px, textes flottants à taille fixe et empilés, crédit de dépassement qui retombe, arrivée au ralenti sur le côté, stand sans arrêt net, texture jamais de taille nulle.
- Reste du testeur : boutons trop petits en 320 px (échelle générale), commentaires de config.js (fichier de l'agent d'équilibrage).
- Idées du chercheur encore à faire : température des pneus (anneau de couleur), départ avec feux et réaction, qualifications, dégâts d'aileron, piste qui se gomme.

### Équipier v0.6 (2026-12-03) : retours du testeur et du critique
- Fait : bouton touché pendant les feux ≠ faux départ ; faux départ pénalisé (pire qu'un départ lent) ; fenêtres de réaction 0,30 / 0,50 s ; consigne « Touche la piste au feu vert » ; pas de stand pendant les feux ; toast du tuto au-dessus du commentateur ; les 2 voitures d'une écurie ne s'empilent plus au stand ; recalage doux (plus de recul brutal) ; tête-à-queue possible plusieurs fois ; record du défi du jour stable ; voiture de sécurité qui sort plus tôt, n'est jamais doublée, rentre à 42 m/s et reste en piste si rappelée ; anneau de température seulement hors fenêtre ; conseil « stand conseillé » dès 45 % de gomme.
- À faire (équilibrage, fichiers de l'agent) : Médium sans arrêt = piège (crevaison), Dure par défaut ou info gommes au garage ; Moteur trop fort, Batterie/Réservoir inutiles, argent non dépensé ; point du meilleur tour absent du classement pilotes (season.js).
- À faire (interface) : 320 px trop petit (garage 7 px, boutons 22 px) → défilement + u ≥ 0,85 ; interface ~45 % de l'écran en course (cartes repliables) ; podium vide en course rapide ; feux au-dessus du peloton (les monter) ; flèche vers ta voiture hors champ ; raison d'un ordre grisé ; panneau droit vide en 16:9 (tableau des chronos).
- À faire (jeu) : ordres utiles dans une fenêtre (zones de dépassement visibles), temps perdu au stand affiché, tuto contextuel en course rapide, sons manquants (stand, crevaison, voiture de sécurité, foule), vibration, daltonisme (formes en plus des couleurs), option moins de secousses.

### Équipier v0.9 (2026-12-03)
- Fait : Attaque chère (40) mais décisive (+6 % 4 s, se met à côté si collée) ; Défense (15, 5 s) qui ferme la porte (dépassement ×0,25, le défenseur tient sa place en duel) sans ralentir ; IA qui se défend moins par réflexe ; commentateur « X ferme la porte à Y ». Mesures (tools/attack-test.mjs) : sans ordre 4 %, attaque 51 %, attaque face à l'IA 37 %, attaque contre défense 25 %.
- Fait : feux en haut du cadre, flèche vers ta voiture hors champ, raison d'un ordre refusé, temps perdu au stand, durée des gommes au garage, podium de course rapide complet, panneau des cartes plus bas (interface 37 % de l'écran au lieu de 43 %).

### Pit Call v0.20-v0.21 (2026-12-04) : fait
- 4 nouveaux circuits (Baie des Pins, Rivelle, Quais de Lune, Lac Vert avec lac), calendrier sur 8 circuits.
- Drapeaux jaunes : 8 s dans le secteur d un incident (on ralentit, pas de dépassement, Attaque refusée), bords du secteur en jaune.
- Radio d equipe : 1 question Oui/Non toutes les 40-60 s (refroidir le moteur, ménager les pneus, pousser dans l aspiration, échanger A et B, réglage d aileron), 7 s pour répondre.
