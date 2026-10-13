import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListUsersRoute from "./listUsers"
import registerGetUserRoute from "./getUser"
import registerUpdateMyProfileRoute from "./updateMyProfile"
import registerChangeMyPasswordRoute from "./changeMyPassword"
import registerEndMyOtherSessionsRoute from "./endMyOtherSessions"
import registerGetMyStatsRoute from "./getMyStats"

const prefix = "/users"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListUsersRoute(instance)
    registerGetUserRoute(instance)
    registerUpdateMyProfileRoute(instance)
    registerChangeMyPasswordRoute(instance)
    registerEndMyOtherSessionsRoute(instance)
    registerGetMyStatsRoute(instance)
  }, { prefix })
}
