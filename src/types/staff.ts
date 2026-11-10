// What a staff member did from the staff dashboard: one StaffAuditLog row each
export enum STAFF_AUDIT_ACTION {
  // a new account invited as staff, or an existing one made staff
  STAFF_INVITED = "STAFF_INVITED",
  STAFF_INVITE_RESENT = "STAFF_INVITE_RESENT",
  // a pending invite withdrawn, or staff taken away from an account
  STAFF_REVOKED = "STAFF_REVOKED",
  // a model's price set or changed
  AI_MODEL_PRICE_SET = "AI_MODEL_PRICE_SET",
  // an account blocked or unblocked platform-wide
  USER_BLOCKED = "USER_BLOCKED",
  USER_UNBLOCKED = "USER_UNBLOCKED",
  // an organization made read-only, or given back
  ORGANIZATION_BLOCKED = "ORGANIZATION_BLOCKED",
  ORGANIZATION_UNBLOCKED = "ORGANIZATION_UNBLOCKED",
  // a system prompt's draft saved, a version made the one in use, or the prompt put back to its default
  AI_PROMPT_DRAFT_SAVED = "AI_PROMPT_DRAFT_SAVED",
  AI_PROMPT_ACTIVATED = "AI_PROMPT_ACTIVATED",
  AI_PROMPT_RESET = "AI_PROMPT_RESET",
  // an organization's monthly allowance and overage set, or credits granted for the month
  CREDIT_PLAN_SET = "CREDIT_PLAN_SET",
  CREDITS_GRANTED = "CREDITS_GRANTED",
}

/**
 * What each action keeps besides its target. The email is kept because the account can be gone
 * (a withdrawn invite deletes it), and the log must still say who it was about.
 */
export type StaffAuditDetails = {
  [STAFF_AUDIT_ACTION.STAFF_INVITED]: { email: string, existingAccount: boolean }
  [STAFF_AUDIT_ACTION.STAFF_INVITE_RESENT]: { email: string }
  [STAFF_AUDIT_ACTION.STAFF_REVOKED]: { email: string, pendingInvite: boolean }
  // the price before is null for a model priced for the first time; amounts in micro-USD
  [STAFF_AUDIT_ACTION.AI_MODEL_PRICE_SET]: { modelId: string, before: AiModelPriceDetails | null, after: AiModelPriceDetails }
  [STAFF_AUDIT_ACTION.USER_BLOCKED]: { email: string, reason: string }
  [STAFF_AUDIT_ACTION.USER_UNBLOCKED]: { email: string }
  [STAFF_AUDIT_ACTION.ORGANIZATION_BLOCKED]: { name: string, reason: string }
  // the reason it had been blocked for
  [STAFF_AUDIT_ACTION.ORGANIZATION_UNBLOCKED]: { name: string, reason: string | null }
  // the organization, when it's the organization's own prompt (null: the global one)
  [STAFF_AUDIT_ACTION.AI_PROMPT_DRAFT_SAVED]: { promptKey: string, versionId: number }
  [STAFF_AUDIT_ACTION.AI_PROMPT_ACTIVATED]: { promptKey: string, versionId: number, previousVersionId: number | null }
  [STAFF_AUDIT_ACTION.AI_PROMPT_RESET]: { promptKey: string, previousVersionId: number | null }
  [STAFF_AUDIT_ACTION.CREDIT_PLAN_SET]: { before: CreditPlanDetails, after: CreditPlanDetails }
  [STAFF_AUDIT_ACTION.CREDITS_GRANTED]: { credits: number, reason: string, grantId: number }
}

type CreditPlanDetails = { monthlyCredits: number | null, overageEnabled: boolean, overageCapCredits: number | null }

type AiModelPriceDetails = { inputMicroUsdPerMTok: number, outputMicroUsdPerMTok: number, audioMicroUsdPerMinute: number | null }
