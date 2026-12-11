export type ExamQuoteDocumentModel = 'official_letterhead' | 'classic'

const STORAGE_KEY = 'efetiva-os:exam-quotes:document-model:v1'

export const DEFAULT_EXAM_QUOTE_DOCUMENT_MODEL: ExamQuoteDocumentModel = 'official_letterhead'

export function readExamQuoteDocumentModel(): ExamQuoteDocumentModel {
  if (typeof window === 'undefined') return DEFAULT_EXAM_QUOTE_DOCUMENT_MODEL
  const value = window.localStorage.getItem(STORAGE_KEY)
  return value === 'classic' || value === 'official_letterhead'
    ? value
    : DEFAULT_EXAM_QUOTE_DOCUMENT_MODEL
}

export function saveExamQuoteDocumentModel(model: ExamQuoteDocumentModel): void {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, model)
}
