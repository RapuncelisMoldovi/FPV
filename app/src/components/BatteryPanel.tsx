import { Button } from "@ui-sdk/react/button";
import { Checkbox, CheckboxIndicator } from "@ui-sdk/react/checkbox";
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack, SliderValue } from "@ui-sdk/react/slider";
import {
  BATTERY_CAPACITIES_MAH,
  BATTERY_CELL_COUNTS,
  BATTERY_MODES,
  BATTERY_MODE_LABELS,
  BATTERY_TYPES,
  BATTERY_TYPE_SPECS,
  CHARGE_RATES_C,
  evaluateBattery,
  formatBatteryVoltage,
  formatNumber,
  type BatterySetup,
} from "../../../features/battery/battery.js";
import { useBatteryStore } from "../store/battery-store";
import { BatteryCharging, Check, RotateCcw, TriangleAlert } from "./icons";
import { ChoiceSelect } from "./choice-select";

const TYPE_OPTIONS = BATTERY_TYPES.map((type) => ({ value: type, label: BATTERY_TYPE_SPECS[type].label }));

export function BatteryPanel() {
  const setup = useBatteryStore((state) => state.setup);
  const update = useBatteryStore((state) => state.update);
  const reset = useBatteryStore((state) => state.reset);
  const result = evaluateBattery(setup);
  const statusLabel = result.status === "error" ? "Ошибка" : result.status === "warning" ? "Внимание" : "Норма";

  return (
    <details className="battery-panel" data-battery-panel data-battery-status={result.status}>
      <summary>
        <BatteryCharging size={18} aria-hidden="true" />
        <span>Аккумулятор и зарядка</span>
        <small>{statusLabel} · {formatBatteryVoltage(result.packVoltage)}</small>
      </summary>
      <div className="battery-panel-body">
        <p className="battery-panel-intro">
          Учебная модель зарядного устройства: проверьте тип, число секций, ток не более 1C, балансир и режим хранения.
        </p>
        <div className="battery-controls">
          <BatterySelect
            label="Тип аккумулятора"
            value={setup.type}
            onChange={(next) => update("type", next as BatterySetup["type"])}
            options={TYPE_OPTIONS}
          />
          <BatterySelect
            label="Тип зарядного устройства"
            value={setup.chargerType}
            onChange={(next) => update("chargerType", next as BatterySetup["chargerType"])}
            options={TYPE_OPTIONS}
          />
          <BatterySelect
            label="Число секций"
            value={String(setup.cells)}
            onChange={(next) => update("cells", Number(next))}
            options={BATTERY_CELL_COUNTS.map((cells) => ({ value: String(cells), label: `${cells}S` }))}
          />
          <BatterySelect
            label="Ёмкость аккумулятора"
            value={String(setup.capacityMah)}
            onChange={(next) => update("capacityMah", Number(next))}
            options={BATTERY_CAPACITIES_MAH.map((capacity) => ({ value: String(capacity), label: `${capacity} мА·ч` }))}
          />
          <BatterySelect
            label="Режим зарядного устройства"
            value={setup.mode}
            onChange={(next) => update("mode", next as BatterySetup["mode"])}
            options={BATTERY_MODES.map((mode) => ({ value: mode, label: BATTERY_MODE_LABELS[mode] }))}
          />
          <BatterySelect
            label="Ток заряда"
            value={String(setup.chargeRateC)}
            onChange={(next) => update("chargeRateC", Number(next))}
            options={CHARGE_RATES_C.map((rate) => ({ value: String(rate), label: `${formatNumber(rate)}C` }))}
          />
        </div>
        <label className="battery-balance">
          <Checkbox
            checked={setup.balanceConnected}
            onCheckedChange={(checked) => update("balanceConnected", checked === true)}
            aria-label="Балансировочный разъём подключён"
          >
            <CheckboxIndicator><Check size={16} aria-hidden="true" /></CheckboxIndicator>
          </Checkbox>
          <span>
            <strong>Балансировочный разъём подключён</strong>
            <small>Сначала балансир, затем силовой разъём.</small>
          </span>
        </label>
        <div className="battery-sliders">
          <BatterySlider
            label="Напряжение на банку"
            value={setup.cellVoltage}
            min={3}
            max={4.4}
            step={0.01}
            format={(value) => `${formatNumber(value, 2)} В`}
            onChange={(value) => update("cellVoltage", value)}
          />
          <BatterySlider
            label="Разброс банок"
            value={setup.imbalanceMv}
            min={0}
            max={150}
            step={5}
            format={(value) => `${value} мВ`}
            onChange={(value) => update("imbalanceMv", value)}
          />
          <BatterySlider
            label="Внутреннее сопротивление"
            value={setup.resistanceMOhm}
            min={0}
            max={30}
            step={1}
            format={(value) => `${value} мОм`}
            onChange={(value) => update("resistanceMOhm", value)}
          />
          <BatterySlider
            label="Температура аккумулятора"
            value={setup.temperatureC}
            min={0}
            max={70}
            step={1}
            format={(value) => `${value} °C`}
            onChange={(value) => update("temperatureC", value)}
          />
        </div>
        <div className="battery-result" data-battery-status={result.status} data-battery-charge-allowed={result.chargeAllowed}>
          <div className="battery-pack">
            <span className="mono-label">{result.spec.label} · {setup.cells}S · {setup.capacityMah} мА·ч</span>
            <strong>{formatBatteryVoltage(result.packVoltage)}</strong>
            <small>
              Полный заряд {formatBatteryVoltage(result.packFullVoltage)} · хранение {formatBatteryVoltage(result.packStorageVoltage)} · минимум {formatBatteryVoltage(result.packMinVoltage)}
            </small>
          </div>
          <div className="battery-cells" aria-label="Напряжение по банкам">
            {result.cellVoltages.map((voltage, index) => {
              const tone = voltage > result.spec.fullCellVoltage + 0.01
                ? "high"
                : voltage < result.spec.minCellVoltage - 0.01
                  ? "low"
                  : "ok";
              const width = Math.min(100, Math.max(0, ((voltage - 3) / (4.4 - 3)) * 100));
              return (
                <div key={index} className={`battery-cell ${tone}`} data-cell={index + 1} data-voltage={voltage}>
                  <span>Банка {index + 1}</span>
                  <div className="battery-cell-bar"><span style={{ width: `${width}%` }} /></div>
                  <strong>{formatBatteryVoltage(voltage)}</strong>
                </div>
              );
            })}
          </div>
          <dl className="battery-facts">
            <div><dt>Ток 1C</dt><dd>{formatNumber(result.oneCLimitA)} А</dd></div>
            <div><dt>Ток заряда</dt><dd>{formatNumber(result.chargeCurrentA)} А</dd></div>
            <div><dt>Расчётное время</dt><dd>~{result.estimatedMinutes} мин</dd></div>
            <div><dt>Внутреннее сопротивление</dt><dd data-resistance-tone={result.resistanceStatus.tone}>{result.resistanceStatus.label} · {setup.resistanceMOhm} мОм</dd></div>
          </dl>
          <ul className="battery-issues" aria-live="polite">
            {result.issues.map((issue) => (
              <li key={issue.code} className={issue.severity}>
                {issue.severity === "ok" ? <Check size={15} aria-hidden="true" /> : <TriangleAlert size={15} aria-hidden="true" />}
                <span>{issue.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="battery-panel-note">
          Для Li-ion указан ориентир 3,0 В на банку; точный предел сверяйте с документацией аккумулятора.
        </p>
        <Button className="secondary-action battery-reset" onClick={reset}>
          <RotateCcw size={15} aria-hidden="true" /> <span>Сбросить параметры</span>
        </Button>
      </div>
    </details>
  );
}

interface BatterySelectProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}

function BatterySelect({ label, value, options, onChange }: BatterySelectProps) {
  return (
    <div className="battery-field">
      <span>{label}</span>
      <ChoiceSelect label={label} value={value} onValueChange={onChange} options={options} />
    </div>
  );
}

interface BatterySliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

function BatterySlider({ label, value, min, max, step, format, onChange }: BatterySliderProps) {
  return (
    <Slider
      className="battery-slider"
      value={value}
      min={min}
      max={max}
      step={step}
      format={format}
      onValueChange={(next) => onChange(typeof next === "number" ? next : next[0] ?? value)}
    >
      <div className="battery-slider-heading">
        <span>{label}</span>
        <SliderValue />
      </div>
      <SliderControl>
        <SliderTrack>
          <SliderIndicator />
          <SliderThumb aria-label={label} />
        </SliderTrack>
      </SliderControl>
    </Slider>
  );
}
