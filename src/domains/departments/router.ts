import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListOrganizationDepartmentsRoute from "./listOrganizationDepartments"
import registerGetDepartmentRoute from "./getDepartment"
import registerListDepartmentUsersRoute from "./listDepartmentUsers"
import registerCreateDepartmentRoute from "./createDepartment"
import registerUpdateDepartmentRoute from "./updateDepartment"
import registerDeleteDepartmentRoute from "./deleteDepartment"
import registerArchiveDepartmentRoute from "./archiveDepartment"
import registerRestoreDepartmentRoute from "./restoreDepartment"
import registerAddDepartmentUsersRoute from "./addDepartmentUsers"
import registerUpdateDepartmentUserRoute from "./updateDepartmentUser"
import registerRemoveDepartmentUserRoute from "./removeDepartmentUser"

const prefix = "/departments"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListOrganizationDepartmentsRoute(instance)
    registerGetDepartmentRoute(instance)
    registerListDepartmentUsersRoute(instance)
    registerCreateDepartmentRoute(instance)
    registerUpdateDepartmentRoute(instance)
    registerDeleteDepartmentRoute(instance)
    registerArchiveDepartmentRoute(instance)
    registerRestoreDepartmentRoute(instance)
    registerAddDepartmentUsersRoute(instance)
    registerUpdateDepartmentUserRoute(instance)
    registerRemoveDepartmentUserRoute(instance)
  }, { prefix })
}
