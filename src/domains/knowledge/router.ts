import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListKnowledgeFoldersRoute from "./listKnowledgeFolders"
import registerCreateKnowledgeFolderRoute from "./createKnowledgeFolder"
import registerRenameKnowledgeFolderRoute from "./renameKnowledgeFolder"
import registerDeleteKnowledgeFolderRoute from "./deleteKnowledgeFolder"
import registerCountKnowledgeFolderContentsRoute from "./countKnowledgeFolderContents"
import registerListKnowledgeItemsRoute from "./listKnowledgeItems"
import registerSearchKnowledgeRoute from "./searchKnowledge"
import registerDeleteKnowledgeItemRoute from "./deleteKnowledgeItem"
import registerCreateKnowledgeDocumentRoute from "./createKnowledgeDocument"
import registerConfirmKnowledgeDocumentUploadRoute from "./confirmKnowledgeDocumentUpload"
import registerGetKnowledgeDocumentDownloadUrlRoute from "./getKnowledgeDocumentDownloadUrl"
import registerCreateKnowledgeArticleRoute from "./createKnowledgeArticle"
import registerGetKnowledgeArticleRoute from "./getKnowledgeArticle"
import registerUpdateKnowledgeArticleRoute from "./updateKnowledgeArticle"
import registerCreateKnowledgeWebsiteRoute from "./createKnowledgeWebsite"
import registerReindexKnowledgeItemRoute from "./reindexKnowledgeItem"
import registerSemanticSearchKnowledgeRoute from "./semanticSearchKnowledge"

const prefix = "/knowledge"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListKnowledgeFoldersRoute(instance)
    registerCreateKnowledgeFolderRoute(instance)
    registerRenameKnowledgeFolderRoute(instance)
    registerDeleteKnowledgeFolderRoute(instance)
    registerCountKnowledgeFolderContentsRoute(instance)
    registerListKnowledgeItemsRoute(instance)
    registerSearchKnowledgeRoute(instance)
    registerDeleteKnowledgeItemRoute(instance)
    registerCreateKnowledgeDocumentRoute(instance)
    registerConfirmKnowledgeDocumentUploadRoute(instance)
    registerGetKnowledgeDocumentDownloadUrlRoute(instance)
    registerCreateKnowledgeArticleRoute(instance)
    registerGetKnowledgeArticleRoute(instance)
    registerUpdateKnowledgeArticleRoute(instance)
    registerCreateKnowledgeWebsiteRoute(instance)
    registerReindexKnowledgeItemRoute(instance)
    registerSemanticSearchKnowledgeRoute(instance)
  }, { prefix })
}
