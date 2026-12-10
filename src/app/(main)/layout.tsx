// Purpose: every page except the full-screen /office gets the AppShell (route group adds no URL segment).
import { AppShell } from '@/components/layout/AppShell'

export default function MainLayout({ children }: LayoutProps<'/'>) {
  return <AppShell>{children}</AppShell>
}
