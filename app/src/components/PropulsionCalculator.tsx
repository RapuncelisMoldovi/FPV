import { useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { Slider, SliderControl, SliderIndicator, SliderThumb, SliderTrack, SliderValue } from "@ui-sdk/react/slider";
import {
  PROPULSION_CAPACITIES_MAH,
  PROPULSION_CELL_COUNTS,
  createDefaultPropulsionInput,
  evaluatePropulsion,
  formatNumber,
  type PropulsionInput,
} from "../../../features/free-assembly/propulsion.js";
import { Check, RotateCcw, TriangleAlert } from "./icons";
import { ChoiceSelect } from "./choice-select";

const CELL_OPTIONS = PROPULSION_CELL_COUNTS.map((cells) => ({ value: String(cells), label: `${cells}S` }));
const CAPACITY_OPTIONS = PROPULSION_CAPACITIES_MAH.map((capacity) => ({ value: String(capacity), label: `${capacity} мА·ч` }));

export function PropulsionCalculator() {
  const [input, setInput] = useState<PropulsionInput>(createDefaultPropulsionInput);
  const result = evaluatePropulsion(input);
  const update = <K extends keyof PropulsionInput>(key: K, value: PropulsionInput[K]) => {
    setInput((current) => ({ ...current, [key]: value }));
  };
  const statusLabel = result.status === "error" ? "Ошибка" : result.status === "warning" ? "Внимание" : "Норма";

  return (
    <details className="propulsion-panel" data-propulsion-panel data-propulsion-status={result.status}>
      <summary>
        <span>Калькулятор ВМГ</span>
        <small>{statusLabel} · {formatNumber(result.thrustToWeight)} к 1</small>
      </summary>
      <div className="propulsion-panel-body">
        <p className="propulsion-intro">
          Оцените тяговооружённость, газ висения, КПД и запас ESC по массе и стендовым данным выбранных моторов и винтов.
        </p>
        <div className="propulsion-controls">
          <PropulsionSelect
            label="Число секций"
            value={String(input.batteryCells)}
            onChange={(next) => update("batteryCells", Number(next))}
            options={CELL_OPTIONS}
          />
          <PropulsionSelect
            label="Ёмкость АКБ"
            value={String(input.batteryCapacityMah)}
            onChange={(next) => update("batteryCapacityMah", Number(next))}
            options={CAPACITY_OPTIONS}
          />
        </div>
        <div className="propulsion-sliders">
          <PropulsionSlider label="Масса с АКБ" value={input.allUpWeightG} min={300} max={1500} step={10} format={(value) => `${value} г`} onChange={(value) => update("allUpWeightG", value)} />
          <PropulsionSlider label="Полезная нагрузка" value={input.payloadG} min={0} max={800} step={10} format={(value) => `${value} г`} onChange={(value) => update("payloadG", value)} />
          <PropulsionSlider label="Тяга одного мотора" value={input.thrustPerMotorG} min={300} max={2500} step={50} format={(value) => `${value} г`} onChange={(value) => update("thrustPerMotorG", value)} />
          <PropulsionSlider label="Ток висения на мотор" value={input.hoverCurrentPerMotorA} min={0.5} max={6} step={0.1} format={(value) => `${formatNumber(value, 1)} А`} onChange={(value) => update("hoverCurrentPerMotorA", value)} />
          <PropulsionSlider label="Максимальный ток мотора" value={input.maxCurrentPerMotorA} min={5} max={60} step={1} format={(value) => `${value} А`} onChange={(value) => update("maxCurrentPerMotorA", value)} />
          <PropulsionSlider label="Ток ESC на канал" value={input.escCurrentA} min={10} max={100} step={1} format={(value) => `${value} А`} onChange={(value) => update("escCurrentA", value)} />
        </div>
        <div className="propulsion-result" data-propulsion-status={result.status}>
          <dl className="propulsion-facts">
            <div><dt>Тяговооружённость</dt><dd>{formatNumber(result.thrustToWeight)} к 1</dd></div>
            <div><dt>Газ висения</dt><dd>{formatNumber(result.hoverThrottlePercent)}%</dd></div>
            <div><dt>КПД в висении</dt><dd>{formatNumber(result.efficiencyGPerW)} г/Вт</dd></div>
            <div><dt>Запас ESC</dt><dd>{formatNumber(result.escMarginPercent)}%</dd></div>
            <div><dt>Время полёта</dt><dd>~{formatNumber(result.flightTimeMinutes, 1)} мин</dd></div>
            <div><dt>Масса / тяга</dt><dd>{result.totalWeightG} г / {result.totalThrustG} г</dd></div>
          </dl>
          <ul className="propulsion-issues" aria-live="polite">
            {result.issues.map((issue) => (
              <li key={issue.code} className={issue.severity}>
                {issue.severity === "info" ? <Check size={15} aria-hidden="true" /> : <TriangleAlert size={15} aria-hidden="true" />}
                <span>{issue.text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="propulsion-note">Расчёт учебный: тяга и ток берутся из стендовых данных конкретных моторов и винтов, сверяйте их с документацией.</p>
        <Button className="secondary-action propulsion-reset" onClick={() => setInput(createDefaultPropulsionInput())}>
          <RotateCcw size={15} aria-hidden="true" /> <span>Сбросить параметры</span>
        </Button>
      </div>
    </details>
  );
}

interface PropulsionSelectProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
}

function PropulsionSelect({ label, value, options, onChange }: PropulsionSelectProps) {
  return (
    <div className="propulsion-field">
      <span>{label}</span>
      <ChoiceSelect label={label} value={value} onValueChange={onChange} options={options} />
    </div>
  );
}

interface PropulsionSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}

function PropulsionSlider({ label, value, min, max, step, format, onChange }: PropulsionSliderProps) {
  return (
    <Slider
      className="propulsion-slider"
      value={value}
      min={min}
      max={max}
      step={step}
      format={format}
      onValueChange={(next) => onChange(typeof next === "number" ? next : next[0] ?? value)}
    >
      <div className="propulsion-slider-heading">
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
