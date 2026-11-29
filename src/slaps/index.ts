import type { SlapDefinition } from '../core/types';
import { wetLettuce } from './wetLettuce';
import { karateChop } from './karateChop';
import { backhand } from './backhand';
import { windmill } from './windmill';

/** All slaps. Adding a slap = add a definition file and list it here. */
export const SLAPS: readonly SlapDefinition[] = [wetLettuce, karateChop, backhand, windmill];

const byId = new Map(SLAPS.map((s) => [s.id, s]));
export const getSlap = (id: string) => byId.get(id);
export const slapInSlot = (slot: number) => SLAPS.find((s) => s.slot === slot);
