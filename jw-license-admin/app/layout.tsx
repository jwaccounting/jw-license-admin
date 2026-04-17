import type { Metadata } from 'next'
export const metadata: Metadata = { title: 'JW License Admin', description: 'JW RPA License Management' }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@300;400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet" />
      </head>
      <body style={{ margin: 0, background: '#0a0a0f', fontFamily: "'IBM Plex Sans Thai', sans-serif" }}>
        {children}
      </body>
    </html>
  )
}
