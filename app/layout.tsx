import type { Metadata } from 'next';
import { DM_Serif_Display, DM_Sans } from 'next/font/google';
import { Toaster } from 'react-hot-toast';
import './globals.css';

const dmSerifDisplay = DM_Serif_Display({
  subsets: ['latin'],
  weight: ['400'],
  variable: '--font-serif',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CoSec AI — Corporate Secretarial Intelligence',
  description:
    'Private AI document intelligence for corporate secretarial practices. Query board minutes, statutory forms, and compliance documents with precision.',
  keywords: [
    'corporate secretary',
    'SSM',
    'Companies Act 2016',
    'board minutes',
    'Malaysia compliance',
    'document AI',
  ],
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${dmSerifDisplay.variable} ${dmSans.variable}`}
    >
      <body className="min-h-screen bg-background font-sans text-text-primary antialiased">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1E2A3B',
              color: '#F0F4FF',
              border: '1px solid #2A3A50',
              fontFamily: "'DM Sans', sans-serif",
              fontSize: '14px',
            },
            success: {
              iconTheme: {
                primary: '#C9A84C',
                secondary: '#0A0F1E',
              },
            },
            error: {
              iconTheme: {
                primary: '#EF4444',
                secondary: '#0A0F1E',
              },
            },
            duration: 4000,
          }}
        />
      </body>
    </html>
  );
}
