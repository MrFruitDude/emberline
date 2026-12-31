import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/obsidian/button';
import { cn } from '@/lib/utils';
import * as act from '../actions';
import type * as m from '../model';

export function PlayButton({ now, className }: { now: m.Now; className?: string }) {
  return (
    <Button
      variant="secondary"
      size="icon"
      className={cn('press rounded-full bg-foreground text-background hover:bg-foreground/85', className)}
      aria-label={now.playing ? 'Pause' : 'Play'}
      onClick={() => void act.control(now.playing ? 'pause' : 'play')}
    >
      {now.playing ? <Pause fill="currentColor" strokeWidth={0} aria-hidden /> : <Play fill="currentColor" strokeWidth={0} className="translate-x-[6%]" aria-hidden />}
    </Button>
  );
}
