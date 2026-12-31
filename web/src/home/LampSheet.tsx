import { Choice, LABEL } from '@/components/bits';
import { Button } from '@/components/obsidian/button';
import { SegmentSlider } from '@/components/SegmentSlider';
import { SheetFrame } from '@/components/Sheet';
import { Switch } from '@/components/Switch';
import { Thing } from '@/components/Thing';
import { ToneSlider } from '@/components/ToneSlider';
import type { Home } from '@/lib/home';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import * as act from './actions';
import { CHIP } from './GroupChips';
import * as m from './model';
import { Past } from './Past';
import { Measure, STAGE } from './pieces';

/** Kelvin and mirek: lamps count in mirek, and people read kelvin on the box. */
const WARM = 2000;
const COLD = 6500;
const WHITES = `linear-gradient(90deg, ${[2000, 2700, 3500, 4500, 5500, 6500].map((k) => m.screenColour(1e6 / k, null, null)).join(', ')})`;
const WHEEL = `linear-gradient(90deg, ${[0, 60, 120, 180, 240, 300, 360].map((h) => `hsl(${h} 90% 60%)`).join(', ')})`;
const PEOPLE = (k: number) => (k < 2500 ? 'Candle' : k < 3300 ? 'Warm white' : k < 4500 ? 'Neutral white' : 'Daylight');

export function LampSheet({ home, lamp }: { home: Home; lamp: m.Lamp }) {
  const lost = lamp.on === null;
  const room = lamp.kind === 'group';
  const [tone, setTone] = useState<'white' | 'colour'>(lamp.hue !== null || !lamp.hasWarmth ? 'colour' : 'white');
  const kelvin = lamp.mirek ? Math.min(COLD, Math.max(WARM, Math.round(1e6 / lamp.mirek / 50) * 50)) : null;
  const scenes = room ? m.scenes(home).filter((s) => s.room === lamp.name) : [];
  return (
    <SheetFrame
      title={lamp.name}
      stage={<Thing kind="lamp" eager className={cn(STAGE, lost && 'opacity-35')} light={m.lampLight(lamp)} colour={lamp.colour} />}
      tone={lost ? 'down' : lamp.on ? 'up' : 'none'}
      about={lost ? 'Out of reach. Check that it has power.' : room ? 'Changes here reach every lamp in the room.' : lamp.on ? 'On' : 'Off'}
      footer={
        !lost && (
          <>
            <span className="text-[15px] font-medium">{room ? 'All lights' : 'Light'}</span>
            <Switch on={lamp.on === true} onChange={(on) => act.switchLamp(lamp, on)} label={room ? `All lights in ${lamp.name}` : lamp.name} />
          </>
        )
      }
    >
      {!lost && (
        <div className="grid grid-cols-1 gap-6">
          {lamp.level !== null && (
            <Measure label="Brightness" value={lamp.on ? lamp.level : 0}>
              <SegmentSlider label="Brightness" min={1} value={lamp.on ? Math.max(1, lamp.level) : null} fill={lamp.on ? lamp.colour : undefined} onChange={(v) => void act.dimLamp(lamp, v)} />
            </Measure>
          )}
          {(lamp.hasColour || lamp.hasWarmth) && (
            <div className="grid grid-cols-1 gap-3">
              {lamp.hasColour && lamp.hasWarmth && (
                <Choice
                  label="Kind of light"
                  options={[
                    ['white', 'White'],
                    ['colour', 'Colour'],
                  ]}
                  value={tone}
                  onChange={setTone}
                />
              )}
              {tone === 'white' ? (
                <>
                  <ToneSlider label="Warm to cold" min={WARM} max={COLD} step={50} value={kelvin} band={WHITES} say={(k) => `${PEOPLE(k)}, ${k} kelvin`} onChange={(k) => void act.tintLamp(lamp, { mirek: Math.max(153, Math.round(1e6 / k)) })} />
                  <p className="flex justify-between text-[12px] text-muted-foreground tabular-nums">
                    <span>Warm</span>
                    {kelvin && (
                      <span>
                        {PEOPLE(kelvin)}, {kelvin} K
                      </span>
                    )}
                    <span>Cold</span>
                  </p>
                </>
              ) : (
                <>
                  <ToneSlider label="Colour" min={0} max={360} step={2} value={lamp.hue} band={WHEEL} say={(h) => `${m.colourName(h)}`} onChange={(h) => void act.tintLamp(lamp, m.xyOf(h))} />
                  <div className="flex justify-between" role="group" aria-label="Colours">
                    {act.COLOURS.map(([name, tint, colour]) => (
                      <button
                        key={name}
                        type="button"
                        aria-label={name}
                        title={name}
                        onClick={() => void act.tintLamp(lamp, tint)}
                        className="press size-11 rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.14)] outline-none focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-card"
                        style={{ background: colour }}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          {scenes.length > 0 && (
            <section className="grid gap-2">
              <h3 className={LABEL}>Scenes</h3>
              <div className="flex flex-wrap gap-2">
                {scenes.map((s) => (
                  <Button key={s.id} variant="outline" aria-pressed={s.on} className={CHIP} onClick={() => void act.playScene(s.id)}>
                    {s.name}
                  </Button>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
      {!room && (
        <div className="mt-7 border-t border-border pt-5">
          <Past title={lamp.level === null ? 'When it was on' : 'Brightness'} series={{ id: `hue.${lamp.id}.on`, level: `hue.${lamp.id}.brightness` }} say={(n) => (n === 0 ? 'Off' : lamp.level === null && n === 100 ? 'On' : `${Math.round(n)}%`)} floor={0} most={(n) => (n === 0 ? 'Off all the time' : lamp.level === null ? 'It was on' : `At most ${Math.round(n)}%`)} />
        </div>
      )}
    </SheetFrame>
  );
}
