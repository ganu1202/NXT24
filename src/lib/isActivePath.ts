// Purpose: decide which nav item is current; shared by TopNav and MobileTabBar so they never disagree.
export function isActivePath(pathname: string, href: string) {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}
