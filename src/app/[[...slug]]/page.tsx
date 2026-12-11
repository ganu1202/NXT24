import ClientApp from '../ClientApp'

// One catch-all route: GrowSphere's own router picks the page from the URL
// (/home, /guilds, /copilot ...).
export default function Page() {
  return <ClientApp />
}
