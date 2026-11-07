import type { STAFF_AUDIT_ACTION, StaffAuditDetails } from "$types/staff"
import service from "$utils/service"

const staffAuditLogService = service("staffAuditLog")

type StaffAction<A extends STAFF_AUDIT_ACTION> = {
  actorId: number
  action: A
  targetUserId?: number
  targetOrganizationId?: number
  details: StaffAuditDetails[A]
}

/**
 * Logs a staff action. Call it inside the action's `transaction(...)`: unlike AI metering it must not
 * be lost, so it throws with the action, and an action that fails leaves no row.
 */
export const recordStaffAction = async<A extends STAFF_AUDIT_ACTION>({ actorId, action, targetUserId, targetOrganizationId, details }: StaffAction<A>) => {
  await staffAuditLogService.insert({
    actorId,
    action,
    targetUserId: targetUserId ?? null,
    targetOrganizationId: targetOrganizationId ?? null,
    details,
  })
}
