'use client';

import { Minus, Plus } from 'lucide-react';
import { LOCK_DURATIONS, type LockDuration } from '@/lib/contracts';
import { describeLock, UNITS, type DurationChoice, type DurationUnit, type LockLimits } from '@/lib/lock-duration';
import { cn } from '@/lib/utils';

const PLANS = Object.keys(LOCK_DURATIONS) as LockDuration[];

type Props = {
  value: DurationChoice;
  onChange: (next: DurationChoice) => void;
  /** Null when the connected vault only supports the fixed plans. */
  limits: LockLimits | null;
  error: string | null;
};

export function DurationPicker({ value, onChange, limits, error }: Props) {
  const custom = value.kind === 'custom' ? value : null;

  return (
    <fieldset className="mt-7">
      <legend className="text-sm font-semibold">Lock for</legend>
      <div className="mt-2 grid grid-cols-4 divide-x divide-input overflow-hidden rounded-lg border border-input">
        {PLANS.map((plan) => {
          const active = value.kind === 'plan' && value.plan === plan;
          return (
            <button
              key={plan}
              type="button"
              onClick={() => onChange({ kind: 'plan', plan })}
              aria-pressed={active}
              aria-label={plan}
              className={cn(
                'h-16 text-center transition-colors duration-200',
                active ? 'bg-brand text-brand-foreground' : 'hover:bg-secondary'
              )}
            >
              <span className="block font-display text-xl font-bold leading-tight">{plan.split(' ')[0]}</span>
              <span className={cn('block text-xs', !active && 'text-muted-foreground')}>months</span>
            </button>
          );
        })}
      </div>

      {limits &&
        (custom ? (
          <CustomInput choice={custom} onChange={onChange} error={error} limits={limits} />
        ) : (
          <button
            type="button"
            onClick={() => onChange({ kind: 'custom', value: '2', unit: 'months' })}
            className="mt-1 flex h-11 items-center text-sm font-semibold text-brand underline decoration-brand/30 underline-offset-4 transition-colors duration-200 hover:decoration-brand"
          >
            Set your own length
          </button>
        ))}
    </fieldset>
  );
}

function CustomInput({
  choice,
  onChange,
  error,
  limits,
}: {
  choice: Extract<DurationChoice, { kind: 'custom' }>;
  onChange: (next: DurationChoice) => void;
  error: string | null;
  limits: LockLimits;
}) {
  const count = Number(choice.value) || 0;
  const step = (by: number) => onChange({ ...choice, value: String(Math.max(1, count + by)) });
  const stepClass =
    'flex h-14 w-14 shrink-0 items-center justify-center text-brand transition-colors duration-200 hover:bg-secondary disabled:opacity-30';

  return (
    <div className="mt-3">
      <div
        className={cn(
          'flex items-center overflow-hidden rounded-lg border-2 focus-within:border-foreground',
          error ? 'border-destructive' : 'border-brand'
        )}
      >
        <button type="button" onClick={() => step(-1)} disabled={count <= 1} aria-label="Shorter" className={stepClass}>
          <Minus className="h-5 w-5" />
        </button>
        <input
          aria-label={`Number of ${choice.unit}`}
          aria-invalid={!!error}
          aria-describedby={error ? 'duration-error' : undefined}
          inputMode="numeric"
          autoComplete="off"
          value={choice.value}
          onChange={(e) => onChange({ ...choice, value: e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 4) })}
          className="h-14 w-0 min-w-0 flex-1 bg-transparent text-center font-display text-2xl font-bold tabular outline-none"
        />
        <button type="button" onClick={() => step(1)} aria-label="Longer" className={stepClass}>
          <Plus className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-1 grid grid-cols-4">
        {(Object.keys(UNITS) as DurationUnit[]).map((unit) => (
          <button
            key={unit}
            type="button"
            aria-pressed={choice.unit === unit}
            onClick={() => onChange({ ...choice, unit })}
            className={cn(
              'h-11 border-b-2 text-sm font-semibold transition-colors duration-200',
              choice.unit === unit ? 'border-brand text-brand' : 'border-border text-muted-foreground hover:text-foreground'
            )}
          >
            {UNITS[unit].label}
          </button>
        ))}
      </div>
      {error ? (
        <p id="duration-error" role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          Anything from {describeLock(limits.min)} to {describeLock(limits.max)}.
        </p>
      )}
    </div>
  );
}
