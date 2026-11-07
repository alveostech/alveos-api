import { AVATAR_COLOR } from "$types/users"

/** A colour for a new account's avatar: every invite picks one at random. */
export const randomAvatarColor = () => {
  const colors = Object.values(AVATAR_COLOR)
  return colors[Math.floor(Math.random() * colors.length)]
}
