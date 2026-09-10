import CrudMixin from "$utils/drizzle/CrudMixin"

const serviceConfigs = {
  users: CrudMixin({
    target: "usersTable",
    pk: (id: number) => ({ id }),
    defaultOrder: ["id"],
  }),
  sessions: CrudMixin({
    target: "sessionsTable",
    pk: (id: string) => ({ id }),
  }),
}

export default serviceConfigs
