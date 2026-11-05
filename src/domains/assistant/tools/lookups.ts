import service from "$utils/service"

const departmentsService = service("departments")
const issuesService = service("issues")

const KEY_PATTERN = /^([A-Za-z0-9]+)-(\d+)$/

/** The issue a key (e.g. SUP-12) names in the organization, whoever can see it: callers check access. */
export const findIssueByKey = async(organizationId: number, key: string) => {
  const match = KEY_PATTERN.exec(key.trim())
  if (!match) {
    return null
  }
  const [department] = await departmentsService.list({ where: { organizationId, issuePrefix: (match[1] ?? "").toUpperCase() }, columns: { id: true }, limit: 1 })
  if (!department) {
    return null
  }
  const [issue] = await issuesService.list({
    where: { departmentId: department.id, number: Number(match[2]) },
    columns: { id: true, departmentId: true, title: true, number: true },
    limit: 1,
  })
  return issue ?? null
}
