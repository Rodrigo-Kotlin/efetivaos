import { supabase } from '@/lib/supabase'

export const ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE =
  'O schema da Engenharia SST não está disponível neste ambiente. As operações foram bloqueadas; solicite a instalação e validação do schema.'

let schemaIsAvailable = false
let schemaCheck: Promise<void> | null = null

function isMissingSchemaObject(error: { code?: string; message?: string }): boolean {
  return ['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703', '42883'].includes(error.code ?? '')
    || /could not find (the )?(table|function)|relation .* does not exist|column .* does not exist/i.test(error.message ?? '')
}

async function verifyRequiredTables(): Promise<void> {
  const results = await Promise.all([
    supabase.from('engineering_proposals').select('id').limit(0),
    supabase.from('engineering_proposal_items').select('id').limit(0),
    supabase.from('engineering_proposal_sections').select('id').limit(0),
    supabase.from('engineering_proposal_revisions').select('id').limit(0),
    supabase.from('engineering_service_categories').select('id').limit(0),
    supabase.from('engineering_services').select('id').limit(0),
  ])
  const error = results.find((result) => result.error)?.error
  if (!error) return
  if (isMissingSchemaObject(error)) throw new Error(ENGINEERING_SCHEMA_UNAVAILABLE_MESSAGE)
  if (error.code === '42501') {
    throw new Error('Sua conta não tem autorização para acessar os dados da Engenharia SST.')
  }
  throw new Error('Não foi possível validar a disponibilidade da Engenharia SST. Verifique a conexão e tente novamente.')
}

export function verifyEngineeringSchemaAvailability(): Promise<void> {
  if (schemaIsAvailable) return Promise.resolve()
  if (!schemaCheck) {
    schemaCheck = verifyRequiredTables()
      .then(() => { schemaIsAvailable = true })
      .finally(() => { schemaCheck = null })
  }
  return schemaCheck
}

export function isEngineeringSchemaUnavailableError(error: { code?: string; message?: string }): boolean {
  return isMissingSchemaObject(error)
}
