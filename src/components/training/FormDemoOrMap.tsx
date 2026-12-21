'use client';

import { MuscleMap } from '@/components/app/MuscleMap';
import { demosFor } from '@/content/formDemos';
import type { Exercise } from '@/content/types';
import { mapUsesOf } from '@/lib/training/mapUses';
import { FormDemoSlot } from './FormDemoSlot';

/**
 * The top of "Form & science": the exercise's form demo, or, while it has
 * none (most of the bigger library, and every exercise a lifter made), the
 * muscle map with its muscles lit, so the panel never opens on an empty
 * player. Its cues, activation and sources follow below either way.
 */
export function FormDemoOrMap({ ex }: { ex: Exercise }) {
  if (demosFor(ex.key).length) return <FormDemoSlot key={ex.key} exKey={ex.key} />;
  const names = ex.tags.map((tag) => tag.label).join(', ');
  return (
    <section className="fd fd-map" aria-label="Muscles worked">
      <MuscleMap uses={mapUsesOf(ex)} label={`Works: ${names}`} />
      <p className="fd-map-note">No animated demo for this exercise yet. The muscles it works are lit; its cues are below.</p>
    </section>
  );
}
