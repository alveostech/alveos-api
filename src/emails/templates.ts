import AddedToOrganizationEmail from "./AddedToOrganizationEmail"
import ChecklistReminderEmail from "./ChecklistReminderEmail"
import InviteUserEmail from "./InviteUserEmail"
import PasswordChangedEmail from "./PasswordChangedEmail"
import ResetPasswordEmail from "./ResetPasswordEmail"
import SlaBreachEmail from "./SlaBreachEmail"
import SampleEmail from "./SampleEmail"
import StaffInviteEmail from "./StaffInviteEmail"
import AddedToStaffEmail from "./AddedToStaffEmail"
import SignUpEmail from "./SignUpEmail"
import AlreadyHaveAccountEmail from "./AlreadyHaveAccountEmail"

// Every email the API sends: `sendTemplateEmail({ template: "<key>", ... })`
const templates = {
  SampleEmail,
  InviteUserEmail,
  AddedToOrganizationEmail,
  ResetPasswordEmail,
  PasswordChangedEmail,
  ChecklistReminderEmail,
  SlaBreachEmail,
  StaffInviteEmail,
  AddedToStaffEmail,
  SignUpEmail,
  AlreadyHaveAccountEmail,
} as const

export default templates
