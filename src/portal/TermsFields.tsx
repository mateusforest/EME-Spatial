import { cloneElement, useId } from 'react';
import type { ReactElement } from 'react';
import { dealTerms, draftTerms } from '../../shared/deal';
import type { TermsDraft } from '../../shared/deal';
import './deal.css';

export const brl = (n: number) =>
  n.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
  });

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  children: ReactElement<Record<string, unknown>>;
};
export function Field({ label, hint, error, children }: FieldProps) {
  const id = useId();
  return (
    <div className="df-field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error || hint ? id + '-m' : undefined,
      })}
      {(error || hint) && (
        <p id={id + '-m'} className={error ? 'df-error' : 'df-hint'} role={error ? 'alert' : undefined}>
          {error || hint}
        </p>
      )}
    </div>
  );
}
type ChoiceProps<T extends string> = {
  label: string;
  value: T;
  options: [T, string][];
  onChange: (v: T) => void;
};
export function Choice<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  const name = useId();
  return (
    <fieldset className="df-choice">
      <legend>{label}</legend>
      <div>
        {options.map(([id, text]) => (
          <label key={id}>
            <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
type Props = {
  draft: TermsDraft;
  errors: Record<string, string>;
  change: (patch: Partial<TermsDraft>) => void;
  touch: (name: string) => void;
  closed?: boolean;
};
type NumberKey = 'units' | 'fee' | 'value' | 'high' | 'entry' | 'monthly' | 'months';
export default function TermsFields({ draft: d, errors, change, touch, closed }: Props) {
  const t = dealTerms(draftTerms(d));
  const number = (k: NumberKey) => ({
    name: k,
    type: 'number',
    inputMode: 'decimal' as const,
    min: 0,
    step: k === 'units' || k === 'months' ? 1 : 0.01,
    value: d[k],
    onChange: (e: { target: { value: string } }) =>
      change(
        k === 'monthly' && !d.months
          ? { monthly: e.target.value, months: '12' }
          : { [k]: e.target.value },
      ),
    onBlur: () => touch(k),
    onWheel: (e: { currentTarget: HTMLInputElement }) => e.currentTarget.blur(),
  });
  const unit = d.pricing === 'unit';
  const computed = unit ? t.total : t.perUnit;
  return (
    <>
      <Choice
        label="Como você cobra"
        value={d.pricing}
        options={[
          ['unit', 'Por unidade'],
          ['fixed', 'Valor total'],
        ]}
        onChange={(pricing) =>
          change({
            pricing,
            // Leva o que já foi calculado para o outro modo, sem obrigar a digitar de novo.
            ...(pricing === 'fixed' && !d.value && t.total ? { value: String(t.total) } : {}),
            ...(pricing === 'unit' && !d.fee && t.perUnit ? { fee: String(t.perUnit) } : {}),
          })
        }
      />
      <div className="df-row">
        <Field label="Unidades" error={errors.units}>
          <input {...number('units')} />
        </Field>
        {unit ? (
          <Field key="fee" label="Valor por unidade (R$)" error={errors.fee}>
            <input {...number('fee')} />
          </Field>
        ) : (
          <Field key="value" label="Valor total (R$)" error={errors.value}>
            <input {...number('value')} />
          </Field>
        )}
        <div className="df-field">
          <span className="df-label">{unit ? 'Valor total' : 'Valor por unidade'}</span>
          <output className="df-output">{computed ? brl(computed) : 'Automático'}</output>
        </div>
      </div>
      {!unit && !closed && (
        <Field
          label="Teto em negociação (R$), opcional"
          hint="Use quando a proposta ainda está em uma faixa de valor."
          error={errors.high}
        >
          <input {...number('high')} />
        </Field>
      )}
      <div className="df-row df-pair">
        <Choice
          label="Entrada em"
          value={d.entryMode}
          options={[
            ['pct', 'Porcentagem'],
            ['value', 'Reais'],
          ]}
          onChange={(entryMode) =>
            change({
              entryMode,
              entry: t.entry && t.total ? String(entryMode === 'pct' ? t.entryPct : t.entry) : d.entry,
            })
          }
        />
        <Field
          label={d.entryMode === 'pct' ? 'Entrada (%)' : 'Entrada (R$)'}
          error={errors.entry}
          hint={
            !t.entry || !t.total
              ? undefined
              : d.entryMode === 'pct'
                ? 'Equivale a ' + brl(t.entry)
                : t.entryPct.toLocaleString('pt-BR') + '% do total'
          }
        >
          <input {...number('entry')} />
        </Field>
      </div>
      <div className="df-row df-pair">
        <Field label="Mensalidade (R$)" error={errors.monthly}>
          <input {...number('monthly')} />
        </Field>
        <Field label="Durante quantos meses" error={errors.months}>
          <input {...number('months')} />
        </Field>
      </div>
      {Number(d.monthly) > 0 && (
        <Choice
          label="A mensalidade"
          value={d.extra ? 'extra' : 'in'}
          options={[
            ['in', 'Desconta do valor total'],
            ['extra', 'É cobrada à parte'],
          ]}
          onChange={(v) => change({ extra: v === 'extra' })}
        />
      )}
      {(t.entry > 0 || t.monthly > 0) && (
        <Field
          label="Data do primeiro pagamento"
          hint={
            t.entry > 0 && t.monthly > 0
              ? 'A entrada vence nesta data e as mensalidades começam no mês seguinte.'
              : 'Com a data, o valor entra na previsão de caixa quando o contrato fechar.'
          }
        >
          <input
            type="date"
            name="start"
            value={d.start}
            onChange={(e) => change({ start: e.target.value })}
          />
        </Field>
      )}
    </>
  );
}
export function TermsSummary({ draft }: { draft: TermsDraft }) {
  const t = dealTerms(draftTerms(draft));
  return (
    <div className="df-summary" aria-live="polite">
      <small>Valor total</small>
      <strong>{t.total ? brl(t.total) + (t.high ? ' a ' + brl(t.high) : '') : 'A definir'}</strong>
      {t.units > 0 && t.perUnit > 0 && (
        <p>
          {t.units.toLocaleString('pt-BR')} {t.units === 1 ? 'unidade' : 'unidades'} × {brl(t.perUnit)}
        </p>
      )}
      <dl>
        <div>
          <dt>Entrada{t.entry && t.total ? ' · ' + t.entryPct.toLocaleString('pt-BR') + '%' : ''}</dt>
          <dd>{t.entry ? '− ' + brl(t.entry) : 'Sem entrada'}</dd>
        </div>
        {t.monthly > 0 && (
          <div>
            <dt>
              {t.months ? t.months + ' × ' + brl(t.monthly) : 'Mensalidade'}
              {!t.included && ' · à parte'}
            </dt>
            <dd>{t.months ? (t.included ? '− ' : '+ ') + brl(t.monthlyTotal) : brl(t.monthly)}</dd>
          </div>
        )}
        <div className="df-total">
          <dt>Saldo restante</dt>
          <dd>{t.over ? 'Passou do total' : brl(t.balance)}</dd>
        </div>
        {t.units > 0 && t.balance > 0 && (
          <div>
            <dt>Saldo por unidade vendida</dt>
            <dd>{brl(t.balancePerUnit)}</dd>
          </div>
        )}
      </dl>
    </div>
  );
}
