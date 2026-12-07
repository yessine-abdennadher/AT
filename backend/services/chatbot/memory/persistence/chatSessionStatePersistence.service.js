import mongoose from "mongoose";
export { deepMergeConstraints } from "../conversation/chatConstraintMerger.service.js";

// Store en mémoire (remplaçable par un store Mongo/Redis via l'interface get/set).
export function createInMemoryStateStore({ maxSessions = 5000, ttlMs = 6 * 60 * 60 * 1000 } = {}) {
  const map = new Map();
  const sweep = () => {
    const now = Date.now();
    for (const [key, entry] of map) if (now - entry.at > ttlMs) map.delete(key);
    while (map.size > maxSessions) map.delete(map.keys().next().value);
  };
  return {
    get: async (sessionId) => {
      const entry = map.get(sessionId);
      if (!entry) return null;
      if (Date.now() - entry.at > ttlMs) {
        map.delete(sessionId);
        return null;
      }
      return entry.state || null;
    },
    set: async (sessionId, state) => {
      map.set(sessionId, { state, at: Date.now() });
      sweep();
    },
    delete: async (sessionId) => map.delete(sessionId),
  };
}

/**
 * Store persistant MongoDB (sur `ChatSession.workflowState`) avec repli automatique en mémoire
 * lorsque Mongoose n'est pas connecté (tests unitaires / mode hors-ligne).
 */
export function createMongoStateStore({
  fallbackStore = createInMemoryStateStore({ maxSessions: 500, ttlMs: 15 * 60 * 1000 }),
} = {}) {
  return {
    get: async (sessionId) => {
      if (mongoose.connection?.readyState === 1 && sessionId) {
        try {
          const { ChatSession } = await import("../../../../models/ChatSession.js");
          const doc = await ChatSession.findOne({ sessionId }).select("workflowState").lean();
          if (doc?.workflowState) {
            await fallbackStore.set(sessionId, doc.workflowState);
            return doc.workflowState;
          }
        } catch (err) {
          console.warn("[chatSessionStatePersistence] Mongo get fallback:", err?.message || err);
        }
      }
      return fallbackStore.get(sessionId);
    },
    set: async (sessionId, state) => {
      await fallbackStore.set(sessionId, state);
      if (mongoose.connection?.readyState === 1 && sessionId) {
        try {
          const { ChatSession } = await import("../../../../models/ChatSession.js");
          await ChatSession.updateOne({ sessionId }, { $set: { workflowState: state } });
        } catch (err) {
          console.warn("[chatSessionStatePersistence] Mongo set fallback:", err?.message || err);
        }
      }
    },
    delete: async (sessionId) => {
      await fallbackStore.delete(sessionId);
      if (mongoose.connection?.readyState === 1 && sessionId) {
        try {
          const { ChatSession } = await import("../../../../models/ChatSession.js");
          await ChatSession.updateOne({ sessionId }, { $unset: { workflowState: "" } });
        } catch {
          // ignore
        }
      }
    },
  };
}
