import type { SlapDefinition } from '../core/types';
import { wetLettuce } from './wetLettuce';

/** Karate Chop — coming in Phase 3. Placeholder values only; the machine ignores coming-soon slaps. */
export const karateChop: SlapDefinition = {
  ...wetLettuce,
  id: 'karate-chop',
  name: 'Karate Chop',
  slot: 1,
  comingSoon: true,
};
