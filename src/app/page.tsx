import type { Metadata } from 'next';
import '@/styles/auth.css';
import { AccountNav } from '@/components/auth/AccountNav';
import { Overlays } from '@/components/overlays/Overlays';
import { ProgramWorkout } from '@/components/program/ProgramWorkout';
import { Anatomy } from '@/components/sections/Anatomy';
import { Gauge } from '@/components/sections/Gauge';
import { Protocol } from '@/components/sections/Protocol';
import { SiteFooter } from '@/components/sections/SiteFooter';
import { Sources } from '@/components/sections/Sources';
import { Standards } from '@/components/sections/Standards';
import { Volume } from '@/components/sections/Volume';
import { AccountDeletedNote } from '@/components/shell/AccountDeletedNote';
import { Hero } from '@/components/shell/Hero';
import { PageEffects } from '@/components/shell/PageEffects';
import { StartTraining } from '@/components/shell/StartTraining';
import { TopNav } from '@/components/shell/TopNav';

// One address for search engines, even when reached via the old vercel.app domain.
export const metadata: Metadata = { alternates: { canonical: '/' } };

/**
 * The long page: the front door for everyone who isn't signed in (signed-in
 * lifters are sent on to Train by src/proxy.ts). It explains the program in
 * the original order and look. Its tracker became "Start training", and its
 * workout is there to read: logging happens on Train, which needs an account
 * (decided 28 Nov 2026), so there's one tracker to build and test.
 */
export default function Home() {
  return (
    <>
      <TopNav />
      <Hero />
      <StartTraining />
      <Protocol />
      <Standards />
      <Gauge />
      <Volume />
      <ProgramWorkout />
      <Anatomy />
      <Sources />
      <SiteFooter />
      <Overlays />
      <PageEffects />
      <AccountNav />
      <AccountDeletedNote />
    </>
  );
}
