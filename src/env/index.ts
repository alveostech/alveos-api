import dbEnv, { dbSchema } from "./db"

export type Env = typeof dbEnv

export default dbEnv
export { dbSchema }
