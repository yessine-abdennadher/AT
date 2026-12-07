import { stripDiacritics, includesAny } from "../../shared/textUtils.js";

export function classifyTimeUrgency(rawText = "") {
  const text = stripDiacritics(rawText);
  if (includesAny(text, ["maintenant", "tout de suite", "now", "open now", "right now", "tawa", "taw", "mahloul", "ma7loul", "en ce moment", "ouvert", "توا", "توة", "الان", "مفتوح", "محلول"])) return "now";
  if (includesAny(text, ["ce soir", "tonight", "this evening", "ce soir la", "el lila", "lila", "الليلة", "الليله", "هالسهرة"])) return "tonight";
  if (includesAny(text, ["week end", "weekend", "week-end", "samedi", "dimanche", "saturday", "sunday", "el sbet", "el ahad", "السبت", "الاحد", "الويكاند"])) return "weekend";
  if (includesAny(text, ["demain", "tomorrow", "ghodwa", "غدوة", "غدا"])) return "tomorrow";
  return null;
}

