const MAX_SHOWN = 60;

export function rememberShownActivities(state, items = []) {
  const entries = (Array.isArray(items) ? items : []).map((item) => {
    if (item && typeof item === "object") {
      return {
        id: String(item._id ?? item.id ?? ""),
        name: item.name || item.title || "",
      };
    }
    const id = String(item || "");
    const existing = (state.lastResults || []).find((r) => r.id === id);
    return { id, name: existing?.name || "" };
  }).filter((e) => e.id);

  const ids = entries.map((e) => e.id);
  const shown = [...new Set([...(state.shownActivityIds || []), ...ids])].slice(-MAX_SHOWN);
  return {
    ...state,
    shownActivityIds: shown,
    lastResultIds: ids,
    lastResults: entries,
  };
}

export const filterUnseen = (activities, state) => {
  const seen = new Set(state.shownActivityIds || []);
  return activities.filter((a) => !seen.has(String(a._id ?? a.id)));
};
