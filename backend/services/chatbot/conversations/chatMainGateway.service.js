import mongoose from "mongoose";
import { getElectricityAlertStatus } from "../../systemSetting.service.js";
import { normalizeChatText } from "../understanding/normalization/chatTextNormalizer.service.js";
import { matchFastPath } from "../understanding/fastPath/chatFastPathMatcher.service.js";
import { classifyTurn } from "../understanding/classification/chatClassification.facade.js";
import { matchSemanticIntent } from "../understanding/semantic/chatSemanticIntentMatcher.service.js";
import { classifyIntentWithLlm } from "../understanding/llm/chatLlmIntentClassifier.service.js";
import { SEMANTIC_THRESHOLDS } from "../understanding/semantic/config/semanticThresholds.config.js";
import { arbitrateUnderstanding } from "../understanding/arbiter/chatUnderstandingArbiter.service.js";
import { createInitialState, normalizeState } from "../memory/conversation/chatWorkflowStateSchema.service.js";
import { projectMemoryFrame } from "../memory/conversation/chatMemoryFrameProjector.service.js";
import { appendTurn } from "../memory/conversation/chatConversationHistory.service.js";
import { recordResponseUsage } from "../memory/recommendations/chatResponseUsageMemory.service.js";
import { createMongoStateStore } from "../memory/persistence/chatSessionStatePersistence.service.js";
import { withTurnLock } from "../memory/persistence/chatSessionTurnLock.service.js";
import { createMongoActivityRepository } from "../capabilities/recommendations/activityRepository.mongo.js";
import { loadUserPreferenceProfile } from "../capabilities/personalization/userPreferenceProfile.service.js";
import { evaluateChatSafety } from "../capabilities/safety/chatSafety.service.js";
import { validateChatResponseDto } from "../responses/validation/chatResponseDtoValidator.service.js";
import { outputGuard } from "../guards/outputGuard.service.js";
import { runExplorerTurn } from "./explorer/chatExplorerOrchestrator.service.js";

// Les intentions partenaire sont redirigées vers l'aide générale (chatbot dédié aux utilisateurs/explorateurs).
const PARTNER_INTENTS = new Set(["PARTNER_MANAGE_ACTIVITY", "PARTNER_HOURS_HELP", "PARTNER_PROMOTION_HELP"]);

let cachedElectricityAlert = { value: false, expiresAt: 0 };
async function readElectricityAlertCached() {
  const now = Date.now();
  if (now < cachedElectricityAlert.expiresAt) return cachedElectricityAlert.value;
  let value = false;
  if (mongoose.connection?.readyState === 1) {
    try {
      value = Boolean(await getElectricityAlertStatus());
    } catch {
      value = false;
    }
  }
  cachedElectricityAlert = { value, expiresAt: now + 30_000 };
  return value;
}

/**
 * Point d'entrée unique du chatbot :
 * TurnLock -> Memory -> Understanding (FastPath -> Classification -> MiniLM -> Gemini/Groq Intent Classifier)
 * -> Explorer Orchestrator -> Controlled Responses Pool -> Guards -> DTO.
 */
export function createChatMainGateway({
  repository = createMongoActivityRepository(),
  stateStore = createMongoStateStore(),
  llmIntentClassifier = classifyIntentWithLlm,
  compose = {},
} = {}) {
  const processTurn = async ({ sessionId, text, userContext = {} }) => {
    const turnStart = performance.now();
    // 0. Filtrage de sécurité en amont (0 LLM)
    const safety = evaluateChatSafety(text, userContext.lang || "fr");
    if (!safety.isSafe) {
      return validateChatResponseDto({
        sender: "bot",
        text: safety.fallbackText,
        suggestions: safety.suggestions,
        metadata: { guardFlags: [safety.flag] },
      });
    }

    const state = normalizeState(
      userContext.sessionState !== undefined
        ? userContext.sessionState
        : await stateStore.get(sessionId)
    ) || createInitialState();
    if (
      state.pendingQuestion &&
      Number.isFinite(state.pendingQuestion.turnIssued) &&
      (state.history?.length || 0) - state.pendingQuestion.turnIssued > 2
    ) {
      state.pendingQuestion = null;
    }
    const memory = projectMemoryFrame(state);

    const normalized = normalizeChatText(text);
    const fastPath = matchFastPath(normalized);
    const classification = classifyTurn({ normalized, memory });
    const semantic = matchSemanticIntent(normalized.normalizedText);

    const needsLlmIntent =
      !fastPath.matched &&
      !fastPath.ruleMatched &&
      !classification.detailIntent &&
      !classification.hasConstraints &&
      classification.dialogueAct !== "RESET" &&
      (!semantic.intent || semantic.confidence < SEMANTIC_THRESHOLDS.MEDIUM_CONFIDENCE);

    const llmClassification = needsLlmIntent
      ? await llmIntentClassifier({
          text: normalized.originalText || text,
          context: {
            activeCity: memory.activeConstraints?.city || null,
            pendingField: memory.pendingQuestion?.field || null,
          },
        })
      : null;

    let understanding = arbitrateUnderstanding({
      normalized,
      fastPath,
      classification,
      semantic,
      llmClassification,
      memory,
    });
    if (PARTNER_INTENTS.has(understanding.intent) && userContext.role !== "partner" && userContext.role !== "admin") {
      understanding = { ...understanding, intent: "HELP_GENERAL" };
    }

    // Détection des puces rapides "Toutes les sorties" et "Autre zone"
    const normLower = (normalized.normalizedText || "").toLowerCase();
    const isShowAllChip =
      normLower.includes("toutes les sorties") ||
      normLower.includes("kol el kharjet") ||
      normLower.includes("كل الانشطة") ||
      normLower.includes("كل الأنشطة") ||
      normLower.includes("all outings");

    const isOtherZoneChip =
      normLower.includes("autre zone") ||
      normLower.includes("zone o5ra") ||
      normLower.includes("منطقة اخرى") ||
      normLower.includes("منطقة أخرى") ||
      normLower.includes("other area");

    if (isShowAllChip) {
      understanding = {
        ...understanding,
        intent: "DISCOVER_ACTIVITIES",
        constraints: {
          ...understanding.constraints,
          category: null,
          categories: [],
          budgetLevel: null,
          situation: null,
          group: null,
          mood: null,
          neighborhood: null,
          neighborhoods: [],
          _resetFields: [
            "category",
            "categories",
            "budgetLevel",
            "maxBudget",
            "situation",
            "group",
            "mood",
            "neighborhood",
            "neighborhoods",
            "hasPromo",
            "hasEvent",
          ],
        },
      };
    } else if (isOtherZoneChip) {
      understanding = {
        ...understanding,
        intent: "RESET_SEARCH",
        constraints: {
          ...understanding.constraints,
          neighborhood: null,
          neighborhoods: [],
          _resetFields: [
            "category",
            "categories",
            "budgetLevel",
            "maxBudget",
            "situation",
            "group",
            "mood",
            "neighborhood",
            "neighborhoods",
            "hasPromo",
            "hasEvent",
          ],
        },
      };
    }

    // Si la ville n'a pas été explicitement mentionnée mais que l'utilisateur a une ville connue
    if (
      !understanding.constraints?.city &&
      (userContext.userCity || state.activeConstraints?.city)
    ) {
      const activeCity = state.activeConstraints?.city || userContext.userCity || null;
      if (activeCity) {
        understanding = {
          ...understanding,
          constraints: { ...understanding.constraints, city: activeCity },
        };
      }
    }

    const [electricityAlertActive, userProfile] = await Promise.all([
      userContext.electricityAlertActive !== undefined
        ? Boolean(userContext.electricityAlertActive)
        : readElectricityAlertCached(),
      userContext.userId ? loadUserPreferenceProfile(userContext.userId) : null,
    ]);

    const result = await runExplorerTurn({
      understanding: { ...understanding, originalText: text },
      state,
      repository,
      compose: { ...compose, electricityAlertActive },
      hasGps: Boolean(userContext.hasGps || userContext.coords),
      userCoords: userContext.coords || null,
      userContext,
      userProfile,
    });
    const { resolution, message } = result.composed;

    let next = recordResponseUsage(result.state, {
      intentKey: resolution.intentKey,
      lang: resolution.lang,
      variantId: resolution.variantId,
    });
    next = { ...next, preferredLanguage: understanding.language };
    next = appendTurn(next, {
      userText: text.slice(0, 300),
      intent: understanding.intent,
      source: understanding.source,
      status: next.status,
    });
    if (!userContext.persistInline) {
      await stateStore.set(sessionId, next);
    }

    const trace = {
      understanding: {
        source: understanding.source,
        intent: understanding.intent,
        confidence: understanding.confidence,
        language: understanding.language,
        isAradarja: Boolean(normalized.isAradarja),
        usedMiniLm: Boolean(semantic?.intent && semantic.confidence >= SEMANTIC_THRESHOLDS.FALLBACK_THRESHOLD),
        miniLmScore: semantic?.confidence ? Number(semantic.confidence.toFixed(3)) : 0,
        miniLmIntent: semantic?.intent || null,
        usedLlm: Boolean(needsLlmIntent && llmClassification?.intent),
        llmModel: llmClassification?.model || null,
        llmIntent: llmClassification?.intent || null,
        extractedConstraints: understanding.constraints,
      },
      memory: {
        status: next.status,
        activeConstraints: next.activeConstraints,
        pendingQuestion: next.pendingQuestion,
        shownActivityCount: next.shownActivityIds?.length || 0,
      },
      actionPlan: {
        hasPlan: Boolean(next.plan),
        planStatus: next.plan?.status || null,
        stepsCount: next.plan?.steps?.length || 0,
        steps: (next.plan?.steps || []).map((s) => ({
          id: s.id,
          category: s.category,
          activityName: s.activityName,
          status: s.status,
        })),
      },
    };

    const enrichedMessage = {
      ...message,
      metadata: {
        ...message.metadata,
        trace,
      },
    };

    const guarded = outputGuard(enrichedMessage, {
      activities: result.grounding,
      role: userContext.role || "explorer",
    });
    const dto = validateChatResponseDto(guarded);
    if (process.env.CHATBOT_TELEMETRY === "1") {
      console.info("[KharjaBot:Turn]", JSON.stringify({
        intent: understanding.intent,
        source: understanding.source,
        confidence: understanding.confidence,
        lang: understanding.language,
        usedLlm: Boolean(needsLlmIntent && llmClassification?.intent),
        resultCount: dto.metadata?.cards?.length || 0,
        guardFlags: dto.metadata?.guardFlags || [],
        latencyMs: Number((performance.now() - turnStart).toFixed(1)),
      }));
    }
    return userContext.persistInline ? { ...dto, _workflowState: next } : dto;
  };

  return {
    handleTurn: ({ sessionId, text, userContext = {} }) =>
      withTurnLock(sessionId, () => processTurn({ sessionId, text, userContext })),
  };
}

let defaultGateway = null;

/** Fournisseur de réponses prêt à l'emploi pour `chatMessage.controller`. */
export const chatbotReplyProvider = async ({ text, sessionId, userContext = {} }) => {
  defaultGateway ||= createChatMainGateway();
  return defaultGateway.handleTurn({ sessionId, text, userContext });
};
