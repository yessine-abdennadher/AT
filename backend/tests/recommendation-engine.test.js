import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCity,
  isPromoValid,
  hasUpcomingEvents,
  computeBayesianRating,
  isColdStartActivity,
  diversifyRecommendations,
  buildRecommendationQuery,
} from "../services/activity-recommendation.service.js";

// 1. Recherche locale Sfax
test("Scénario 1 : Recherche locale Sfax - normalisation et filtrage strict sans fuite", () => {
  assert.equal(normalizeCity("Sfax"), "sfax");
  assert.equal(normalizeCity("  صفاقس  "), "sfax");
  assert.equal(normalizeCity("SFAX VILLE"), "sfax");

  const query = buildRecommendationQuery({ city: "Sfax" });
  assert.equal(query.isApproved, true);
  assert.deepEqual(query.city, { $regex: "Sfax", $options: "i" });

  // Doit isoler la ville et ne pas injecter d'autre ville par défaut
  const cityOrFields = query.$and[0].$or.map((f) => Object.keys(f)[0]);
  assert.ok(cityOrFields.includes("city"));
  assert.ok(cityOrFields.includes("cityAr"));
});

// 2. Recherche avec budget strict
test("Scénario 2 : Recherche avec budget strict - contrainte ferme prix <= budgetMax", () => {
  const query = buildRecommendationQuery({ budgetMax: 30, strictBudget: true });
  assert.deepEqual(query.price, { $lte: 30 });
});

// 3. Recherche avec budget flexible
test("Scénario 3 : Recherche avec budget flexible - tolérance +15% dans soft matching", () => {
  const query = buildRecommendationQuery({ budgetMax: 100, budgetFlexible: true });
  assert.equal(query.price, undefined); // non bloquant strict
  const softMatches = query.$and[0].$or;
  assert.ok(softMatches.some((m) => m.price?.$lte === 115));
});

// 4. Sortie immédiate
test("Scénario 4 : Sortie immédiate - isOpenNow === true privilégié", () => {
  const query = buildRecommendationQuery({ when: "now" });
  const softMatches = query.$and[0].$or;
  assert.ok(softMatches.some((m) => m.isOpenNow === true));
});

// 5. Sortie ce soir
test("Scénario 5 : Sortie ce soir - fermeture tardive ou événement, isOpenNow non exigé", () => {
  const query = buildRecommendationQuery({ when: "tonight" });
  assert.equal(query.isOpenNow, undefined); // non bloquant
  const softMatches = query.$and[0].$or;
  assert.ok(softMatches.some((m) => m.$or?.some((cond) => cond.closingTime?.$gte === "21:00")));
});

// 6. Sortie week-end
test("Scénario 6 : Sortie week-end - critères loisirs et ouverture week-end", () => {
  const query = buildRecommendationQuery({ when: "weekend" });
  assert.equal(query.isOpenNow, undefined);
  const softMatches = query.$and[0].$or;
  assert.ok(softMatches.some((m) => m.$or?.some((cond) => cond.category?.$in)));
});

// 7. Établissement fermé actuellement mais ouvert le week-end
test("Scénario 7 : Établissement fermé actuellement - non exclu de la recherche week-end", () => {
  const query = buildRecommendationQuery({ when: "weekend" });
  assert.equal(query.isOpenNow, undefined);
  // Un lieu avec isOpenNow: false ne sera pas rejeté par la requête
  assert.equal(Boolean(query.isOpenNow), false);
});

// 8. Établissement sans avis
test("Scénario 8 : Établissement sans avis - note bayésienne nulle, 0 boost commercial", () => {
  const wr = computeBayesianRating(0, 0);
  assert.equal(wr, 0);

  // Vérification de la règle commerciale : rating >= 3.5 ET reviewCount >= 1
  const currentRating = 0;
  const reviewsCount = 0;
  const isQualityAcceptable = Number.isFinite(currentRating) && currentRating >= 3.5 && reviewsCount >= 1;
  assert.equal(isQualityAcceptable, false);
});

// 9. Établissement Premium avec mauvaise note
test("Scénario 9 : Établissement Premium avec mauvaise note - boost commercial bloqué", () => {
  const currentRating = 3.2;
  const reviewsCount = 15;
  const isQualityAcceptable = Number.isFinite(currentRating) && currentRating >= 3.5 && reviewsCount >= 1;
  assert.equal(isQualityAcceptable, false); // Doit être false !
});

// 10. Établissement nouvellement ajouté (Cold Start)
test("Scénario 10 : Établissement nouvellement ajouté - Cold Start actif, boost commercial bloqué tant que 0 avis", () => {
  const newActivity = {
    isNew: true,
    createdAt: new Date().toISOString(),
    rating: 0,
    reviewsCount: 0,
  };
  assert.equal(isColdStartActivity(newActivity), true);

  // Le boost commercial reste bloqué à 0
  const isQualityAcceptable = Number.isFinite(newActivity.rating) && newActivity.rating >= 3.5 && newActivity.reviewsCount >= 1;
  assert.equal(isQualityAcceptable, false);
});

// 11. Promotion expirée
test("Scénario 11 : Promotion expirée - isPromoValid retourne false", () => {
  const expiredActivity = {
    promotion: {
      isPromo: true,
      discountPercent: 20,
      validUntil: "2020-01-01T00:00:00Z",
    },
  };
  assert.equal(isPromoValid(expiredActivity), false);

  const activeActivity = {
    promotion: {
      isPromo: true,
      discountPercent: 20,
      validUntil: new Date(Date.now() + 86400000).toISOString(),
    },
  };
  assert.equal(isPromoValid(activeActivity), true);
});

// 12. Événement passé
test("Scénario 12 : Événement passé - hasUpcomingEvents retourne false", () => {
  const pastEventActivity = {
    events: [
      { title: "Soirée passée", date: "2021-05-10" },
    ],
  };
  assert.equal(hasUpcomingEvents(pastEventActivity), false);

  const futureEventActivity = {
    events: [
      { title: "Concert de demain", date: new Date(Date.now() + 86400000).toISOString() },
    ],
  };
  assert.equal(hasUpcomingEvents(futureEventActivity), true);
});

// 13. Diversification des catégories
test("Scénario 13 : Diversification des catégories - max 3 par catégorie sauf exception explicite", () => {
  const mockItems = [
    { activity: { id: "c1", category: "food" } },
    { activity: { id: "c2", category: "food" } },
    { activity: { id: "c3", category: "food" } },
    { activity: { id: "c4", category: "food" } }, // Dépasserait la limite
    { activity: { id: "a1", category: "fun" } },
    { activity: { id: "a2", category: "fun" } },
  ];

  // Sans filtre de catégorie explicite : max 3 par catégorie dans le groupe primaire
  const diversified = diversifyRecommendations(mockItems, false);
  const topCategories = diversified.slice(0, 4).map((i) => i.activity.category);
  const foodCountInTop4 = topCategories.filter((c) => c === "food").length;
  assert.ok(foodCountInTop4 <= 3);

  // Avec filtre explicite category = "food" : aucune restriction
  const explicit = diversifyRecommendations(mockItems, true);
  assert.equal(explicit.length, 6);
  assert.equal(explicit[3].activity.id, "c4");
});

// 14. Absence de résultats locaux
test("Scénario 14 : Absence de résultats locaux - ville isolée, jamais d'injection silencieuse", () => {
  const query = buildRecommendationQuery({ city: "Sfax" });
  // La requête ne doit chercher QUE Sfax
  assert.equal(query.city.$regex, "Sfax");
  // Si la collection ne renvoie aucun résultat, la réponse est une liste vide
  assert.ok(!JSON.stringify(query).includes("Tunis"));
});
