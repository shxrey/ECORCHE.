import type { Metadata } from 'next';
import '@/styles/auth.css';
import '@/styles/lift-showcase.css';
import { AccountNudge } from '@/components/app/AccountNudge';
import { AccountNav } from '@/components/auth/AccountNav';
import { Overlays } from '@/components/overlays/Overlays';
import { Anatomy } from '@/components/sections/Anatomy';
import { Gauge } from '@/components/sections/Gauge';
import { LiftShowcase } from '@/components/sections/LiftShowcase';
import { Protocol } from '@/components/sections/Protocol';
import { SiteFooter } from '@/components/sections/SiteFooter';
import { Sources } from '@/components/sections/Sources';
import { Standards } from '@/components/sections/Standards';
import { Volume } from '@/components/sections/Volume';
import { AccountDeletedNote } from '@/components/shell/AccountDeletedNote';
import { Hero } from '@/components/shell/Hero';
import { PageEffects } from '@/components/shell/PageEffects';
import { TopNav } from '@/components/shell/TopNav';
import { CloudSync } from '@/components/sync/CloudSync';
import { Tracker } from '@/components/training/Tracker';
import { TrainingMinibar } from '@/components/training/TrainingMinibar';
import { TrainingRuntime } from '@/components/training/TrainingRuntime';
import { TrainingWorkout } from '@/components/training/TrainingWorkout';
import { WorkoutRuntime } from '@/components/training/WorkoutRuntime';

// One address for search engines, even when reached via the old vercel.app domain.
export const metadata: Metadata = { alternates: { canonical: '/' } };

/**
 * The long page: the front door for everyone who isn't signed in
 * (signed-in lifters are sent on to Train by src/proxy.ts). The whole
 * original site, in its order and look (plus LiftShowcase, the rendered
 * lifter below the hero), and all of it works without an
 * account (decided 29 Nov 2026): the weekly tracker, and the workout with
 * its set buttons, logging, session bar, timers and Workout Mode, on the
 * same training store as the app pages, saved in this browser. Visitors who
 * aren't signed in get a sign-in reminder now and then (AccountNudge).
 */
export default function Home() {
  return (
    <>
      <TopNav />
      <TrainingMinibar />
      <Hero />
      <LiftShowcase />
      <Tracker />
      <Protocol />
      <Standards />
      <Gauge />
      <Volume />
      <TrainingWorkout />
      <Anatomy />
      <Sources />
      <SiteFooter />
      <Overlays />
      <PageEffects />
      <TrainingRuntime />
      <WorkoutRuntime longPage />
      <AccountNav />
      <AccountDeletedNote />
      <CloudSync />
      <AccountNudge />
    </>
  );
}
