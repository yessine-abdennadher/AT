import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveGeoLocation,
  cleanGeoString,
  TUNISIA_GOVERNORATES,
} from "../services/geo/tunisiaGeoRegistry.js";
import {
  calculateHaversineDistanceKm,
  getProximityScore,
} from "../services/geo/geoDistance.js";

test("GeoRegistry : Résolution d'un nom français ('Sakiet Ezzit')", () => {
  const geo = resolveGeoLocation("Sakiet Ezzit");
  assert.ok(geo);
  assert.equal(geo.governorateId, "TN-SFAX");
  assert.equal(geo.delegationId, "TN-SFAX-SAKIET_EZZIT");
  assert.equal(geo.isExactDelegation, true);
  assert.ok(geo.coords.latitude && geo.coords.longitude);
});

test("GeoRegistry : Résolution d'un nom arabe ('ساقية الزيت')", () => {
  const geo = resolveGeoLocation("ساقية الزيت");
  assert.ok(geo);
  assert.equal(geo.governorateId, "TN-SFAX");
  assert.equal(geo.delegationId, "TN-SFAX-SAKIET_EZZIT");
});

test("GeoRegistry : Résolution d'une translittération ('sakiet eddaier')", () => {
  const geo = resolveGeoLocation("sakiet eddaier");
  assert.ok(geo);
  assert.equal(geo.governorateId, "TN-SFAX");
  assert.equal(geo.delegationId, "TN-SFAX-SAKIET_EDDAIER");
});

test("GeoRegistry : Résolution des localités périphériques (Gafsa, Sidi Bouzid, Gabès)", () => {
  const gafsa = resolveGeoLocation("Gafsa");
  assert.ok(gafsa);
  assert.equal(gafsa.governorateId, "TN-GAFSA");

  const sidiBouzid = resolveGeoLocation("سيدي بوزيد");
  assert.ok(sidiBouzid);
  assert.equal(sidiBouzid.governorateId, "TN-SIDI_BOUZID");

  const gabes = resolveGeoLocation("Gabès");
  assert.ok(gabes);
  assert.equal(gabes.governorateId, "TN-GABES");
});

test("GeoRegistry : Ville inconnue retourne null sans planter", () => {
  const geo = resolveGeoLocation("VilleImaginaire1234");
  assert.equal(geo, null);
});

test("Distance GPS : Deux activités dans des délégations différentes mais proches", () => {
  const sfaxCentre = TUNISIA_GOVERNORATES["TN-SFAX"].delegations["TN-SFAX-VILLE"].coords;
  const sakietEzzit = TUNISIA_GOVERNORATES["TN-SFAX"].delegations["TN-SFAX-SAKIET_EZZIT"].coords;

  const distance = calculateHaversineDistanceKm(sfaxCentre, sakietEzzit);
  assert.ok(distance !== null);
  // La distance entre Sfax Ville et Sakiet Ezzit est d'environ 6.4 km
  assert.ok(distance > 4 && distance < 10);
  // Doit recevoir des points de proximité (palier 10 km)
  assert.equal(getProximityScore(distance), 2);
});

test("Distance GPS : Deux activités dans le même gouvernorat mais éloignées", () => {
  const sfaxCentre = TUNISIA_GOVERNORATES["TN-SFAX"].delegations["TN-SFAX-VILLE"].coords;
  const mahres = TUNISIA_GOVERNORATES["TN-SFAX"].delegations["TN-SFAX-MAHRES"].coords;

  const distance = calculateHaversineDistanceKm(sfaxCentre, mahres);
  assert.ok(distance !== null);
  // La distance entre Sfax Ville et Mahrès est d'environ 33 km
  assert.ok(distance > 25 && distance < 45);
  // Au-delà de 20 km : 0 point de proximité
  assert.equal(getProximityScore(distance), 0);
});

test("Distance GPS : Absence de coordonnées GPS retourne null sans erreur", () => {
  const distance = calculateHaversineDistanceKm(null, { latitude: 36.8, longitude: 10.1 });
  assert.equal(distance, null);
  assert.equal(getProximityScore(distance), 0);
});

test("Distance GPS : Paliers de proximité Haversine", () => {
  assert.equal(getProximityScore(0.5), 4); // <= 1 km : hyper-proximité
  assert.equal(getProximityScore(3.2), 3); // <= 5 km : quartier
  assert.equal(getProximityScore(8.5), 2); // <= 10 km : agglomération
  assert.equal(getProximityScore(18.0), 1); // <= 20 km : rayon étendu
  assert.equal(getProximityScore(25.0), 0); // > 20 km : éloigné
});
