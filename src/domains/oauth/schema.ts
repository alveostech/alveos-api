import { JSONSchema7 } from "json-schema"
import { OAUTH_SCOPE } from "$types/oauth"

// What the frontend's /oauth/authorize page needs to know about a pending authorization request
export const oauthInteractionSchema: JSONSchema7 = {
  $id: "oauthInteractionSchema",
  type: "object",
  properties: {
    uid: { type: "string" },
    // "login": the user only has to be signed in to the app; "consent": they pick the scopes to grant
    prompt: { type: "string", enum: ["login", "consent"] },
    client: {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { type: "string" },
      },
      required: ["id", "name"],
      additionalProperties: false,
    },
    // the scopes awaiting the user's decision (empty on the login prompt)
    scopes: { type: "array", items: { type: "string", enum: Object.values(OAUTH_SCOPE) } },
  },
  required: ["uid", "prompt", "client", "scopes"],
  additionalProperties: false,
}

// Where the browser goes next, back to the OIDC provider to continue the authorization
export const oauthRedirectSchema: JSONSchema7 = {
  $id: "oauthRedirectSchema",
  type: "object",
  properties: {
    redirectTo: { type: "string" },
  },
  required: ["redirectTo"],
  additionalProperties: false,
}

export const schemas = [oauthInteractionSchema, oauthRedirectSchema]
