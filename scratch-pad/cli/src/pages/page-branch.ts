// The pages from the top level page down to the page, which is the structure that the sidebar
// shows around a page. A page that isn't in the list has nothing above it either.
export function branchOf<P extends { readonly page: string; readonly parent?: string | undefined }>(
  pages: readonly P[],
  page: string,
): P[] {
  const summary = pages.find((each) => each.page === page)
  if (summary === undefined) {
    return []
  }
  const parent = pages.find((each) => each.page === summary.parent)
  return parent === undefined ? [summary] : [...branchOf(pages, parent.page), summary]
}
