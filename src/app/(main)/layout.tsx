// Purpose: wraps every page except the full-screen /office. AppShell replaces this <main> once approved.
export default function MainLayout({ children }: LayoutProps<'/'>) {
  return <main className="flex min-h-full flex-1 flex-col">{children}</main>
}
