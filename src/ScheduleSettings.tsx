import { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Coffee,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import {
  DEFAULT_SCHEDULE_CONFIG,
  SLOT_INTERVALS,
  WEEKDAYS_META,
  formatDaysSummary,
  generatePreviewSlots,
  validateScheduleConfig,
  type ScheduleConfig,
  type SlotInterval,
} from './scheduleConfig';

function haptic() {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(8);
    }
  } catch {
    // ignore unsupported vibration API
  }
}

export function ScheduleSettings({
  value,
  saving,
  isCloudConnected,
  saveFeedback,
  onSave,
}: {
  value: ScheduleConfig;
  saving: boolean;
  isCloudConnected: boolean;
  saveFeedback: { type: 'ok' | 'err'; text: string } | null;
  onSave: (next: ScheduleConfig) => Promise<void>;
}) {
  const [draft, setDraft] = useState<ScheduleConfig>(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  const validationError = useMemo(() => validateScheduleConfig(draft), [draft]);
  const previewSlots = useMemo(() => generatePreviewSlots(draft), [draft]);
  const isDirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(value), [draft, value]);

  const toggleDay = (dayId: number) => {
    haptic();
    setDraft((prev) => {
      const exists = prev.days.includes(dayId);
      if (exists && prev.days.length === 1) return prev;
      const nextDays = exists
        ? prev.days.filter((d) => d !== dayId)
        : [...prev.days, dayId].sort((a, b) => a - b);
      return { ...prev, days: nextDays };
    });
  };

  const applyDayPreset = (days: number[]) => {
    haptic();
    setDraft((prev) => ({ ...prev, days: [...days].sort((a, b) => a - b) }));
  };

  const setSlot = (interval: SlotInterval) => {
    haptic();
    setDraft((prev) => ({ ...prev, slot_min: interval }));
  };

  const handleReset = () => {
    haptic();
    setDraft({ ...DEFAULT_SCHEDULE_CONFIG, days: [...DEFAULT_SCHEDULE_CONFIG.days] });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (validationError || saving) return;
    haptic();
    await onSave(draft);
  };

  return (
    <form className="settings-shell" onSubmit={handleSubmit}>
      <div className="settings-header">
        <div className="settings-title-group">
          <div className="settings-icon-badge">
            <SlidersHorizontal size={18} />
          </div>
          <div>
            <h2 className="settings-title">Configuração da Agenda</h2>
            <p className="settings-subtitle">
              Regras de disponibilidade aplicadas ao calendário admin e à página pública de agendamento.
            </p>
          </div>
        </div>
        <span className={`settings-sync-pill ${isCloudConnected ? 'is-cloud' : 'is-local'}`}>
          {isCloudConnected ? 'Sincronizado Supabase' : 'Modo demo · localStorage'}
        </span>
      </div>

      <div className="settings-grid">
        {/* Card 1: Dias da semana disponíveis */}
        <div className="settings-card">
          <div className="settings-card-head">
            <CalendarDays size={16} />
            <h3>Dias da semana disponíveis</h3>
            <span className="settings-card-meta">{draft.days.length}/7 ativos</span>
          </div>

          <div className="weekday-pills" role="group" aria-label="Dias disponíveis">
            {WEEKDAYS_META.map((d) => {
              const active = draft.days.includes(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={active}
                  title={d.full}
                  className={`weekday-pill ${active ? 'is-active' : ''}`}
                  onClick={() => toggleDay(d.id)}
                >
                  <span>{d.short}</span>
                </button>
              );
            })}
          </div>

          <div className="preset-row">
            <button type="button" className="preset-chip" onClick={() => applyDayPreset([1, 2, 3, 4, 5])}>Seg–Sex</button>
            <button type="button" className="preset-chip" onClick={() => applyDayPreset([1, 2, 3, 4, 5, 6])}>Seg–Sáb</button>
            <button type="button" className="preset-chip" onClick={() => applyDayPreset([2, 3, 4, 5, 6])}>Ter–Sáb</button>
            <button type="button" className="preset-chip" onClick={() => applyDayPreset([0, 1, 2, 3, 4, 5, 6])}>Todos</button>
          </div>
        </div>

        {/* Card 2: Separação entre horários */}
        <div className="settings-card">
          <div className="settings-card-head">
            <Timer size={16} />
            <h3>Separação entre horários</h3>
            <span className="settings-card-meta">{draft.slot_min} min</span>
          </div>
          <p className="settings-card-desc">
            Intervalo exibido aos clientes para escolha de horário no agendamento online.
          </p>
          <div className="interval-pills" role="radiogroup" aria-label="Intervalo entre horários">
            {SLOT_INTERVALS.map((step) => {
              const active = draft.slot_min === step;
              return (
                <button
                  key={step}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`interval-pill ${active ? 'is-active' : ''}`}
                  onClick={() => setSlot(step)}
                >
                  <strong>{step}</strong>
                  <span>min</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Card 3: Horário de início e fim */}
        <div className="settings-card">
          <div className="settings-card-head">
            <Clock size={16} />
            <h3>Horário de início e fim</h3>
          </div>
          <p className="settings-card-desc">
            Janela diária de atendimento (fuso horário BRT -03:00).
          </p>
          <div className="time-pair-grid">
            <div className="field settings-field">
              <label htmlFor="cfg-start">Início do expediente</label>
              <input
                id="cfg-start"
                type="time"
                required
                value={draft.start}
                onChange={(e) => setDraft((p) => ({ ...p, start: e.target.value }))}
              />
            </div>
            <div className="field settings-field">
              <label htmlFor="cfg-end">Fim do expediente</label>
              <input
                id="cfg-end"
                type="time"
                required
                value={draft.end}
                onChange={(e) => setDraft((p) => ({ ...p, end: e.target.value }))}
              />
            </div>
          </div>
        </div>

        {/* Card 4: Pausa de almoço */}
        <div className="settings-card">
          <div className="settings-card-head settings-card-head-toggle">
            <div className="settings-card-head-left">
              <Coffee size={16} />
              <h3>Pausa de almoço</h3>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={draft.lunch_enabled}
              aria-label="Ativar pausa de almoço"
              className={`glass-switch ${draft.lunch_enabled ? 'is-on' : ''}`}
              onClick={() => {
                haptic();
                setDraft((p) => ({ ...p, lunch_enabled: !p.lunch_enabled }));
              }}
            >
              <span className="glass-switch-thumb" />
            </button>
          </div>
          <p className="settings-card-desc">
            Bloqueia automaticamente os horários dentro dessa faixa na agenda e no link público.
          </p>
          <div className={`time-pair-grid ${draft.lunch_enabled ? '' : 'is-disabled'}`}>
            <div className="field settings-field">
              <label htmlFor="cfg-lunch-start">Início do almoço</label>
              <input
                id="cfg-lunch-start"
                type="time"
                disabled={!draft.lunch_enabled}
                required={draft.lunch_enabled}
                value={draft.lunch_start}
                onChange={(e) => setDraft((p) => ({ ...p, lunch_start: e.target.value }))}
              />
            </div>
            <div className="field settings-field">
              <label htmlFor="cfg-lunch-end">Fim do almoço</label>
              <input
                id="cfg-lunch-end"
                type="time"
                disabled={!draft.lunch_enabled}
                required={draft.lunch_enabled}
                value={draft.lunch_end}
                onChange={(e) => setDraft((p) => ({ ...p, lunch_end: e.target.value }))}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Resumo & Pré-visualização de slots */}
      <div className="settings-preview-card">
        <div className="settings-summary-row">
          <div className="summary-chip"><span>Dias:</span> <strong>{formatDaysSummary(draft.days)}</strong></div>
          <div className="summary-chip"><span>Expediente:</span> <strong>{draft.start} – {draft.end}</strong></div>
          <div className="summary-chip"><span>Intervalo:</span> <strong>{draft.slot_min} min</strong></div>
          <div className="summary-chip">
            <span>Almoço:</span>{' '}
            <strong>{draft.lunch_enabled ? `${draft.lunch_start} – ${draft.lunch_end}` : 'Sem pausa'}</strong>
          </div>
          <div className="summary-chip is-highlight">
            <span>Horários/dia:</span> <strong>{previewSlots.length}</strong>
          </div>
        </div>

        {previewSlots.length > 0 && (
          <div className="slot-preview-strip" aria-label="Prévia de horários disponíveis">
            {previewSlots.slice(0, 18).map((slot) => (
              <span key={slot} className="slot-preview-pill">{slot}</span>
            ))}
            {previewSlots.length > 18 && (
              <span className="slot-preview-more">+{previewSlots.length - 18} horários</span>
            )}
          </div>
        )}
      </div>

      {validationError && <div className="err-banner">{validationError}</div>}
      {saveFeedback && (
        <div className={saveFeedback.type === 'ok' ? 'ok-banner' : 'err-banner'}>
          {saveFeedback.type === 'ok' && <CheckCircle2 size={15} />}
          <span>{saveFeedback.text}</span>
        </div>
      )}

      <div className="settings-footer">
        <button type="button" className="btn-ghost settings-reset-btn" onClick={handleReset} disabled={saving}>
          <RotateCcw size={15} /> Restaurar padrão
        </button>
        <button
          type="submit"
          className="btn-primary settings-save-btn"
          disabled={Boolean(validationError) || saving}
        >
          <Save size={16} />
          {saving ? 'Salvando...' : isDirty ? 'Salvar configuração' : 'Salvar novamente'}
        </button>
      </div>
    </form>
  );
}
