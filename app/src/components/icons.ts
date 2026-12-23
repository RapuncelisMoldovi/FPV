/**
 * The only place that imports the icon library. Every icon is a Phosphor glyph in
 * the duotone weight; components import them from here under the name of their role
 * in the interface, so a glyph is swapped in one line.
 */
import { createElement, forwardRef } from "react";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ArrowLineDown,
  ArrowLineUp,
  ArrowRight as PhArrowRight,
  ArrowSquareOut,
  ArrowsIn,
  ArrowsInSimple,
  ArrowsOut,
  ArrowUUpLeft,
  BatteryCharging as PhBatteryCharging,
  BatteryFull,
  Broadcast,
  Camera as PhCamera,
  CaretDown,
  Check as PhCheck,
  Circuitry,
  Cpu as PhCpu,
  Cube,
  DotsNine,
  Drop,
  Eye as PhEye,
  EyeSlash,
  Fan as PhFan,
  Fire,
  GraduationCap as PhGraduationCap,
  Lightbulb as PhLightbulb,
  LinkSimple,
  ListChecks as PhListChecks,
  Lock as PhLock,
  LockOpen as PhLockOpen,
  Minus as PhMinus,
  Nut as PhNut,
  PlugCharging,
  Plugs,
  Power as PhPower,
  Question,
  Scissors as PhScissors,
  ShieldCheck as PhShieldCheck,
  Sidebar,
  SidebarSimple,
  SlidersHorizontal,
  Stack,
  TreeStructure,
  UsersThree as PhUsersThree,
  VideoCamera,
  Warning,
  Waves as PhWaves,
  Wrench as PhWrench,
  X as PhX,
  type Icon,
  type IconProps,
} from "@phosphor-icons/react";

export type AppIcon = Icon;

/** Icons are decorative by default: the control or the text next to them carries the name. */
function duotone(Glyph: Icon, defaults: IconProps = {}): AppIcon {
  const Wrapped = forwardRef<SVGSVGElement, IconProps>((props, ref) =>
    createElement(Glyph, { ref, weight: "duotone", "aria-hidden": true, ...defaults, ...props }));
  Wrapped.displayName = `Icon(${Glyph.displayName ?? "Phosphor"})`;
  return Wrapped;
}

export const ArrowDownToLine = duotone(ArrowLineDown);
export const ArrowRight = duotone(PhArrowRight);
export const ArrowUpFromLine = duotone(ArrowLineUp);
export const Battery = duotone(BatteryFull);
export const BatteryCharging = duotone(PhBatteryCharging);
export const Box = duotone(Cube);
export const Cable = duotone(Plugs);
export const Camera = duotone(PhCamera);
export const Check = duotone(PhCheck);
export const ChevronDown = duotone(CaretDown);
export const CircleHelp = duotone(Question);
export const CircuitBoard = duotone(Circuitry);
export const Cpu = duotone(PhCpu);
export const Droplet = duotone(Drop);
export const ExternalLink = duotone(ArrowSquareOut);
export const Eye = duotone(PhEye);
export const EyeOff = duotone(EyeSlash);
export const Fan = duotone(PhFan);
export const Flame = duotone(Fire);
export const GraduationCap = duotone(PhGraduationCap);
export const Grip = duotone(DotsNine);
export const Layers3 = duotone(Stack);
export const Lightbulb = duotone(PhLightbulb);
export const Link2 = duotone(LinkSimple);
export const ListChecks = duotone(PhListChecks);
export const Lock = duotone(PhLock);
export const LockOpen = duotone(PhLockOpen);
export const Maximize2 = duotone(ArrowsOut);
export const Minimize2 = duotone(ArrowsIn);
export const Minus = duotone(PhMinus);
export const Network = duotone(TreeStructure);
export const Nut = duotone(PhNut);
/* Phosphor draws the sidebar on the left; the work panels are on the right. */
export const PanelRightClose = duotone(SidebarSimple, { mirrored: true });
export const PanelRightOpen = duotone(Sidebar, { mirrored: true });
export const PlugZap = duotone(PlugCharging);
export const Power = duotone(PhPower);
export const Radio = duotone(Broadcast);
export const RotateCcw = duotone(ArrowCounterClockwise);
export const RotateCw = duotone(ArrowClockwise);
export const Scissors = duotone(PhScissors);
export const Settings2 = duotone(SlidersHorizontal);
export const ShieldCheck = duotone(PhShieldCheck);
export const Shrink = duotone(ArrowsInSimple);
export const TriangleAlert = duotone(Warning);
export const Undo2 = duotone(ArrowUUpLeft);
export const UsersThree = duotone(PhUsersThree);
export const Video = duotone(VideoCamera);
export const Waves = duotone(PhWaves);
export const Wrench = duotone(PhWrench);
export const X = duotone(PhX);
