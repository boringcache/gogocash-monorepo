/**
 * Minimal react-native stub for the node test environment.
 *
 * react-native ships Flow-typed source that vitest's parser cannot read, and
 * the modules under test only need `Platform.OS` to decide native-vs-web.
 * Mirrors the stubbing approach apps/app already uses for @sentry/react-native.
 *
 * Defaults to "ios" so the DEFAULT test path is the native one — the web path
 * is the exceptional case and is asserted explicitly where it matters.
 */
export const Platform = { OS: "ios" as string, select: <T,>(o: Record<string, T>) => o.ios ?? o.default };
export const StyleSheet = { create: <T,>(styles: T): T => styles };
