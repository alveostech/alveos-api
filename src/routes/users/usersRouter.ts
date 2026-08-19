import { JsonSchemaFastifyInstance } from "$types"
import registerListUsersRoute from "./listUsers"
import registerGetUserRoute from "./getUser"

const prefix = "/users"

export default (server: JsonSchemaFastifyInstance) => {
  server.register(async instance => {
    registerListUsersRoute(instance)
    registerGetUserRoute(instance)
  }, { prefix })
}
