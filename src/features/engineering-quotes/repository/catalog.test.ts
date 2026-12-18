import { describe, expect, it } from 'vitest'

import { localEngineeringRepository } from './local-repository'

describe('local demonstration catalog contract', () => {
  it('enforces CAS and category/service activation integrity while preserving inactive historical links', async () => {
    const suffix = crypto.randomUUID().replaceAll('-', '').slice(0, 8)
    const category = await localEngineeringRepository.saveCategory({
      categoryId: null, expectedRevision: null, code: `test-${suffix}`, name: 'Categoria local',
      description: null, sortOrder: 50,
    })
    const service = await localEngineeringRepository.saveService({
      serviceId: null, expectedRevision: null, categoryId: category.id,
      code: `TEST-${suffix.toUpperCase()}`, name: 'Serviço local', shortDescription: null,
      technicalDescription: null, defaultUnit: 'projeto', defaultPricingMode: 'fixed', sortOrder: 0,
    })

    await expect(localEngineeringRepository.setCategoryActive(category.id, false, category.revision))
      .rejects.toThrow('Desative os serviços ativos')
    const inactiveService = await localEngineeringRepository.setServiceActive(service.id, false, service.revision)
    const inactiveCategory = await localEngineeringRepository.setCategoryActive(category.id, false, category.revision)

    const preserved = await localEngineeringRepository.saveService({
      serviceId: service.id, expectedRevision: inactiveService.revision, categoryId: category.id,
      code: service.acronym, name: 'Serviço histórico editado', shortDescription: null,
      technicalDescription: null, defaultUnit: service.billingUnit, defaultPricingMode: service.defaultPricingMode,
      sortOrder: 0,
    })
    expect(preserved.categoryId).toBe(category.id)
    await expect(localEngineeringRepository.setServiceActive(service.id, true, preserved.revision))
      .rejects.toThrow('categorias ativas')

    const other = await localEngineeringRepository.saveCategory({
      categoryId: null, expectedRevision: null, code: `dest-${suffix}`, name: 'Destino local',
      description: null, sortOrder: 51,
    })
    await localEngineeringRepository.setCategoryActive(other.id, false, other.revision)
    await expect(localEngineeringRepository.saveService({
      serviceId: service.id, expectedRevision: preserved.revision, categoryId: other.id,
      code: service.acronym, name: service.name, shortDescription: null,
      technicalDescription: null, defaultUnit: service.billingUnit, defaultPricingMode: service.defaultPricingMode,
      sortOrder: 0,
    })).rejects.toThrow('categorias ativas')
    await expect(localEngineeringRepository.saveCategory({
      categoryId: category.id, expectedRevision: inactiveCategory.revision - 1,
      code: category.code, name: 'CAS obsoleto', description: null, sortOrder: 0,
    })).rejects.toThrow('alterado em outra tela')
  })

  it('returns active selectable services only when their category is active', async () => {
    const categories = await localEngineeringRepository.listCategories()
    const services = await localEngineeringRepository.listServices()
    expect(categories.every((category) => category.active)).toBe(true)
    expect(services.every((service) => service.active && categories.some((category) => category.id === service.categoryId))).toBe(true)
  })
})
