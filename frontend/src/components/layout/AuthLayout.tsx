import type { ReactNode } from 'react';
import { Brand } from '@/components/ui/Brand';

export function AuthLayout({ children }: { children: ReactNode }) {
  return <div className="min-h-screen bg-canvas px-5 py-8"><header className="mx-auto max-w-5xl"><Brand /></header><main className="mx-auto flex max-w-5xl justify-center py-12">{children}</main></div>;
}
