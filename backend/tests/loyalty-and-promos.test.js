import assert from "node:assert/strict";
import { verifyLoyaltyPin, extractCustomerPassCode } from "../services/loyalty.service.js";
import { Activity } from "../models/Activity.js";
import { LoyaltyCard } from "../models/LoyaltyCard.js";
import { stampLoyaltyCard, redeemLoyaltyReward } from "../services/loyalty.service.js";

console.log("Lancement des tests Fidélité & Promotions Multi-Types...");

// 1. Test verifyLoyaltyPin - programme inactif
{
  assert.throws(
    () => verifyLoyaltyPin({ isActive: false, cashierPin: "1234" }, "1234"),
    (err) => err.statusCode === 400
  );
  console.log("  [1/6] Blocage si programme fidélité inactif : OK");
}

// 2. Test verifyLoyaltyPin - PIN incorrect
{
  assert.throws(
    () => verifyLoyaltyPin({ isActive: true, cashierPin: "5678" }, "1234"),
    (err) => err.statusCode === 403
  );
  console.log("  [2/6] Blocage si PIN caisse incorrect (403) : OK");
}

// 3. Test verifyLoyaltyPin - PIN valide
{
  verifyLoyaltyPin({ isActive: true, cashierPin: "4321" }, "4321");
  console.log("  [3/6] Validation réussie avec PIN exact : OK");
}

// 4. Test sécurité schéma Mongoose : cashierPin est select: false
{
  const schemaPath = Activity.schema.path("loyaltyProgram.cashierPin");
  assert.equal(schemaPath.options.select, false, "cashierPin doit avoir select: false");
  console.log("  [4/6] Sécurité schéma : cashierPin masqué par défaut (select: false) : OK");
}

// 5. Test schéma promotion supporte offerType multi-formats
{
  const offerTypePath = Activity.schema.path("promotion.offerType");
  assert.ok(offerTypePath, "promotion.offerType doit exister dans le schéma");
  assert.deepEqual(
    offerTypePath.enumValues,
    ["percentage", "bogo", "bundle", "gift", "custom"],
    "Les 5 types d'offres doivent être supportés"
  );
  console.log("  [5/6] Schéma Promotion multi-types validé : OK");
}

// 6. Test flux complet Stamp -> Blocage Redeem -> 5ème Stamp -> Redeem réussi
{
  const origFindById = Activity.findById;
  const origFindOne = LoyaltyCard.findOne;
  const origSave = LoyaltyCard.prototype.save;

  let storedCard = null;

  Activity.findById = () => ({
    select: async () => ({
      _id: "act-1",
      name: "Café Test",
      loyaltyProgram: {
        isActive: true,
        requiredStamps: 5,
        rewardType: "free",
        rewardDiscountPercent: 100,
        rewardLabel: "6ème café offert",
        cashierPin: "9999",
      },
    }),
  });

  LoyaltyCard.findOne = async () => storedCard;
  LoyaltyCard.prototype.save = async function () {
    storedCard = this;
    return this;
  };

  try {
    // Simuler 4 passages
    for (let i = 1; i <= 4; i++) {
      const res = await stampLoyaltyCard({ userId: "user-1", activityId: "act-1", pin: "9999" });
      assert.equal(res.card.stampsCount, i);
      assert.equal(res.rewardReady, false);
    }

    // Tenter de réclamer à 4/5 -> doit échouer (400)
    await assert.rejects(
      () => redeemLoyaltyReward({ userId: "user-1", activityId: "act-1", pin: "9999" }),
      (err) => err.statusCode === 400
    );

    // 5ème passage -> rewardReady = true
    const fifth = await stampLoyaltyCard({ userId: "user-1", activityId: "act-1", pin: "9999" });
    assert.equal(fifth.card.stampsCount, 5);
    assert.equal(fifth.rewardReady, true);

    // Réclamer le 6ème offert -> reset à 0 et rewardsRedeemed = 1
    const redeemed = await redeemLoyaltyReward({ userId: "user-1", activityId: "act-1", pin: "9999" });
    assert.equal(redeemed.card.stampsCount, 0);
    assert.equal(redeemed.card.rewardsRedeemed, 1);
    assert.equal(redeemed.rewardReady, false);

    console.log("  [6/6] Flux complet 5 passages + 6ème offert + reset : OK");
  } finally {
    Activity.findById = origFindById;
    LoyaltyCard.findOne = origFindOne;
    LoyaltyCard.prototype.save = origSave;
  }
}

// 7. Test extractCustomerPassCode (Code brut, #PASS, Email, QR JSON, QR URL)
{
  assert.equal(extractCustomerPassCode("a8f3c1"), "A8F3C1");
  assert.equal(extractCustomerPassCode("PASS #a8f3c1"), "A8F3C1");
  assert.equal(extractCustomerPassCode("#A8F3C1"), "A8F3C1");
  assert.equal(extractCustomerPassCode("Client@Hamla.tn"), "client@hamla.tn");
  assert.equal(
    extractCustomerPassCode('{"type":"hamla_digital_pass","activityId":"123","code":"b4c9d2"}'),
    "B4C9D2"
  );
  assert.equal(
    extractCustomerPassCode("https://hamla.tn/pass/E7A102?venue=act-1"),
    "E7A102"
  );
  console.log("  [7/7] Extraction Code Pass & QR Code (tous formats) : OK");
}

console.log("Tous les tests Fidélité & Promotions Backend ont réussi !");
