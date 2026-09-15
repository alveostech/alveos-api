import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListUsersRoute from "./listUsers"
import registerGetUserRoute from "./getUser"

const prefix = "/users"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListUsersRoute(instance)
    registerGetUserRoute(instance)
  }, { prefix })
}
