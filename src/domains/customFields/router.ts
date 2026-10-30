import { schemas } from "./schema"
import { JsonSchemaFastifyInstance } from "$types"
import registerListCustomFieldsRoute from "./listCustomFields"
import registerCreateCustomFieldRoute from "./createCustomField"
import registerUpdateCustomFieldRoute from "./updateCustomField"
import registerDeleteCustomFieldRoute from "./deleteCustomField"
import registerCreateCustomFieldOptionRoute from "./createCustomFieldOption"
import registerUpdateCustomFieldOptionRoute from "./updateCustomFieldOption"
import registerMoveCustomFieldOptionRoute from "./moveCustomFieldOption"
import registerDeleteCustomFieldOptionRoute from "./deleteCustomFieldOption"

const prefix = "/custom-fields"

export default (server: JsonSchemaFastifyInstance) => {
  schemas.forEach(schema => server.addSchema(schema))

  server.register(async instance => {
    registerListCustomFieldsRoute(instance)
    registerCreateCustomFieldRoute(instance)
    registerUpdateCustomFieldRoute(instance)
    registerDeleteCustomFieldRoute(instance)
    registerCreateCustomFieldOptionRoute(instance)
    registerUpdateCustomFieldOptionRoute(instance)
    registerMoveCustomFieldOptionRoute(instance)
    registerDeleteCustomFieldOptionRoute(instance)
  }, { prefix })
}
