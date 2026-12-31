import { Button } from '@/components/obsidian/button';
import * as act from './actions';
import type { Group, Speaker } from './model';

export const CHIP =
  'press h-11 rounded-full px-4 text-[14px] aria-pressed:bg-foreground aria-pressed:text-background';

/** Every group of speakers. Touching one lets exactly its rooms play along. */
export const GroupChips = ({ groups, speakers }: { groups: Group[]; speakers: Speaker[] }) =>
  groups.map((g) => (
    <Button key={g.id} data-group={g.id} variant="outline" aria-pressed={g.chosen} onClick={() => void act.chooseGroup(g, speakers)} className={CHIP}>
      {g.name}
    </Button>
  ));
