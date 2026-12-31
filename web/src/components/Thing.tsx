import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { SpeakerKind } from '@/home/model';

export type ThingKind = SpeakerKind | 'lamp' | 'thermostat';

/** Goes up when the pictures change. Browsers keep each version for good. */
export const PICTURES = 2;
export const picture = (name: string) => `/things/${name}.avif?${PICTURES}`;

function Layer({ name, className, eager }: { name: (theme: string) => string; className?: string; eager?: boolean }) {
  return (
    <picture>
      <source media="(prefers-color-scheme: dark)" srcSet={picture(name('night'))} />
      <img
        src={picture(name('day'))}
        alt=""
        width={640}
        height={640}
        draggable={false}
        decoding="async"
        loading={eager ? 'eager' : 'lazy'}
        className={className}
      />
    </picture>
  );
}

/** A picture of something in the home. `light` is how strongly it glows, from 0 to 1. */
export function Thing({
  kind,
  light = 0,
  colour = 'rgb(255 206 138)',
  eager,
  className,
  children,
}: {
  kind: ThingKind;
  light?: number;
  colour?: string;
  eager?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <span className={cn('thing', className)} style={{ '--light': light, '--colour': colour } as CSSProperties}>
      <Layer name={(theme) => `${kind}-${theme}`} eager={eager} />
      {kind === 'lamp' ? (
        <span className="lamp-light" />
      ) : (
        <Layer name={(theme) => `${kind}-${theme}-glow`} className="thing-light" eager={eager} />
      )}
      {children}
    </span>
  );
}
