import { useFetched } from '@/lib/useFetched';

export interface RadioAnswer {
  /** Empty where there is no radio. */
  stations: { id: string; name: string; clips: number }[];
  station: string;
  every: number;
  blend: boolean;
  level_songs: boolean;
  level_clips: boolean;
}

/** What the radio offers. What is on now comes with the live states. An older server has none. */
export function useRadio(): RadioAnswer | null {
  const { data } = useFetched<RadioAnswer>('/api/music/radio');
  return data?.stations?.length ? data : null;
}
