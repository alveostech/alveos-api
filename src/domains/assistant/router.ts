import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerAskAssistantRoute from "./askAssistant"
import registerAskAssistantStreamRoute from "./askAssistantStream"
import registerConfirmAssistantActionRoute from "./confirmAssistantAction"
import registerConfirmAssistantFileUploadRoute from "./confirmAssistantFileUpload"
import registerCreateAssistantFileRoute from "./createAssistantFile"
import registerDeleteAssistantConversationRoute from "./deleteAssistantConversation"
import registerDismissAssistantActionRoute from "./dismissAssistantAction"
import registerGetAssistantConversationRoute from "./getAssistantConversation"
import registerListAssistantConversationsRoute from "./listAssistantConversations"
import registerRenameAssistantConversationRoute from "./renameAssistantConversation"

const prefix = "/assistant"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))
  server.register(async instance => {
    registerAskAssistantRoute(instance)
    registerAskAssistantStreamRoute(instance)
    registerCreateAssistantFileRoute(instance)
    registerConfirmAssistantFileUploadRoute(instance)
    registerConfirmAssistantActionRoute(instance)
    registerDismissAssistantActionRoute(instance)
    registerListAssistantConversationsRoute(instance)
    registerGetAssistantConversationRoute(instance)
    registerRenameAssistantConversationRoute(instance)
    registerDeleteAssistantConversationRoute(instance)
  }, { prefix })
}
