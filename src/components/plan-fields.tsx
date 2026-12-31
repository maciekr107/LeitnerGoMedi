import { CAN_REMIND } from '@/lib/notify';
import { reminderHours } from '@/lib/reminders';

import { Choice, Group, NumberChoice } from './form';
import { Txt } from './ui';

const MINUTES = [5, 10, 15, 20, 30] as const;
const REMINDERS = [0, 1, 2, 3, 4] as const;

type Props = {
  minutes: number;
  reminders: number;
  onMinutes: (n: number) => void;
  onReminders: (n: number) => void;
};

/** Czas nauki i przypomnienia: te same pytania na starcie i w Ustawieniach. */
export function PlanFields({ minutes, reminders, onMinutes, onReminders }: Props) {
  return (
    <>
      <Group
        title="Ile minut dziennie na naukę?"
        help="Aplikacja dobierze do tego liczbę nowych słów. Gdy uzbiera się dużo powtórek, nowych będzie mniej, żeby wszystko zmieściło się w czasie.">
        <NumberChoice
          options={MINUTES}
          value={minutes}
          min={1}
          max={240}
          name="Minuty dziennie"
          label={(n) => `${n} min`}
          onChange={onMinutes}
        />
      </Group>
      <Group title="Ile razy dziennie przypominać?">
        {CAN_REMIND ? (
          <>
            <Choice<number> options={REMINDERS} value={reminders} label={(n) => (n ? String(n) : 'wcale')} onChange={onReminders} />
            {reminders > 0 && (
              <Txt kind="small" soft>
                O {reminderHours(reminders)}. Po skończonej nauce cisza do jutra.
              </Txt>
            )}
          </>
        ) : (
          <Txt soft>Przypomnienia wysyła aplikacja w telefonie. W przeglądarce ich nie ma.</Txt>
        )}
      </Group>
    </>
  );
}
