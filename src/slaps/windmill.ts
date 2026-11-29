import type { SlapDefinition } from '../core/types';
import { wetLettuce } from './wetLettuce';

/** Windmill — coming in Phase 3. Placeholder values only; the machine ignores coming-soon slaps. */
export const windmill: SlapDefinition = {
  ...wetLettuce,
  id: 'windmill',
  name: 'Windmill',
  slot: 3,
  comingSoon: true,
};
