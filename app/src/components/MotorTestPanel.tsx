import { Button } from "@ui-sdk/react/button";
import { Cable, Check, RotateCcw, RotateCw, TriangleAlert } from "./icons";
import {
  DRONE_PART_LABELS,
  MOTOR_PART_IDS,
  MOTOR_SPIN,
  SPIN_LABELS,
  getMotorSpin,
  getWrongMotorDirectionReason,
  type MotorPartId,
  type SpinDirection,
} from "../../../features/free-assembly/free-assembly.js";
import { useFreeAssemblyStore } from "../store/free-assembly-store";

const OBSERVED_DIRECTIONS: Array<{ id: SpinDirection; Icon: typeof RotateCw }> = [
  { id: "cw", Icon: RotateCw },
  { id: "ccw", Icon: RotateCcw },
];

export function MotorTestPanel() {
  const assembly = useFreeAssemblyStore((state) => state.assembly);
  const startMotorTest = useFreeAssemblyStore((state) => state.startMotorTest);
  const stopMotorTest = useFreeAssemblyStore((state) => state.stopMotorTest);
  const confirmMotorDirection = useFreeAssemblyStore((state) => state.confirmMotorDirection);
  const reverseMotorDirectionInEsc = useFreeAssemblyStore((state) => state.reverseMotorDirectionInEsc);
  const swapMotorPhaseWires = useFreeAssemblyStore((state) => state.swapMotorPhaseWires);
  const hasChecks = MOTOR_PART_IDS.some((id) => assembly.motorDirectionChecks[id]);
  if (!assembly.poweredOn && (assembly.powerTested || !hasChecks)) return null;

  return (
    <div className="motor-test-panel" aria-label="Проверка моторов без пропеллеров">
      <div className="motor-test-heading">
        <strong>Проверка моторов без пропеллеров</strong>
        <small>Запустите каждый мотор, посмотрите на ротор и выберите увиденное направление.</small>
      </div>
      <div className="motor-test-list">
        {MOTOR_PART_IDS.map((id) => (
          <MotorTestRow
            key={id}
            id={id}
            testing={assembly.testingMotorId === id}
            anotherTesting={assembly.testingMotorId !== null && assembly.testingMotorId !== id}
            poweredOn={assembly.poweredOn}
            checked={assembly.motorDirectionChecks[id]}
            actual={getMotorSpin(assembly, id)}
            wrong={getWrongMotorDirectionReason(assembly, id) !== null}
            onToggle={() => { if (assembly.testingMotorId === id) stopMotorTest(); else startMotorTest(id); }}
            onConfirm={(observed) => confirmMotorDirection(id, observed)}
            onReverse={() => reverseMotorDirectionInEsc(id)}
            onSwap={() => swapMotorPhaseWires(id)}
          />
        ))}
      </div>
      <p className="motor-test-complete" role="status" aria-live="polite" aria-atomic="true">
        {assembly.powerTested && <><Check size={15} /> Направление всех моторов совпадает со схемой. Отключите аккумулятор.</>}
      </p>
    </div>
  );
}

interface MotorTestRowProps {
  id: MotorPartId;
  testing: boolean;
  anotherTesting: boolean;
  poweredOn: boolean;
  checked: boolean;
  actual: SpinDirection;
  wrong: boolean;
  onToggle: () => void;
  onConfirm: (observed: SpinDirection) => void;
  onReverse: () => void;
  onSwap: () => void;
}

function MotorTestRow({ id, testing, anotherTesting, poweredOn, checked, actual, wrong, onToggle, onConfirm, onReverse, onSwap }: MotorTestRowProps) {
  const label = DRONE_PART_LABELS[id];
  return (
    <div className={wrong && checked ? "motor-test-row wrong" : checked ? "motor-test-row checked" : "motor-test-row"} data-motor-row={id} data-checked={checked}>
      <div className="motor-test-row-heading">
        <span><strong>{label}</strong><small>Схема: {SPIN_LABELS[MOTOR_SPIN[id]]}</small></span>
        <Button
          className="secondary-action motor-test-start"
          onClick={onToggle}
          disabled={!poweredOn || anotherTesting}
          data-motor-start={id}
          aria-label={`${testing ? "Остановить" : checked ? "Проверить снова" : "Запустить"} ${label}`}
        >
          {testing ? "Остановить" : checked ? "Проверить снова" : "Запустить"}
        </Button>
      </div>
      {testing && (
        <div className="motor-test-observation" role="group" aria-label={`Наблюдаемое направление: ${label}`}>
          <span>Что вы видите?</span>
          <span className="sr-only" role="status">Ротор: {SPIN_LABELS[actual]}</span>
          {OBSERVED_DIRECTIONS.map(({ id: observed, Icon }) => (
            <Button key={observed} className="secondary-action" onClick={() => onConfirm(observed)} data-motor-observe={`${id}:${observed}`}>
              <Icon size={16} />
              <span>{SPIN_LABELS[observed]}</span>
            </Button>
          ))}
        </div>
      )}
      {checked && !testing && (
        <p className={wrong ? "motor-test-status wrong" : "motor-test-status"}>
          {wrong ? <TriangleAlert size={14} /> : <Check size={14} />}
          <span>Наблюдали: {SPIN_LABELS[actual]}{wrong ? ` · ожидается ${SPIN_LABELS[MOTOR_SPIN[id]]}` : " · совпадает со схемой"}</span>
        </p>
      )}
      {wrong && checked && (
        <div className="motor-test-fixes">
          <Button className="secondary-action" onClick={onReverse} disabled={!poweredOn} data-motor-esc={id}>Изменить в ESC</Button>
          <Button className="secondary-action" onClick={onSwap} disabled={poweredOn} data-motor-phases={id}>
            <Cable size={15} />
            <span>Переставить 2 фазы</span>
          </Button>
        </div>
      )}
    </div>
  );
}
