/** Adapted from ToggleSwitch in MrFruitDude/cliproxy-panel (MIT). On is ink: orange stays for the
 * one main action. */
import { cn } from '@/lib/utils';

export function Switch({
  on,
  onChange,
  label,
  disabled,
  className,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        'group/switch grid h-11 w-14 shrink-0 place-items-center rounded-full outline-none disabled:opacity-50',
        'focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-inset',
        className
      )}
    >
      <span
        className={cn(
          'relative h-[26px] w-11 rounded-full transition-colors duration-200',
          on ? 'bg-foreground' : 'bg-foreground/20'
        )}
      >
        <span
          className={cn(
            'absolute top-[3px] left-[3px] h-5 w-5 rounded-full shadow-sm transition-[translate,width] duration-300 ease-(--ease-out-strong) group-active/switch:w-6',
            on ? 'translate-x-[18px] bg-card group-active/switch:translate-x-[14px]' : 'bg-white'
          )}
        />
      </span>
    </button>
  );
}
