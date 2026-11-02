import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerCreateProjectRoute from "./createProject"
import registerListProjectsRoutes from "./listProjects"
import registerGetProjectRoute from "./getProject"
import registerUpdateProjectRoute from "./updateProject"
import registerDeleteProjectRoute from "./deleteProject"
import registerListProjectMembersRoute from "./listProjectMembers"
import registerProjectOverviewRoutes from "./projectOverview"
import registerProjectMembersRoutes from "./projectMembers"
import registerListProjectKnowledgeRoute from "./listProjectKnowledge"
import registerLinkProjectKnowledgeItemRoute from "./linkProjectKnowledgeItem"
import registerUnlinkProjectKnowledgeItemRoute from "./unlinkProjectKnowledgeItem"
import registerListProjectKnowledgeSuggestionsRoute from "./listProjectKnowledgeSuggestions"

const prefix = "/projects"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerCreateProjectRoute(instance)
    registerListProjectsRoutes(instance)
    registerGetProjectRoute(instance)
    registerUpdateProjectRoute(instance)
    registerDeleteProjectRoute(instance)
    registerListProjectMembersRoute(instance)
    registerProjectOverviewRoutes(instance)
    registerProjectMembersRoutes(instance)
    registerListProjectKnowledgeRoute(instance)
    registerLinkProjectKnowledgeItemRoute(instance)
    registerUnlinkProjectKnowledgeItemRoute(instance)
    registerListProjectKnowledgeSuggestionsRoute(instance)
  }, { prefix })
}
