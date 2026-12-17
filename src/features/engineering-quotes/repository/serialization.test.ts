import { describe, expect, it } from 'vitest'

import { serializeEngineeringProposalItems } from './supabase-repository'
import { createQuoteItem } from '../pricing/factory'
import { engineeringServices } from '../fixtures'

describe('engineering commercial serialization', () => {
  it('preserves decimal commas and rejects invalid JSON numbers instead of coercing to zero', () => {
    const item = { ...createQuoteItem('svc-pgr', engineeringServices), mode: 'quantity_unit' as const, quantity: '2,125' }
    expect(serializeEngineeringProposalItems([item])[0].quantity).toBe(2.125)
    for (const invalid of [{ quantity: '2,1234' }, { months: '1.5' }, { discountCents: 0.5 }, { unitPriceCents: null }]) {
      const payload = JSON.parse(JSON.stringify([{ ...item, ...invalid }]))
      expect(() => serializeEngineeringProposalItems(payload)).toThrow()
    }
  })
  it('preserves all persisted commercial fields and cent precision', () => {
    const [item] = serializeEngineeringProposalItems([{
      id: 'item-1',
      serviceId: 'not-a-uuid',
      description: 'Treinamento',
      mode: 'implementation_recurring',
      unitLabel: 'mês',
      quantity: '1',
      unitPriceCents: 0,
      participants: '20',
      participantPriceCents: 0,
      groups: '2',
      groupPriceCents: 0,
      globalPriceCents: 0,
      implementationCents: 125001,
      monthlyCents: 3333,
      months: '3',
      franchiseEmployees: '10',
      estimatedEmployees: '12',
      extraEmployeeCents: 1001,
      discountCents: 17,
      included: true,
      internalNote: 'custo interno',
      commercialNote: 'condição negociada',
    }])

    expect(item).toMatchObject({
      sort_order: 0,
      service_id: null,
      quantity: 1,
      implementation_price: 1250.01,
      recurring_price: 33.33,
      recurring_period: 3,
      extra_employee_price: 10.01,
      franchise_employees: 10,
      estimated_employees: 12,
      discount_amount: 0.17,
      included_flag: true,
      internal_note: 'custo interno',
      commercial_note: 'condição negociada',
    })
  })
})
