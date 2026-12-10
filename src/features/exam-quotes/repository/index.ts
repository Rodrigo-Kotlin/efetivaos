// ---------------------------------------------------------------------------
// Exam quote repository facade.
//
// Every query/mutation in the UI imports this module, never the concrete
// implementation. Today it re-exports the browser-only demonstration
// repository. When the Supabase repository lands, the switch happens here and
// the demo notice is driven by repository-mode.ts in the same change.
// ---------------------------------------------------------------------------

export * from './local-repository'
