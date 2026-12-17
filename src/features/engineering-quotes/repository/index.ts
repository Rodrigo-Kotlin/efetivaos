import { isEngineeringDemoMode, ENGINEERING_REPOSITORY_MODE, requireEngineeringRepository } from './repository-mode'
import { localEngineeringRepository } from './local-repository'
import { supabaseEngineeringRepository } from './supabase-repository'
import type { EngineeringRepository } from './types'

export { ENGINEERING_REPOSITORY_MODE, isEngineeringDemoMode }
export type { EngineeringRepositoryMode } from './repository-mode'
export type * from './types'

const repository: EngineeringRepository = ENGINEERING_REPOSITORY_MODE === 'supabase' ? supabaseEngineeringRepository : localEngineeringRepository

function active(): EngineeringRepository {
  requireEngineeringRepository()
  return repository
}

export const engineeringRepository: EngineeringRepository = {
  listProposals: (filters) => active().listProposals(filters),
  getProposal: (id) => active().getProposal(id),
  saveDraft: (input) => active().saveDraft(input),
  publish: (id, expected, reason) => active().publish(id, expected, reason),
  revise: (id, reason) => active().revise(id, reason),
  cancelDraft: (id, reason) => active().cancelDraft(id, reason),
  duplicate: (id) => active().duplicate(id),
  listRevisions: (id) => active().listRevisions(id),
  getRevision: (id, revisionNumber) => active().getRevision(id, revisionNumber),
  listCategories: (options) => active().listCategories(options),
  listServices: (options) => active().listServices(options),
  saveCategory: (input) => active().saveCategory(input),
  setCategoryActive: (id, isActive, expectedRevision) => active().setCategoryActive(id, isActive, expectedRevision),
  saveService: (input) => active().saveService(input),
  setServiceActive: (id, isActive, expectedRevision) => active().setServiceActive(id, isActive, expectedRevision),
}
