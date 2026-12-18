import type { EngineeringPdfDocument } from './types'
import { engineeringPdfFileName, generateEngineeringPdf } from './engineering-pdf'
import type { EngineeringRevision } from '@/features/engineering-quotes/repository'

export type EngineeringPdfSnapshot = {
  render_document: EngineeringPdfDocument
  proposal: {
    proposal_number?: string | null
    current_revision?: number
  }
  snapshot_hash?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function documentFromEngineeringSnapshot(snapshot: unknown): EngineeringPdfDocument {
  if (!isRecord(snapshot) || !isRecord(snapshot.render_document)) {
    throw new Error('Snapshot de Engenharia sem documento renderizável.')
  }
  const render = snapshot.render_document
  if (!isRecord(render.commercial) || !Array.isArray(render.services) || !Array.isArray(render.sections)
    || !Array.isArray(render.commercial.installmentValuesCents) || !Number.isSafeInteger(render.commercial.totalCents)
    || render.commercial.installmentValuesCents.some(value => !Number.isSafeInteger(value) || value < 0)
    || render.commercial.installmentValuesCents.reduce((sum, value) => sum + value, 0) !== render.commercial.totalCents
    || ('financials' in snapshot && (!isRecord(snapshot.financials) || snapshot.financials.totalCents !== render.commercial.totalCents))) {
    throw new Error('Snapshot de Engenharia inconsistente.')
  }
  const document = structuredClone(render) as EngineeringPdfDocument
  const proposal = isRecord(snapshot.proposal) ? snapshot.proposal : {}
  if (typeof proposal.proposal_number === 'string') document.proposalNumber = proposal.proposal_number
  if (typeof proposal.current_revision === 'number') document.revisionNumber = proposal.current_revision
  document.demonstrative = false
  return document
}

export function generateEngineeringPdfFromSnapshot(snapshot: unknown) {
  return generateEngineeringPdf(documentFromEngineeringSnapshot(snapshot))
}

export function generateEngineeringPdfFromRevision(revision: Pick<EngineeringRevision, 'snapshot'>) {
  return generateEngineeringPdfFromSnapshot(revision.snapshot)
}

export function downloadEngineeringPdfFromRevision(revision: Pick<EngineeringRevision, 'snapshot'>): string {
  const document = documentFromEngineeringSnapshot(revision.snapshot)
  const fileName = engineeringPdfFileName(document)
  generateEngineeringPdf(document).save(fileName)
  return fileName
}
