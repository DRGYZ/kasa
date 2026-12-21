// Build from the page path so incoming filters and analytics parameters stay private.
export function shareAddress(route) {
  const share = new URL(window.location.href)
  share.search = ""
  share.hash = route
  return share.href
}
