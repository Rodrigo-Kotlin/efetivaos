import { Activity, BriefcaseBusiness, Check, ClipboardList, FileText, FlaskConical, GraduationCap, MapPinned, Plus, Search, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DemoBanner, EngineeringHeader, Panel, PanelTitle } from '@/features/engineering-quotes/components/engineering-ui'
import { useAuth } from '@/features/auth/auth-context'
import { isEngineeringDemoMode, engineeringRepository } from '@/features/engineering-quotes/repository'
import type { EngineeringCatalogCategory, EngineeringService, PricingMode } from '@/features/engineering-quotes/types'
import type { SaveEngineeringCategoryInput, SaveEngineeringServiceInput } from '@/features/engineering-quotes/repository'

const icons = [ClipboardList, FileText, Activity, FlaskConical, GraduationCap, BriefcaseBusiness, MapPinned]
const pricingModeLabels: Record<PricingMode, string> = {
  fixed: 'Preço fixo por projeto',
  quantity_unit: 'Quantidade × unidade',
  per_participant: 'Por participante',
  per_group: 'Por grupo',
  project_global: 'Valor global do projeto',
  implementation_recurring: 'Implantação + recorrência',
}

type CategoryForm = {
  id: string | null
  expectedRevision: number | null
  code: string
  name: string
  description: string
  sortOrder: string
}

type ServiceForm = {
  id: string | null
  expectedRevision: number | null
  categoryId: string
  code: string
  name: string
  shortDescription: string
  technicalDescription: string
  defaultUnit: string
  defaultPricingMode: PricingMode
  sortOrder: string
}

const emptyCategory: CategoryForm = { id: null, expectedRevision: null, code: '', name: '', description: '', sortOrder: '0' }
const emptyService: ServiceForm = {
  id: null, expectedRevision: null, categoryId: '', code: '', name: '', shortDescription: '',
  technicalDescription: '', defaultUnit: 'projeto', defaultPricingMode: 'fixed', sortOrder: '0',
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.'
}

export default function EngineeringServicesPage() {
  const { profile } = useAuth()
  const isAdmin = profile?.active === true && profile.role === 'admin'
  const isDemo = isEngineeringDemoMode()
  const [categories, setCategories] = useState<EngineeringCatalogCategory[]>([])
  const [services, setServices] = useState<EngineeringService[]>([])
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [categoryForm, setCategoryForm] = useState<CategoryForm | null>(null)
  const [serviceForm, setServiceForm] = useState<ServiceForm | null>(null)

  const loadCatalog = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [nextCategories, nextServices] = await Promise.all([
        engineeringRepository.listCategories({ includeInactive: isAdmin }),
        engineeringRepository.listServices({ includeInactive: isAdmin }),
      ])
      setCategories(nextCategories)
      setServices(nextServices)
    } catch (error) {
      setCategories([])
      setServices([])
      setLoadError(messageOf(error))
    } finally {
      setLoading(false)
    }
  }, [isAdmin])

  useEffect(() => {
    let active = true
    Promise.all([
      engineeringRepository.listCategories({ includeInactive: isAdmin }),
      engineeringRepository.listServices({ includeInactive: isAdmin }),
    ]).then(([nextCategories, nextServices]) => {
      if (!active) return
      setCategories(nextCategories)
      setServices(nextServices)
    }).catch((error: unknown) => {
      if (!active) return
      setCategories([])
      setServices([])
      setLoadError(messageOf(error))
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [isAdmin])

  const visibleServices = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR')
    return services.filter((service) => {
      const category = categories.find((item) => item.id === service.categoryId)
      const matchesSearch = !term || `${service.name} ${service.acronym} ${service.commercialDescription} ${service.technicalScope} ${service.billingUnit} ${category?.name ?? ''}`.toLocaleLowerCase('pt-BR').includes(term)
      return matchesSearch
        && (!categoryFilter || service.categoryId === categoryFilter)
        && (statusFilter === 'all' || (statusFilter === 'active' ? service.active && category?.active : !service.active))
    })
  }, [categories, categoryFilter, search, services, statusFilter])

  const categoriesToShow = useMemo(() => categories.filter((category) => {
    if (categoryFilter && category.id !== categoryFilter) return false
    const hasVisibleService = visibleServices.some((service) => service.categoryId === category.id)
    return isAdmin || hasVisibleService
  }), [categories, categoryFilter, isAdmin, visibleServices])

  async function submitCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!categoryForm || !isAdmin) return
    setBusy(true)
    setActionError(null)
    const input: SaveEngineeringCategoryInput = {
      categoryId: categoryForm.id,
      expectedRevision: categoryForm.expectedRevision,
      code: categoryForm.code.trim(),
      name: categoryForm.name.trim(),
      description: categoryForm.description.trim() || null,
      sortOrder: Number(categoryForm.sortOrder),
    }
    try {
      await engineeringRepository.saveCategory(input)
      setCategoryForm(null)
      await loadCatalog()
    } catch (error) {
      setActionError(messageOf(error))
      if (messageOf(error).includes('alterado em outra tela')) await loadCatalog()
    } finally {
      setBusy(false)
    }
  }

  async function submitService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!serviceForm || !isAdmin) return
    setBusy(true)
    setActionError(null)
    const input: SaveEngineeringServiceInput = {
      serviceId: serviceForm.id,
      expectedRevision: serviceForm.expectedRevision,
      categoryId: serviceForm.categoryId,
      code: serviceForm.code.trim(),
      name: serviceForm.name.trim(),
      shortDescription: serviceForm.shortDescription.trim() || null,
      technicalDescription: serviceForm.technicalDescription.trim() || null,
      defaultUnit: serviceForm.defaultUnit.trim(),
      defaultPricingMode: serviceForm.defaultPricingMode,
      sortOrder: Number(serviceForm.sortOrder),
    }
    try {
      await engineeringRepository.saveService(input)
      setServiceForm(null)
      await loadCatalog()
    } catch (error) {
      setActionError(messageOf(error))
      if (messageOf(error).includes('alterado em outra tela')) await loadCatalog()
    } finally {
      setBusy(false)
    }
  }

  async function toggleCategory(category: EngineeringCatalogCategory) {
    if (!isAdmin || busy) return
    if (!window.confirm(category.active
      ? `Desativar a categoria "${category.name}"? Os serviços e propostas existentes não serão apagados.`
      : `Reativar a categoria "${category.name}"? Os serviços não serão reativados automaticamente.`)) return
    setBusy(true)
    setActionError(null)
    try {
      await engineeringRepository.setCategoryActive(category.id, !category.active, category.revision)
      await loadCatalog()
    } catch (error) {
      setActionError(messageOf(error))
      if (messageOf(error).includes('alterado em outra tela')) await loadCatalog()
    } finally {
      setBusy(false)
    }
  }

  async function toggleService(service: EngineeringService) {
    if (!isAdmin || busy) return
    if (!window.confirm(service.active
      ? `Desativar "${service.name}"? O serviço deixará de ser oferecido em novas propostas; registros existentes serão preservados.`
      : `Reativar "${service.name}" para novas propostas?`)) return
    setBusy(true)
    setActionError(null)
    try {
      await engineeringRepository.setServiceActive(service.id, !service.active, service.revision)
      await loadCatalog()
    } catch (error) {
      setActionError(messageOf(error))
      if (messageOf(error).includes('alterado em outra tela')) await loadCatalog()
    } finally {
      setBusy(false)
    }
  }

  function editCategory(category: EngineeringCatalogCategory) {
    setServiceForm(null)
    setCategoryForm({
      id: category.id, expectedRevision: category.revision, code: category.code, name: category.name,
      description: category.description ?? '', sortOrder: String(category.sortOrder),
    })
  }

  function editService(service: EngineeringService) {
    setCategoryForm(null)
    setServiceForm({
      id: service.id, expectedRevision: service.revision, categoryId: service.categoryId,
      code: service.acronym, name: service.name, shortDescription: service.commercialDescription,
      technicalDescription: service.technicalScope, defaultUnit: service.billingUnit,
      defaultPricingMode: service.defaultPricingMode, sortOrder: String(service.sortOrder),
    })
  }

  const activeCategories = categories.filter((category) => category.active)
  const serviceFormCategoryChoices = serviceForm?.id
    ? categories.filter((category) => category.active || category.id === serviceForm.categoryId)
    : activeCategories

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      <EngineeringHeader
        title="Catálogo de serviços"
        description="Consulte serviços ativos e seus padrões de cobrança. O preço é definido em cada proposta."
        actions={<Link to="/engenharia/propostas/nova"><Button><Plus className="size-4" /> Usar na proposta</Button></Link>}
      />
      {isDemo && <DemoBanner />}
      {loadError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"><span>{loadError}</span><Button variant="outline" onClick={() => void loadCatalog()}>Tentar novamente</Button></div>}
      {actionError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{actionError}</div>}

      {isAdmin && <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => { setServiceForm(null); setCategoryForm({ ...emptyCategory }) }}><Plus className="size-4" /> Nova categoria</Button>
        <Button type="button" variant="outline" disabled={!activeCategories.length} onClick={() => {
          setCategoryForm(null)
          setServiceForm({ ...emptyService, categoryId: activeCategories[0]?.id ?? '' })
        }}><Plus className="size-4" /> Novo serviço</Button>
      </div>}

      {categoryForm && isAdmin && <Panel>
        <form className="space-y-4" onSubmit={(event) => void submitCategory(event)}>
          <div className="flex items-center justify-between"><PanelTitle title={categoryForm.id ? 'Editar categoria' : 'Nova categoria'} description="Código estável, nome e ordenação do catálogo." /><Button type="button" variant="ghost" size="icon" aria-label="Cancelar categoria" onClick={() => setCategoryForm(null)}><X className="size-4" /></Button></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Código<Input required minLength={2} maxLength={80} pattern="[a-z0-9][a-z0-9_-]{1,79}" value={categoryForm.code} onChange={(event) => setCategoryForm({ ...categoryForm, code: event.target.value.toLowerCase() })} /></label>
            <label className="text-sm font-medium">Nome<Input required minLength={2} maxLength={160} value={categoryForm.name} onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })} /></label>
            <label className="text-sm font-medium sm:col-span-2">Descrição<textarea maxLength={5000} className="mt-1 min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm" value={categoryForm.description} onChange={(event) => setCategoryForm({ ...categoryForm, description: event.target.value })} /></label>
            <label className="text-sm font-medium">Ordem<Input required type="number" min={0} step={1} value={categoryForm.sortOrder} onChange={(event) => setCategoryForm({ ...categoryForm, sortOrder: event.target.value })} /></label>
          </div>
          <div className="flex gap-2"><Button disabled={busy}>{busy ? 'Salvando…' : 'Salvar categoria'}</Button><Button type="button" variant="outline" onClick={() => setCategoryForm(null)}>Cancelar</Button></div>
        </form>
      </Panel>}

      {serviceForm && isAdmin && <Panel>
        <form className="space-y-4" onSubmit={(event) => void submitService(event)}>
          <div className="flex items-center justify-between"><PanelTitle title={serviceForm.id ? 'Editar serviço' : 'Novo serviço'} description="O serviço não possui preço-base; informe valores na proposta." /><Button type="button" variant="ghost" size="icon" aria-label="Cancelar serviço" onClick={() => setServiceForm(null)}><X className="size-4" /></Button></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Categoria<select required className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" value={serviceForm.categoryId} onChange={(event) => setServiceForm({ ...serviceForm, categoryId: event.target.value })}><option value="">Selecione</option>{serviceFormCategoryChoices.map((category) => <option key={category.id} value={category.id}>{category.name}{category.active ? '' : ' (inativa)'}</option>)}</select></label>
            <label className="text-sm font-medium">Código<Input required minLength={2} maxLength={40} pattern="[A-Z0-9][A-Z0-9_-]{1,39}" value={serviceForm.code} onChange={(event) => setServiceForm({ ...serviceForm, code: event.target.value.toUpperCase() })} /></label>
            <label className="text-sm font-medium sm:col-span-2">Nome<Input required minLength={2} maxLength={160} value={serviceForm.name} onChange={(event) => setServiceForm({ ...serviceForm, name: event.target.value })} /></label>
            <label className="text-sm font-medium sm:col-span-2">Descrição breve<textarea maxLength={5000} className="mt-1 min-h-16 w-full rounded-lg border border-slate-200 p-3 text-sm" value={serviceForm.shortDescription} onChange={(event) => setServiceForm({ ...serviceForm, shortDescription: event.target.value })} /></label>
            <label className="text-sm font-medium sm:col-span-2">Descrição técnica<textarea maxLength={5000} className="mt-1 min-h-20 w-full rounded-lg border border-slate-200 p-3 text-sm" value={serviceForm.technicalDescription} onChange={(event) => setServiceForm({ ...serviceForm, technicalDescription: event.target.value })} /></label>
            <label className="text-sm font-medium">Unidade padrão<Input required minLength={1} maxLength={80} value={serviceForm.defaultUnit} onChange={(event) => setServiceForm({ ...serviceForm, defaultUnit: event.target.value })} /></label>
            <label className="text-sm font-medium">Modo de cobrança<select className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" value={serviceForm.defaultPricingMode} onChange={(event) => setServiceForm({ ...serviceForm, defaultPricingMode: event.target.value as PricingMode })}>{Object.entries(pricingModeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="text-sm font-medium">Ordem<Input required type="number" min={0} step={1} value={serviceForm.sortOrder} onChange={(event) => setServiceForm({ ...serviceForm, sortOrder: event.target.value })} /></label>
          </div>
          <div className="flex gap-2"><Button disabled={busy || !serviceForm.categoryId}>{busy ? 'Salvando…' : 'Salvar serviço'}</Button><Button type="button" variant="outline" onClick={() => setServiceForm(null)}>Cancelar</Button></div>
        </form>
      </Panel>}

      <Panel>
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto]">
          <label className="text-sm font-semibold text-slate-700">Pesquisar serviço<div className="relative mt-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" /><Input className="pl-10" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome, código ou descrição" /></div></label>
          <label className="text-sm font-semibold text-slate-700">Categoria<select aria-label="Filtrar por categoria" className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">Todas as categorias</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
          {isAdmin && <label className="text-sm font-semibold text-slate-700">Situação<select aria-label="Filtrar por situação" className="mt-1 h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option value="active">Ativos</option><option value="inactive">Inativos</option><option value="all">Todos</option></select></label>}
        </div>
      </Panel>

      {loading && <div role="status" className="grid gap-4 md:grid-cols-2"><div className="h-36 animate-pulse rounded-2xl bg-slate-100" /><div className="h-36 animate-pulse rounded-2xl bg-slate-100" /><span className="sr-only">Carregando catálogo…</span></div>}
      {!loading && !loadError && categoriesToShow.length === 0 && (
        <Panel><div className="py-8 text-center"><Search className="mx-auto size-7 text-slate-400" /><p className="mt-3 font-semibold text-slate-900">{services.length === 0 ? 'Nenhum serviço ativo cadastrado' : 'Nenhum serviço encontrado'}</p><p className="mt-1 text-sm text-slate-600">{services.length === 0 ? (isAdmin ? 'Crie uma categoria e cadastre os primeiros serviços.' : 'O catálogo ainda não possui serviços disponíveis.') : 'Ajuste os filtros ou limpe a pesquisa.'}</p>{isAdmin && categories.length === 0 && <Button className="mt-4" onClick={() => setCategoryForm({ ...emptyCategory })}><Plus className="size-4" /> Nova categoria</Button>}</div></Panel>
      )}
      {!loading && !loadError && categoriesToShow.map((category, index) => {
        const Icon = icons[index % icons.length]
        const categoryServices = visibleServices.filter((service) => service.categoryId === category.id)
        if (!isAdmin && !categoryServices.length) return null
        return <Panel key={category.id}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800"><Icon className="size-5" /></span><div><h2 className="font-serif text-xl font-semibold text-slate-950">{category.name}</h2><p className="mt-1 text-xs text-slate-500">{category.code} · {category.active ? 'Ativa' : 'Inativa'} · ordem {category.sortOrder}</p>{category.description && <p className="mt-2 text-sm leading-6 text-slate-600">{category.description}</p>}</div></div>
            {isAdmin && <div className="flex gap-2"><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => editCategory(category)}>Editar categoria</Button><Button type="button" variant={category.active ? 'destructive' : 'outline'} size="sm" disabled={busy} onClick={() => void toggleCategory(category)}>{category.active ? 'Desativar' : 'Ativar'}</Button></div>}
          </div>
          {categoryServices.length > 0
            ? <div className="mt-5 grid gap-3 lg:grid-cols-2">{categoryServices.map((service) => <article key={service.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3"><div><p className="font-semibold text-slate-950">{service.name}</p><p className="mt-1 text-xs font-bold uppercase tracking-wider text-emerald-800">{service.acronym} · {service.billingUnit}</p></div><span className={`rounded-full px-2.5 py-1 text-xs ${service.active ? 'bg-emerald-50 text-emerald-900' : 'bg-slate-100 text-slate-600'}`}>{service.active ? 'Ativo' : 'Inativo'}</span></div>
              {service.commercialDescription && <p className="mt-3 text-sm leading-6 text-slate-600">{service.commercialDescription}</p>}
              {service.technicalScope && <p className="mt-3 text-xs text-slate-500"><strong>Escopo técnico:</strong> {service.technicalScope}</p>}
              <p className="mt-3 text-xs text-slate-600">Padrão de cobrança: {pricingModeLabels[service.defaultPricingMode]}</p>
              {isAdmin && <div className="mt-4 flex gap-2"><Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => editService(service)}>Editar serviço</Button><Button type="button" variant={service.active ? 'destructive' : 'outline'} size="sm" disabled={busy || (!service.active && !category.active)} onClick={() => void toggleService(service)}>{service.active ? 'Desativar' : 'Ativar'}</Button></div>}
              {!isAdmin && service.active && category.active && <Link className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-emerald-800 hover:underline" to="/engenharia/propostas/nova" state={{ engineeringServiceId: service.id }}><Check className="size-4" /> Selecionar na proposta</Link>}
            </article>)}</div>
            : isAdmin && <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-600">{category.active ? 'Ainda não há serviços nesta categoria.' : 'Categoria inativa. Reative-a para associar novos serviços.'}</p>}
        </Panel>
      })}
    </div>
  )
}
