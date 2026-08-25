"use client";

import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

import {
  CONTROL_BASE,
  controlHeight,
  controlIconSize,
  controlPadding,
  controlRole,
  controlText,
  type ControlRole,
  type ControlSize,
} from "./controlTokens";

/**
 * The control family: two sizes, four colour roles, one implementation.
 *
 * ADDITIVE ON PURPOSE. `PrimaryButton`, `SecondaryButton`, `SupportButton`,
 * `TextButton` and the generic `Button` are left exactly as they are, so
 * nothing on any of the 68 screens moves when this lands. Had those been
 * rewritten to delegate here, every existing call site would have silently
 * changed height — a tree-wide visual change disguised as a refactor, and the
 * opposite of the screen-by-screen rollout that was agreed. Adoption is
 * Phase 3, one screen per PR, each verified on a preview.
 *
 * See `docs/CONTROL_SYSTEM_CLEANUP_PLAN.md`.
 */

type CommonProps = {
  size?: ControlSize;
  className?: string;
};

function classes(...parts: Array<string | false | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export type ControlButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
    role?: ControlRole;
    startIcon?: ReactNode;
    endIcon?: ReactNode;
  };

/**
 * `type` defaults to "button". A bare `<button>` inside a form defaults to
 * "submit", which is how a filter control ends up posting the form it happens
 * to sit in.
 */
export function ControlButton({
  size = "L",
  role = "primary",
  startIcon,
  endIcon,
  className,
  children,
  type = "button",
  ...rest
}: ControlButtonProps) {
  return (
    <button
      type={type}
      className={classes(
        CONTROL_BASE,
        controlHeight(size),
        controlPadding(size),
        controlText(size),
        controlRole(role),
        className,
      )}
      {...rest}
    >
      {startIcon}
      {children}
      {endIcon}
    </button>
  );
}

export type ControlIconButtonProps = CommonProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & {
    role?: ControlRole;
    /** Required: an icon-only control has no text for a screen reader to read. */
    "aria-label": string;
  };

/**
 * Square counterpart for an icon-only action. Not a third size — the same two
 * heights, with width matched to height because there is no text to pad.
 */
export function ControlIconButton({
  size = "L",
  role = "secondary",
  className,
  children,
  type = "button",
  ...rest
}: ControlIconButtonProps) {
  return (
    <button
      type={type}
      className={classes(
        CONTROL_BASE,
        controlIconSize(size),
        controlRole(role),
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export type ControlInputProps = CommonProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "className" | "size">;

/**
 * A text input carries the secondary role: it is a bordered, filled surface
 * that is not an action, which is exactly what secondary describes. Sharing the
 * role rather than defining an input-specific border is what makes an input and
 * the button beside it line up without per-site nudging.
 */
export function ControlInput({
  size = "L",
  className,
  type = "text",
  ...rest
}: ControlInputProps) {
  return (
    <input
      type={type}
      className={classes(
        "w-full min-w-0 rounded-lg font-normal transition",
        "focus-visible:ring-brand-500/40 focus-visible:ring-2 focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-60",
        "placeholder:text-gray-400 dark:placeholder:text-gray-500",
        controlHeight(size),
        controlPadding(size),
        controlText(size),
        controlRole("secondary"),
        className,
      )}
      {...rest}
    />
  );
}

/**
 * `size` is omitted from the native attributes on purpose. Both `<input>` and
 * `<select>` have a numeric `size` of their own, and intersecting that with the
 * "L" | "S" union collapses the prop to `never` — a control whose size can no
 * longer be set at all, reported as a type error at the default value rather
 * than at the conflict.
 */
export type ControlSelectProps = CommonProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className" | "size">;

export function ControlSelect({
  size = "L",
  className,
  children,
  ...rest
}: ControlSelectProps) {
  return (
    <select
      className={classes(
        "w-full min-w-0 rounded-lg font-normal transition",
        "focus-visible:ring-brand-500/40 focus-visible:ring-2 focus-visible:outline-none",
        "disabled:cursor-not-allowed disabled:opacity-60",
        controlHeight(size),
        controlPadding(size),
        controlText(size),
        controlRole("secondary"),
        className,
      )}
      {...rest}
    >
      {children}
    </select>
  );
}
