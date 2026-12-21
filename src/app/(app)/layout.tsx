import type { ReactNode } from 'react';
import { AppFrame } from '@/components/app/AppFrame';
import { RoutineProvider } from '@/components/app/RoutineProvider';
import '@/styles/auth.css';
import '@/styles/app.css';
import '@/styles/form-demo.css';

/**
 * The app pages (Train, Week, Program, Learn, You) share one frame: the menu
 * and the runtime that keeps timers and sync going between them, and the
 * lifter's own routine (RoutineProvider). The long
 * page at "/" is outside this group and keeps its own layout.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <RoutineProvider>
      <AppFrame>{children}</AppFrame>
    </RoutineProvider>
  );
}
