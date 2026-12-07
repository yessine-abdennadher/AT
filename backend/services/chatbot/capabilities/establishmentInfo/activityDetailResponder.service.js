/**
 * Extrait des faits structurés d'une fiche. Aucune phrase ici : la couche `responses/` formate.
 */
export function extractActivityFacts(intent, activity) {
  if (!activity) return { available: false, values: {} };
  const pick = (obj) => {
    const values = Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)));
    return { available: Object.keys(values).length > 0, values };
  };
  switch (intent) {
    case "ASK_OPENING_HOURS":
      return pick({ openingTime: activity.openingTime, closingTime: activity.closingTime, openDays: activity.openDays });
    case "ASK_MENU_OR_PRICE": {
      const sections = Array.isArray(activity.menu?.sections) ? activity.menu.sections : [];
      const allItems = sections.flatMap((s) => (Array.isArray(s.items) ? s.items : []));
      const sortedItems = [...allItems].sort((a, b) => {
        const scoreA = (a.isSignature ? 3 : 0) + (a.isPopular ? 2 : 0) + (a.isSpecialty ? 1 : 0);
        const scoreB = (b.isSignature ? 3 : 0) + (b.isPopular ? 2 : 0) + (b.isSpecialty ? 1 : 0);
        return scoreB - scoreA;
      });
      const menuItems = sortedItems.slice(0, 3).map((item) => ({
        name: item.name,
        nameAr: item.nameAr || item.name,
        price: item.price,
      }));
      const itemPrices = allItems.map((i) => Number(i.price)).filter(Number.isFinite);
      const derivedMin = itemPrices.length ? Math.min(...itemPrices) : undefined;
      const derivedMax = itemPrices.length ? Math.max(...itemPrices) : undefined;
      return pick({
        menuUrl: activity.menu?.pdfUrl || activity.menuUrl,
        menuImageUrl: activity.menu?.images?.[0] || activity.menuImageUrl,
        menuItems: menuItems.length ? menuItems : undefined,
        priceMin: activity.priceMin ?? derivedMin,
        priceMax: activity.priceMax ?? derivedMax,
        price: activity.price,
      });
    }
    case "ASK_LOCATION_OR_MAPS": {
      const coords = activity.coordinates;
      const derivedMapsUrl =
        coords?.latitude && coords?.longitude
          ? `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`
          : undefined;
      return pick({
        address: activity.address,
        city: activity.city,
        mapsUrl: activity.mapsUrl || derivedMapsUrl,
        locationName: activity.locationName,
      });
    }
    case "ASK_CONTACT_OR_SOCIAL":
      return pick({
        phone: activity.phone,
        whatsapp: activity.whatsapp ? String(activity.whatsapp).replace(/[^0-9]/g, "") : undefined,
        instagram: activity.instagram,
        facebook: activity.facebook,
        tiktok: activity.tiktok,
        coordinates: activity.coordinates,
        mapsUrl: activity.mapsUrl,
      });
    case "ASK_AMENITIES": {
      const list = [...(Array.isArray(activity.amenities) ? activity.amenities : [])];
      if (activity.hasAirConditioning && !list.includes("climatisation")) list.push("climatisation");
      if (activity.hasPowerBackup && !list.includes("électricité de secours")) list.push("électricité de secours");
      if (activity.parkingAccess && activity.parkingAccess !== "none" && !list.includes("parking")) list.push("parking");
      if (activity.wifiQuality && activity.wifiQuality !== "none" && !list.includes("wifi")) list.push("wifi");
      return pick({ amenities: list.length ? list : undefined });
    }
    default:
      return { available: false, values: {} };
  }
}

