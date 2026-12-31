import { AudioLines, Megaphone, Mic, Music2, Podcast, Radio, type LucideIcon } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const ICONS: Record<string, LucideIcon> = { track: Music2, spotify: Music2, station: Radio, recording: Mic, ambient: AudioLines, episode: Podcast, podcast: Podcast, clip: Megaphone };

/** The picture of a song or station, or a quiet sign of what it is. */
export function Art({ src, kind, className, children }: { src: string; kind: string; className?: string; children?: ReactNode }) {
  const [broken, setBroken] = useState('');
  const Icon = ICONS[kind] ?? Music2;
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-lg bg-secondary text-muted-foreground', className)}>
      {/^(https:\/)?\/[^/]/.test(src) && broken !== src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          draggable={false}
          onError={() => setBroken(src)}
          className="size-full object-cover"
        />
      ) : (
        (children ?? <Icon className="size-[38%]" strokeWidth={1.7} aria-hidden />)
      )}
    </span>
  );
}
