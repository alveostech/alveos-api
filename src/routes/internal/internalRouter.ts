import { JsonSchemaFastifyInstance } from "$types"
import registerListUsersRoute from "./listUsers"
import registerListOrganizationsRoute from "./listOrganizations"
import registerLoginAsRoute from "./loginAs"

const prefix = "/internal"

export default (server: JsonSchemaFastifyInstance) => {
  server.register(async instance => {
    registerListUsersRoute(instance)
    registerListOrganizationsRoute(instance)
    registerLoginAsRoute(instance)
  }, { prefix })
}
