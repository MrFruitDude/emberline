import { useNotice } from '@/lib/home';

/** What the home just said, such as why something did not work. An open card covers the page, so it
 * has one of its own. */
export const Notice = () => (
  <p
    role="status"
    className="pointer-events-none fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-10 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-xl bg-foreground px-4 py-3 text-center text-[14px] leading-5 text-balance text-background shadow-(--floating-shadow) empty:hidden"
  >
    {useNotice()}
  </p>
);
