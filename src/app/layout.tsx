import type { Metadata } from 'next';
import { Geist, Geist_Mono, Orbitron, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import HoloBackground from '@/components/HoloBackground';
import BootSequence from '@/components/BootSequence';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
const orbitron = Orbitron({ variable: '--font-orbitron', subsets: ['latin'], weight: ['500', '700', '900'] });
const jetbrains = JetBrains_Mono({ variable: '--font-jetbrains', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Sleighproof — no patch ships until it survives the trial',
  description: 'An orbital courtroom for autonomous code: Factory Droids write the fix, an AI court tries to break it, and only proven-Nice patches ship.',
  openGraph: { title: 'Sleighproof', description: 'No patch ships until it survives the trial.', images: ['/social-preview.png'] },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${orbitron.variable} ${jetbrains.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <HoloBackground />
        <div className="fx-grid" />
        <div className="fx-vignette" />
        <div className="fx-scan" />
        <BootSequence />
        <div className="relative z-10 flex min-h-full flex-1 flex-col">{children}</div>
      </body>
    </html>
  );
}
