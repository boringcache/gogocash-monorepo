/**
 * Deliberately correct, and the counterpart the gate must stay silent on.
 *
 * Its job is to catch over-reach: a rule that fires here is banning something
 * the system prescribes. Note what is present on purpose — the hover step used
 * as a HOVER (`hover:bg-brand-600`), the control border weight
 * (`dark:border-gray-600`), the card border weight (`dark:border-gray-800`), a
 * badge fill with no interaction state, an avatar at an off-ladder height, and
 * a spinner at another.
 */
export function OnSystemFixture() {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-white/[0.03]">
      <button
        type="button"
        className="bg-brand-500 hover:bg-brand-600 disabled:bg-brand-300 inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm text-white lg:h-9"
      >
        Primary, size L
      </button>

      <button
        type="button"
        className="inline-flex h-9 items-center justify-center rounded-lg border border-gray-300 bg-white px-3 text-xs text-gray-800 hover:bg-gray-50 lg:h-7 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-200"
      >
        Secondary, size S
      </button>

      <button
        type="button"
        className="bg-error-500 hover:bg-error-600 inline-flex h-11 items-center justify-center rounded-lg px-4 text-sm text-white lg:h-9"
      >
        Danger
      </button>

      <span className="bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-400 rounded-full px-2 py-0.5 text-xs">
        A badge, which reacts to nothing and so is not judged as an action
      </span>

      <img
        alt=""
        src="/images/logo/logo-icon.svg"
        className="h-10 w-10 rounded-full object-cover"
      />

      <div className="border-t-brand-500 dark:border-t-brand-400 h-8 w-8 animate-spin rounded-full border-2 border-gray-200 dark:border-gray-800" />

      <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-800 dark:bg-white/[0.02]">
        Inset panel
      </div>
    </div>
  );
}
