import { describe, expect, it } from 'vitest'

import { createQuoteItem } from './factory'
import { engineeringServices } from '../fixtures'

describe('engineering catalog quote defaults', () => {
  it('uses the persisted pricing mode rather than inferring it from the unit label', () => {
    const recurringService = engineeringServices.find((service) => service.id === 'svc-consultoria')
    expect(recurringService?.billingUnit).toBe('mês')
    expect(createQuoteItem('svc-consultoria', engineeringServices).mode).toBe('implementation_recurring')
    expect(createQuoteItem('svc-pgr', engineeringServices).mode).toBe('fixed')
  })

  it('maps all six persisted pricing modes directly, even when the unit label is the same', () => {
    const modes = ['fixed', 'quantity_unit', 'per_participant', 'per_group', 'project_global', 'implementation_recurring'] as const
    const services = modes.map((defaultPricingMode, index) => ({
      ...engineeringServices[0],
      id: `service-${index}`,
      billingUnit: 'mês',
      defaultPricingMode,
    }))
    expect(services.map((service) => createQuoteItem(service.id, services).mode)).toEqual(modes)
  })

  it('does not introduce a catalog base price into a new proposal item', () => {
    const item = createQuoteItem('svc-consultoria', engineeringServices)
    expect(item.unitPriceCents).toBe(0)
    expect(item.globalPriceCents).toBe(0)
    expect(item.serviceId).toBe('svc-consultoria')
  })

  it('rejects an ID that is absent from the explicitly loaded catalog', () => {
    expect(() => createQuoteItem('missing-service', [])).toThrow('Selecione um serviço ativo do catálogo')
  })
})
