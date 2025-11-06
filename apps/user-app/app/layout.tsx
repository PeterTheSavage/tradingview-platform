import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { auth } from '@/auth';
import { WebSocketProvider } from '@/lib/websocket-provider';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Trading Platform',
  description: 'Professional cryptocurrency trading platform',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  const token = session?.accessToken as string | undefined;

  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <WebSocketProvider token={token}>
          {children}
        </WebSocketProvider>
      </body>
    </html>
  );
}
