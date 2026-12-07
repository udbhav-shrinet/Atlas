'use client';

import { NeriProvider } from '@/lib/api-client';
import { CommandCenter } from '@/components/command-center';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NeriProvider>
      {children}
    </NeriProvider>
  );
}