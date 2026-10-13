import SampleEmail from "./SampleEmail"

// Every email the API sends: `sendTemplateEmail({ template: "<key>", ... })`
const templates = {
  SampleEmail,
} as const

export default templates
