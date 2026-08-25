/**
 * Typed view of the control system, re-exported from the module the lint gate
 * reads.
 *
 * The values deliberately live in `scripts/control-system.mjs` rather than
 * here. The gate runs under bare node and cannot import TypeScript, so if the
 * canonical values lived in this file the linter would need its own copy — and
 * a linter enforcing a stale copy of the rule is worse than no linter. This is
 * the same arrangement `dark-pairing.mjs` already has with its consumers.
 */
import {
  CONTROL_HEIGHT,
  CONTROL_ICON_SIZE,
  CONTROL_PADDING,
  CONTROL_ROLE,
  CONTROL_TEXT,
  SURFACE,
} from "../../../../scripts/control-system.mjs";

export type ControlSize = "L" | "S";
export type ControlRole = "primary" | "secondary" | "danger" | "ghost";
export type SurfaceKind = "page" | "card" | "inset";

const HEIGHT = CONTROL_HEIGHT as Record<ControlSize, string>;
const ICON_SIZE = CONTROL_ICON_SIZE as Record<ControlSize, string>;
const PADDING = CONTROL_PADDING as Record<ControlSize, string>;
const TEXT = CONTROL_TEXT as Record<ControlSize, string>;
const ROLE = CONTROL_ROLE as Record<ControlRole, string>;
const SURFACES = SURFACE as Record<SurfaceKind, string>;

export const controlHeight = (size: ControlSize): string => HEIGHT[size];
export const controlIconSize = (size: ControlSize): string => ICON_SIZE[size];
export const controlPadding = (size: ControlSize): string => PADDING[size];
export const controlText = (size: ControlSize): string => TEXT[size];
export const controlRole = (role: ControlRole): string => ROLE[role];
export const surface = (kind: SurfaceKind): string => SURFACES[kind];

/**
 * Everything every control shares. Focus is a ring rather than an outline so a
 * control at the edge of a card does not have its focus state clipped, and
 * `disabled:cursor-not-allowed` sits here rather than per-role because the
 * cursor does not depend on the colour.
 */
export const CONTROL_BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition " +
  "focus-visible:ring-brand-500/40 focus-visible:ring-2 focus-visible:outline-none " +
  "disabled:cursor-not-allowed disabled:opacity-60";
