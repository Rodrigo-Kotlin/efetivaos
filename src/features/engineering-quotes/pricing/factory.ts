import type { EngineeringService } from '@/features/engineering-quotes/types'
import type { QuoteItemDraft } from './types'

export function createQuoteItem(serviceId: string, services: EngineeringService[]): QuoteItemDraft {
  const service = services.find((item) => item.id === serviceId)
  if (!service) throw new Error('Selecione um serviço ativo do catálogo antes de adicionar o item.')
  return {
    id: `item-${Date.now()}-${serviceId}`,
    serviceId,
    description: service.name,
    mode: service.defaultPricingMode,
    unitLabel: service.billingUnit,
    quantity: '1',
    unitPriceCents: 0,
    participants: '1',
    participantPriceCents: 0,
    groups: '1',
    groupPriceCents: 0,
    globalPriceCents: 0,
    implementationCents: 0,
    monthlyCents: 0,
    months: '1',
    franchiseEmployees: '0',
    estimatedEmployees: '0',
    extraEmployeeCents: 0,
    discountCents: 0,
    included: false,
    internalNote: '',
    commercialNote: '',
  }
}
