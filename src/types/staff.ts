// What a staff member did from the staff dashboard: one StaffAuditLog row each
export enum STAFF_AUDIT_ACTION {
  // a new account invited as staff, or an existing one made staff
  STAFF_INVITED = "STAFF_INVITED",
  STAFF_INVITE_RESENT = "STAFF_INVITE_RESENT",
  // a pending invite withdrawn, or staff taken away from an account
  STAFF_REVOKED = "STAFF_REVOKED",
}

/**
 * What each action keeps besides its target. The email is kept because the account can be gone
 * (a withdrawn invite deletes it), and the log must still say who it was about.
 */
export type StaffAuditDetails = {
  [STAFF_AUDIT_ACTION.STAFF_INVITED]: { email: string, existingAccount: boolean }
  [STAFF_AUDIT_ACTION.STAFF_INVITE_RESENT]: { email: string }
  [STAFF_AUDIT_ACTION.STAFF_REVOKED]: { email: string, pendingInvite: boolean }
}
