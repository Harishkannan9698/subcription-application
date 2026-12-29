import {
  GEMINI_TIMEOUT_MS,
  getGeminiClient,
  getGeminiModelName,
  sanitizeGeminiErrorMessage,
} from '../config/gemini.js';
import {
  OFFER_TYPES,
  RECOMMENDATION_TYPES,
} from '../models/RetentionRecommendation.js';

function stripMarkdownFences(text = '') {
  return String(text)
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function buildRetentionPrompt(customerContext) {
  return `You are a customer retention specialist assisting an administrator for SubscribeBox (a SaaS subscription management platform).

Analyze ONLY the factual JSON customer context below and generate a helpful, respectful, personalized retention recommendation for the admin to review.

STRICT RULES:
1. Return ONLY a single valid JSON object — no markdown, no code fences, no extra prose.
2. Never invent customer history, usage metrics, or account details not present in the context.
3. Never promise unauthorized discounts, refunds, or plan changes. Keep suggestedOffer.type as "none" unless a small supportive suggestion (like an onboarding call or optional reviewable discount suggestion clearly phrased for admin approval) makes sense.
4. Never mention internal churn risk scores, risk levels, or triggered rule codes inside generatedMessage or subject.
5. Never use aggressive, guilty, or manipulative language.
6. Prioritization order when multiple rules trigger:
   - If paymentIssues.hasUnresolvedFailure is true -> prioritize "payment_recovery".
   - Else if "FALLING_USAGE" triggered -> prioritize "usage_reactivation".
   - Else if "NO_LOGIN_7_DAYS" triggered -> prioritize "engagement".
   - Else -> "loyalty" or "subscription_retention".
7. Keep email subject concise (<= 100 chars) and generatedMessage friendly and concise (2 short paragraphs max, sign off as "SubscribeBox Team").

REQUIRED JSON SHAPE:
{
  "recommendationType": "engagement | payment_recovery | usage_reactivation | loyalty | subscription_retention",
  "suggestedStrategy": "Short explanation of the strategy (max 500 chars)",
  "reason": "Clear factual reason based ONLY on the provided context (max 500 chars)",
  "suggestedOffer": {
    "type": "none | trial_extension | temporary_discount | plan_rightsizing | onboarding_session | grace_period",
    "description": "Short offer suggestion for admin review (max 250 chars)"
  },
  "subject": "Short personalized email subject (max 120 chars)",
  "generatedMessage": "Personalized customer email body (max 1800 chars, no churn score)",
  "adminNextAction": "Concrete next step for the admin (max 350 chars)"
}

CUSTOMER CONTEXT:
${JSON.stringify(customerContext, null, 2)}`;
}

/**
 * Validates and normalizes parsed JSON from Gemini before it can be stored in MongoDB.
 */
export function validateRetentionOutput(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini output must be a JSON object.');
  }

  const recommendationType = String(parsed.recommendationType || '').trim();
  if (!RECOMMENDATION_TYPES.includes(recommendationType)) {
    throw new Error(`Invalid recommendationType: "${recommendationType}".`);
  }

  const suggestedStrategy = String(parsed.suggestedStrategy || '').trim();
  const subject = String(parsed.subject || '').trim();
  const generatedMessage = String(parsed.generatedMessage || '').trim();

  if (!suggestedStrategy || !subject || !generatedMessage) {
    throw new Error(
      'Missing required fields (suggestedStrategy, subject, or generatedMessage).'
    );
  }

  const rawOfferType = String(parsed.suggestedOffer?.type || 'none').trim();
  const offerType = OFFER_TYPES.includes(rawOfferType) ? rawOfferType : 'none';
  const offerDescription =
    String(parsed.suggestedOffer?.description || 'No discount required').trim() ||
    'No discount required';

  return {
    recommendationType,
    suggestedStrategy: suggestedStrategy.slice(0, 600),
    reason: String(parsed.reason || '').trim().slice(0, 600),
    suggestedOffer: {
      type: offerType,
      description: offerDescription.slice(0, 300),
    },
    subject: subject.slice(0, 140),
    generatedMessage: generatedMessage.slice(0, 2000),
    adminNextAction: (
      String(parsed.adminNextAction || '').trim() ||
      'Review and approve the draft message before sending.'
    ).slice(0, 400),
  };
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error('Gemini API request timed out.');
      err.statusCode = 504;
      err.code = 'AI_TIMEOUT';
      reject(err);
    }, ms);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

async function callGemini(ai, model, prompt) {
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        temperature: 0.4,
        responseMimeType: 'application/json',
      },
    }),
    GEMINI_TIMEOUT_MS
  );

  return response?.text || '';
}

function normalizeGeminiError(error) {
  if (error?.code === 'GEMINI_NOT_CONFIGURED' || error?.code === 'AI_TIMEOUT') {
    return error;
  }

  const safeMsg = sanitizeGeminiErrorMessage(error?.message || 'Gemini request failed.');
  const status = error?.status || error?.statusCode;

  if (status === 429 || /rate limit|quota|resource_exhausted/i.test(safeMsg)) {
    const err = new Error('Gemini API rate limit reached. Please try again shortly.');
    err.statusCode = 429;
    err.code = 'AI_RATE_LIMITED';
    return err;
  }

  const err = new Error(`Gemini API error: ${safeMsg}`);
  err.statusCode = 502;
  err.code = 'AI_SERVICE_ERROR';
  return err;
}

/**
 * Generates and validates a structured retention recommendation via Google Gemini.
 * Attempts one controlled JSON-correction call if the initial output fails parsing/validation.
 * Accepts optional clientOverride for automated unit testing without network calls.
 */
export async function generateRetentionRecommendation(
  customerContext,
  clientOverride = null
) {
  const ai = clientOverride || getGeminiClient();
  const model = getGeminiModelName();
  const prompt = buildRetentionPrompt(customerContext);

  let rawText = '';
  try {
    rawText = await callGemini(ai, model, prompt);
  } catch (error) {
    throw normalizeGeminiError(error);
  }

  try {
    const parsed = JSON.parse(stripMarkdownFences(rawText));
    return {
      recommendation: validateRetentionOutput(parsed),
      modelUsed: model,
    };
  } catch (firstParseError) {
    // Controlled single repair attempt when model returns malformed JSON.
    const repairPrompt = `Fix the following response into a single valid JSON object matching the required retention recommendation schema. Return JSON only.\n\nValidation error: ${firstParseError.message}\n\nOriginal response:\n${rawText.slice(0, 3000)}`;

    try {
      const repairedText = await callGemini(ai, model, repairPrompt);
      const parsedRepaired = JSON.parse(stripMarkdownFences(repairedText));
      return {
        recommendation: validateRetentionOutput(parsedRepaired),
        modelUsed: model,
      };
    } catch (repairError) {
      const safeErr = new Error(
        `Gemini returned malformed recommendation output: ${sanitizeGeminiErrorMessage(repairError.message)}`
      );
      safeErr.statusCode = 502;
      safeErr.code = 'AI_INVALID_OUTPUT';
      throw safeErr;
    }
  }
}

