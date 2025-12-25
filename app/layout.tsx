import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Kindle Clippings Parser',
  description: 'Parse your Kindle highlights and export them as beautifully formatted Markdown files',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
