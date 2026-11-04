import { JsonSchemaFastifyInstance } from "$types"
import registerAskAssistantRoute from "./askAssistant"
import registerAskAssistantStreamRoute from "./askAssistantStream"

const prefix = "/assistant"

export default (server: JsonSchemaFastifyInstance) => {
  server.register(async instance => {
    registerAskAssistantRoute(instance)
    registerAskAssistantStreamRoute(instance)
  }, { prefix })
}
