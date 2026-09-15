import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListOrganizationDepartmentsRoute from "./listOrganizationDepartments"
import registerGetDepartmentRoute from "./getDepartment"
import registerListDepartmentUsersRoute from "./listDepartmentUsers"

const prefix = "/departments"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListOrganizationDepartmentsRoute(instance)
    registerGetDepartmentRoute(instance)
    registerListDepartmentUsersRoute(instance)
  }, { prefix })
}
