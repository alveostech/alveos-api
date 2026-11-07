import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerAskAssistantRoute from "./askAssistant"
import registerAskAssistantStreamRoute from "./askAssistantStream"
import registerConfirmAssistantActionRoute from "./confirmAssistantAction"
import registerConfirmAssistantFileUploadRoute from "./confirmAssistantFileUpload"
import registerCreateAssistantFileRoute from "./createAssistantFile"
import registerDeleteAssistantConversationRoute from "./deleteAssistantConversation"
import registerDismissAssistantActionRoute from "./dismissAssistantAction"
import registerGetAssistantFilesRoute from "./getAssistantFiles"
import registerGetAssistantConversationRoute from "./getAssistantConversation"
import registerListAssistantConversationsRoute from "./listAssistantConversations"
import registerNameAssistantFileSpeakersRoute from "./nameAssistantFileSpeakers"
import registerRenameAssistantConversationRoute from "./renameAssistantConversation"
import registerSearchAssistantMentionsRoute from "./searchAssistantMentions"
import registerStopAssistantExchangeRoute from "./stopAssistantExchange"
import registerStreamAssistantExchangeRoute from "./streamAssistantExchange"

const prefix = "/assistant"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))
  server.register(async instance => {
    registerAskAssistantRoute(instance)
    registerAskAssistantStreamRoute(instance)
    registerStreamAssistantExchangeRoute(instance)
    registerStopAssistantExchangeRoute(instance)
    registerCreateAssistantFileRoute(instance)
    registerConfirmAssistantFileUploadRoute(instance)
    registerGetAssistantFilesRoute(instance)
    registerNameAssistantFileSpeakersRoute(instance)
    registerConfirmAssistantActionRoute(instance)
    registerDismissAssistantActionRoute(instance)
    registerListAssistantConversationsRoute(instance)
    registerSearchAssistantMentionsRoute(instance)
    registerGetAssistantConversationRoute(instance)
    registerRenameAssistantConversationRoute(instance)
    registerDeleteAssistantConversationRoute(instance)
  }, { prefix })
}
