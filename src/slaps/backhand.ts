import type { SlapDefinition } from '../core/types';
import { wetLettuce } from './wetLettuce';

/** Backhand of Disapproval — coming in Phase 3. Placeholder values only; the machine ignores coming-soon slaps. */
export const backhand: SlapDefinition = {
  ...wetLettuce,
  id: 'backhand',
  name: 'Backhand of Disapproval',
  slot: 2,
  comingSoon: true,
};
