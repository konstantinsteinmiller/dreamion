export interface IElectronAPI {
  quitApp: () => void
}

declare global {
  interface Window {
    electronAPI: IElectronAPI
  }
}

interface WavedashSDK {
  init(options?: { debug?: boolean }): void;

  updateLoadProgressZeroToOne(progress: number): void;
}

declare global {
  interface Window {
    WavedashJS: Promise<WavedashSDK>;
  }
}

// NOTE: the `virtual:campaign-overrides` / `virtual:world-placements` ambient
// module declarations live in the root-level `env.d.ts` (a script file), where
// `declare module` is unambiguously global and resolves during vue-tsc --build.
// Declaring them here (a module file) did not resolve for consumers.