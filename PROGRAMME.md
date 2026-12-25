# Programme « Objectif 2000 » : intégration dans l'appli

À lire avec `CLAUDE.md`. L'entraîneur d'ouvertures et les puzzles existants sont conservés.

## Règle n° 1 : rester fidèle aux fichiers PGN

- Toutes les positions d'ouverture viennent de `repertoire/`. N'ajoute, ne prolonge et ne corrige aucune ligne.
- Mon coup attendu est toujours celui du PGN, même si Stockfish en préfère un autre.
- N'invente pas de plan ni d'explication d'ouverture. Affiche seulement les commentaires du PGN et le champ `monIdee`, que je remplis moi-même.
- Si un coup adverse n'est pas dans le PGN, affiche « hors répertoire ».
- Le Système de Londres n'a pas de fichier ici : l'appli affiche un rappel « Chessable », sans créer de lignes.

Quatre fichiers : `blancs/trompowsky.pgn`, `noirs/caro-kann.pgn`, `noirs/caro-kann-fantaisie.pgn` (nouveau), `noirs/ragozine.pgn`.

## Données : `data/seances.json`

Une entrée par semaine : `fichier`, `couleur`, `entrees` (début de ligne en SAN anglais, et `cle` = 4 premiers champs du FEN), `monIdee`.
Les lignes de la semaine sont celles qui passent par une des `entrees`. Compare les positions, pas l'ordre des coups.

Au chargement, vérifie que chaque ligne des PGN appartient à au moins une semaine. Liste-moi celles qui n'en ont pas, sans les modifier.

## Séance du soir (20 min, un seul bouton)

| Bloc | Durée | Contenu |
|---|---|---|
| 1. Tactique | 10 min | Exercice A |
| 2. Exercice joué | 10 min | B un soir, C le suivant, en alternance |
| 3. Fin | 10 s | Soirs faits cette semaine, sur 5 |

- **Soir de flemme** : 5 puzzles, puis fin. La soirée compte.
- Un soir manqué ne se rattrape pas. Aucun message de reproche, aucune série à perdre.
- Une fois par semaine, le bloc 2 est remplacé par « Londres sur Chessable, 10 min », avec une case à cocher.

## Les exercices

### A. Tactique calculée
Réutilise les puzzles existants.
- Pièces bloquées pendant 10 secondes, pour réfléchir avant de jouer.
- Un seul essai, puis la solution s'affiche. Un puzzle raté revient 3 jours plus tard.

### B. Ma ligne, puis je joue
1. Je récite une ligne de la semaine : l'appli joue les coups adverses du PGN, je joue les miens.
2. À la fin de la ligne, la partie continue contre Stockfish depuis cette position, pendant 10 coups.
3. Une seule question à la fin : « Quelle était ton idée ? ». Ma réponse peut être enregistrée dans `monIdee` et s'affiche la fois suivante.

Priorité aux lignes ratées, puis aux moins vues.

### C. Finir le travail
1. Prends la position finale d'une ligne de la semaine et retire un cavalier ou un fou adverse.
2. Garde la position seulement si elle est légale, sans roi en échec, et si Stockfish me donne entre +3 et +7.
3. Je dois gagner contre Stockfish. Réussi : mat, ou +9 tenu pendant 3 coups. Raté : mon avantage passe sous +1.
4. Aucune évaluation affichée pendant la partie. En cas d'échec, montre seulement le coup où l'avantage est parti, et propose de rejouer depuis ce coup.

Force de Stockfish réglable, un cran de plus après 2 réussites de suite.

### D. Que menace-t-il ? (dans B et C, 2 fois par partie)
Après un coup adverse, je clique la case visée avant de jouer.
Pour trouver la menace, donne le trait à l'adversaire et regarde son meilleur coup. Ne pose la question que si ce coup gagne au moins 2 points, et jamais si je suis en échec.

### E. Pas d'idée ? (bouton d'aide dans B et C)
Affiche ces trois questions, sans donner de coup :
1. Que menace son dernier coup ?
2. Quelle est ma pièce la moins active ?
3. Si j'ai l'avantage : quelle pièce puis-je échanger ?

## Anti-tilt

Compteur de parties classées, rempli à la main : victoire, nulle, défaite.
- 2 défaites de suite, ou 3 parties : écran « Stop pour ce soir ». Il renvoie vers les puzzles.
- Après une défaite : « J'ai perdu parce que… », avec une cause en un clic (gaffe tactique, avantage gâché, pas d'idée, temps, ouverture, tilt) et une phrase facultative.

## Bilan du dimanche

Un écran : mon Elo (saisi à la main), les soirs faits sur 5, la cause de défaite la plus fréquente.
Si la même cause domine 2 semaines de suite, elle oriente le bloc 2 :
- avantage gâché : C tous les soirs ;
- pas d'idée ou ouverture : B tous les soirs ;
- gaffe tactique : question D 4 fois par partie au lieu de 2.

## À ne pas ajouter

Pas de variantes de moteur affichées, pas d'analyse de partie imposée, pas de finales théoriques.

## Étapes de construction

Une étape à la fois, chacune utilisable seule. `npm run build` et `npm test` passent à la fin de chacune.

1. **Le socle** : lecture de `seances.json`, contrôle des lignes, bouton « Séance du soir », soir de flemme, exercice A.
2. **Les exercices joués** : B, puis C.
3. **Les réflexes** : D et E.
4. **Le cadre** : anti-tilt et bilan du dimanche.
