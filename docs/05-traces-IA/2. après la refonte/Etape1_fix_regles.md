# Règles manquantes comme en V16

**Session ID:** ses_d664422b6ffeEVrmM1PxGt8dn4
**Created:** 21/12/2026 18:52:35
**Updated:** 21/12/2026 19:07:02

---

## User

comment corriger le fait qu'il n'y ai pas les règles dans le projet à l'heure actuelle? on peut faire simplement en repenant l'idée de la V16? 

---

## User

comment corriger le fait qu'il n'y ai pas les règles dans le projet à l'heure actuelle? on peut faire simplement en repenant l'idée de la V16? 

---

## Assistant

Je vais d'abord explorer le projet pour comprendre de quoi on parle (règles, V16, structure actuelle).



---

## Assistant

## Diagnostic

Les règles ne sont pas « perdues » par hasard : elles ont disparu **à l'Étape 1 de la refonte**.

- En **V16**, `games.json` contenait pour chaque jeu un objet `rules` libre (`objective`, `deck`, `play_rules`, `special_cards`, `scoring_details`…), et `GameRulesContent` l'affichait récursivement (textes, listes, sous-objets). `docs/03-production/00-exigences/ui.md` (l. 844-848) décrit d'ailleurs toujours ce rendu.
- Dans le nouveau modèle (`src/domain/entities/types.ts`), `Game` n'a plus que `description` (une phrase) et des données structurées pour le moteur (`participants`, `tracks`, `fields`, `scoring`, `end`, `ranking`). L'objet `rules` textuel n'existe plus, ni dans les types, ni dans `games.json`.
- Aujourd'hui l'onglet **Règles** de `GamePage` et la `RulesModal` en partie affichent donc uniquement un résumé technique **généré** à partir du modèle (participants, compteurs, champs de saisie, calcul du score, fin, classement). C'est utile, mais ce ne sont pas les règles rédigées du jeu.

## Réponse : oui, reprendre l'idée V16 est la solution la plus simple

C'est peu risqué car ce champ serait **purement documentaire** : aucune règle du domaine (`gameRules`, `scoringRules`, `roundRules`, `matchRules`) ne le lit. Seuls `JsonGameRepository` (passthrough), `structuredClone` du snapshot et l'affichage y touchent.

## Plan proposé

1. **Type** — `src/domain/entities/types.ts` : ajouter un champ optionnel sur `Game` :
   ```ts
   export type RuleText = string | RuleText[] | { [key: string]: RuleText };
   // dans Game :
   rules?: Record<string, RuleText>;
   ```
   Optionnel ⇒ aucune fiche de test existante ni `validateGame` n'est cassée.

2. **Données** — `src/infrastructure/data/games.json` : réinjecter les `rules` de la V16 pour les 5 jeux toujours présents (`papayoo`, `president`, `scopa`, `bataille-corse`, `smile-life`), en retirant `round_limit` (désormais porté par `end` et déjà affiché dans « Fin de partie » pour éviter le doublon).
   - `tarot-africain` est nouveau (absent de la V16) : lui rédiger un court texte cohérent avec sa description et ses champs, ou le laisser sans `rules` avec le message de repli.
   - Limite connue de la V16 : les règles de `smile-life` sont très pauvres (« Avoir le plus de smile » / « Cartes spéciales »). À reprendre telles quelles ou à compléter, à trancher.

3. **Libellés** — `src/presentation/gameLabels.ts` : ajouter la table de traduction des clés (`objective` → Objectif, `deck` → Matériel, `play_rules` → Déroulement, `special_cards` → Cartes spéciales, `scoring_details`, `slap_rule`, etc.), comme `formatRuleKey` en V16.

4. **Affichage** — `src/presentation/components/GameRulesContent.tsx` : ajouter le rendu récursif des `rules` descriptives (repris de la V16) avant les blocs techniques actuels, avec message de repli si aucune règle rédigée. Comme `GamePage` et `RulesModal` partagent déjà ce composant, les deux écrans en bénéficient sans autre changement.

5. **Docs** — mettre à jour `docs/03-production/01-donnees/02-3-Fiche d'utilisation du modèle de données.md` (champ optionnel `rules`) et éventuellement `contenuV2.md`. `ui.md` est déjà aligné sur l'idée V16.

6. **Vérifications** — `typecheck`, `lint`, `test:run`, `build` ; éventuellement un petit test de `validateGame` avec/sans `rules`.

## Points à confirmer avant implémentation

- **Périmètre** : on reprend les textes V16 tels quels (et je rédige quelque chose pour `tarot-africain`), ou on laisse `tarot-africain` sans règles rédigées pour l'instant ?
- **Placement** : règles rédigées **avant** les blocs techniques (résumé du modèle), ou l'inverse ?

Je n'ai modifié aucun fichier (mode Plan). Si le plan te convient, passe sur un agent d'implémentation pour que je l'applique.

---

## User

j'accepte ton plan mais ne modifie pas les docs et n'ajoute pas de tests, règles avant les blocs techniques et on reprend les textes tels que la V16

---

## Assistant

Je passe à l'implémentation : type, libellés, données `games.json`, puis rendu dans `GameRulesContent` (sans toucher aux docs ni ajouter de tests).

---

## Assistant

C'est en place, en suivant le plan validé (sans docs ni nouveaux tests).

## Modifications

- **`src/domain/entities/types.ts`**
  - Ajout du type `RuleText` (chaîne, booléen, liste ou sous-section) et du champ optionnel `rules?: Record<string, RuleText>` sur `Game`. Purement documentaire, jamais lu par le moteur.

- **`src/infrastructure/data/games.json`**
  - Réinjection des `rules` de la V16 tels quels pour `bataille-corse`, `papayoo`, `president`, `smile-life` et `scopa`, sans `round_limit` (porté par `end` et déjà affiché dans « Fin de partie »).
  - `tarot-africain`, absent de la V16, reste sans `rules` et affiche le message de repli.

- **`src/presentation/gameLabels.ts`**
  - Ajout de `RULE_KEY_LABELS` et `formatRuleKey` (mêmes libellés français que la V16).

- **`src/presentation/components/GameRulesContent.tsx`**
  - Rendu récursif des règles rédigées (textes, listes, sous-sections, booléens « Oui / Non ») **avant** les blocs techniques existants, avec message « Aucune règle détaillée n’est disponible pour ce jeu. » si le jeu n’en a pas. Les valeurs vides (ex. `pass_direction` et `play_rules` de Smile Life) sont ignorées à l’affichage.
  - Comme `GamePage` et `RulesModal` partagent déjà ce composant, la fiche jeu et la feuille de règles en partie en bénéficient automatiquement.

## Vérifications

- `npm run typecheck` ✅
- `npm run lint` ✅
- `npm run test:run` ✅ — 5 fichiers, 327 tests
- `npm run build` ✅

Note : `README.md` était déjà modifié avant mon intervention, je n'y ai pas touché.

---

## User

les règles ne s'affichent pas sur l'app c'est normal ? 

---

## Assistant

Non, ce n'est pas normal pour les 5 jeux qui ont des règles V16 — mais ce n'est pas un bug du code : **le serveur de dev tourne avec un cache périmé**.

Ce que j'ai vérifié :
- Sur le disque, `src/presentation/components/GameRulesContent.tsx` et `games.json` contiennent bien les règles (`Remporter l'ensemble…`, `Objectif`, etc.) et `npm run build` les embarque dans `dist/assets/index-*.js`.
- Mais le serveur Vite en cours sur `http://localhost:5173` sert encore **l'ancienne version transformée** de `GameRulesContent.tsx` (sans `isRuleRecord`, sans le message de repli) : il a gardé en cache la transformation intermédiaire, juste après mon premier edit, et n'a pas invalidé après le second. Le `?t=1797876042511` importé par `GamePage` pointe sur cette version périmée.

À faire de ton côté :
1. Arrêter le serveur de dev (`Ctrl+C`) puis relancer `npm run dev`.
2. Recharger la page (éventuellement `Ctrl+F5`).

Deux remarques :
- **Tarot africain** n'a pas de règles rédigées V16 (il n'existait pas en V16) : c'est le seul jeu où tu verras à la place « Aucune règle détaillée n'est disponible pour ce jeu. », suivi des blocs techniques. C'est le comportement attendu.
- Si après redémarrage du serveur les règles ne s'affichent toujours pas sur les 5 autres jeux, dis-le-moi et on regardera plus loin (mais la build de production et le fichier sur disque sont corrects).
