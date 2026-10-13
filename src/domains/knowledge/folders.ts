/** Every folder id under `folderId`, `folderId` included. */
export const descendantFolderIds = (folders: { id: number, parentId: number | null }[], folderId: number) => {
  const ids = new Set([folderId])
  let grew = true
  while (grew) {
    grew = false
    for (const folder of folders) {
      if (folder.parentId !== null && ids.has(folder.parentId) && !ids.has(folder.id)) {
        ids.add(folder.id)
        grew = true
      }
    }
  }
  return [...ids]
}
