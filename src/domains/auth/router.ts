import { JsonSchemaFastifyInstance } from "$types"
import registerSignupRoute from "./signup"
import registerLoginRoute from "./login"
import registerLogoutRoute from "./logout"
import registerMeRoute from "./me"

const prefix = "/auth"

export default (server: JsonSchemaFastifyInstance) => {
  server.register(async instance => {
    registerSignupRoute(instance)
    registerLoginRoute(instance)
    registerLogoutRoute(instance)
    registerMeRoute(instance)
  }, { prefix })
}
