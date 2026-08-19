import CrudMixin from "$utils/drizzle/CrudMixin"

const serviceConfigs = {
  users: CrudMixin({
    target: "usersTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
}

export default serviceConfigs
