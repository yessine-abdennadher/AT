const PENDING_QUESTION_TTL_TURNS = 2;

/**
 * Projection compacte de l'état pour la couche de compréhension/orchestration.
 */
export function projectMemoryFrame(state) {
  const turnCount = state.history?.length || 0;
  const pq = state.pendingQuestion;
  const isPendingExpired =
    pq && Number.isFinite(pq.turnIssued) && turnCount - pq.turnIssued > PENDING_QUESTION_TTL_TURNS;

  return Object.freeze({
    status: state.status,
    preferredLanguage: state.preferredLanguage || null,
    activeConstraints: state.activeConstraints,
    focusedActivityId: state.focusedActivityId,
    lastResultIds: (state.lastResults?.length ? state.lastResults.map((r) => r.id) : state.lastResultIds) || [],
    lastResults: state.lastResults || [],
    shownActivityIds: state.shownActivityIds || [],
    pendingQuestion: isPendingExpired ? null : pq || null,
    hasPlan: Boolean(state.plan),
    planStatus: state.plan?.status || null,
    turnCount,
  });
}
