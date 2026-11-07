import env from "$env"

const link = (path: string, query?: Record<string, string>) => {
  const url = new URL(path, env.APP_BASE_URL)
  for (const [key, value] of Object.entries(query ?? {})) {
    url.searchParams.set(key, value)
  }
  return url.toString()
}

/** Frontend pages linked from emails; the paths must match the frontend's routes. */
export const appLinks = {
  login: () => link("/login"),
  completeAccount: (code: string) => link("/complete-account", { code }),
  forgotPassword: () => link("/forgot-password"),
  resetPassword: (code: string) => link("/reset-password", { code }),
  issue: (issueId: number) => link(`/dashboard/issues/${issueId}`),
  myWork: () => link("/dashboard/issues/my-work"),
  staffDashboard: () => link("/dashboard/staff"),
}
