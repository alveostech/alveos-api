import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListOrganizationsRoute from "./listOrganizations"
import registerGetOrganizationRoute from "./getOrganization"
import registerListOrganizationUsersRoute from "./listOrganizationUsers"

const prefix = "/organizations"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListOrganizationsRoute(instance)
    registerGetOrganizationRoute(instance)
    registerListOrganizationUsersRoute(instance)
  }, { prefix })
}
