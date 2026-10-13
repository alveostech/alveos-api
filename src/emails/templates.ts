import AddedToOrganizationEmail from "./AddedToOrganizationEmail"
import InviteUserEmail from "./InviteUserEmail"
import PasswordChangedEmail from "./PasswordChangedEmail"
import ResetPasswordEmail from "./ResetPasswordEmail"
import SampleEmail from "./SampleEmail"

// Every email the API sends: `sendTemplateEmail({ template: "<key>", ... })`
const templates = {
  SampleEmail,
  InviteUserEmail,
  AddedToOrganizationEmail,
  ResetPasswordEmail,
  PasswordChangedEmail,
} as const

export default templates
