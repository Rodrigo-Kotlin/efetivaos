import type { ReactNode } from 'react'

import { formatDate, formatTaxId } from '@/features/exam-quotes/lib/format'
import { calculateTotals, itemNetCents } from '@/features/exam-quotes/lib/calculations'
import { formatCents } from '@/features/exam-quotes/lib/money'
import { readExamQuoteDocumentModel } from '@/features/exam-quotes/lib/document-model'
import type { ExamQuote, ExamQuoteSettings } from '@/features/exam-quotes/types'
import logoFull from '../../../../assets/logo/full/logo-full-transparent.png'
import letterhead from '../../../../assets/exam-quotes/letterhead/efetiva-timbre-a4-original.jpg'

const paymentLabels = { cash: 'À vista', pix: 'Pix', invoice: 'Faturamento' } as const

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="exam-quote-block mt-5">
      <h2 className="border-b-2 border-[#A6CE39] pb-1 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B6B3A]">{title}</h2>
      <div className="mt-2 text-[10.5px] leading-relaxed text-slate-700">{children}</div>
    </section>
  )
}

export function ExamQuotePreview({ quote, settings }: { quote: ExamQuote; settings: ExamQuoteSettings }) {
  const totals = calculateTotals(quote)
  const programsTotal = quote.programs.reduce((sum, program) => sum + (program.priceCents ?? 0), 0)
  const showInstitutional = quote.includeInstitutionalPage && settings.clinicImages.length > 0
  const officialLetterhead = readExamQuoteDocumentModel() === 'official_letterhead'

  return (
    <article
      className={`exam-quote-print-area mx-auto w-full max-w-[210mm] text-slate-900 shadow-xl print:max-w-none print:shadow-none ${
        officialLetterhead
          ? 'min-h-[297mm] bg-repeat-y bg-[length:210mm_297mm] px-[18mm] pb-[29mm] pt-[43mm]'
          : 'bg-white px-[14mm] py-[12mm] print:px-0 print:py-0'
      }`}
      style={officialLetterhead ? { backgroundImage: `url(${letterhead})` } : undefined}
    >
      {!officialLetterhead && <header className="flex items-start justify-between gap-6 border-b border-slate-200 pb-3">
        <img src={settings.logoDataUrl || logoFull} alt="Efetiva" className="h-12 w-auto object-contain" />
        <div className="text-right text-[9px] leading-snug text-slate-600">
          <p className="text-[11px] font-bold text-[#0B6B3A]">{settings.companyName}</p>
          {settings.address && <p>{settings.address}</p>}
          <p>
            {settings.phone && `Telefone: ${settings.phone}`}
            {settings.phone && settings.email ? ' · ' : ''}
            {settings.email && `E-mail: ${settings.email}`}
          </p>
          {settings.taxId && <p>CNPJ: {formatTaxId(settings.taxId)}</p>}
        </div>
      </header>}

      <div className="mt-6">
        <p className="text-[9px] font-bold uppercase tracking-[0.24em] text-[#0B6B3A]">Proposta comercial</p>
        <h1 className="mt-1 font-serif text-[22px] font-semibold leading-tight">Orçamento de exames ocupacionais</h1>
        <p className="mt-1 text-[10px] text-slate-500">
          {quote.number} · versão {quote.version} · emitido em {formatDate(quote.issueDate)}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-4 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-[10px]">
        <div className="col-span-1">
          <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Cliente</p>
          <p className="mt-0.5 font-semibold text-slate-900">{quote.client.legalName || 'Não informado'}</p>
          <p className="mt-0.5 text-slate-600">{quote.client.taxId ? formatTaxId(quote.client.taxId) : 'CPF/CNPJ não informado'}</p>
        </div>
        <div>
          <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Contato</p>
          <p className="mt-0.5 text-slate-600">{quote.client.email || 'E-mail não informado'}</p>
          <p className="text-slate-600">{quote.client.phone || 'Telefone não informado'}</p>
          <p className="mt-0.5 text-slate-600">{quote.client.address || 'Endereço não informado'}</p>
        </div>
        <div>
          <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">Condições</p>
          <p className="mt-0.5 text-slate-600">Validade: {quote.validityDays} dias</p>
          <p className="text-slate-600">Limite: {formatDate(quote.dueDate)}</p>
          <p className="text-slate-600">Responsável: {quote.commercialOwner}</p>
        </div>
      </div>

      {quote.title.trim() && <p className="mt-4 text-[11px] font-semibold text-slate-900">{quote.title}</p>}
      {quote.introText.trim() && <p className="mt-1 text-[10.5px] leading-relaxed text-slate-700">{quote.introText}</p>}

      <Block
        title={
          quote.pricingMode === 'quantitative'
            ? 'Exames ocupacionais solicitados'
            : 'Tabela de preços unitários — exames ocupacionais'
        }
      >
        <table className="w-full border-collapse text-[10px]">
          <thead>
            <tr className="bg-[#0B6B3A] text-left text-white">
              <th className="px-2 py-1.5 font-semibold">Descrição do exame</th>
              {quote.pricingMode === 'quantitative' ? (
                <>
                  <th className="w-12 px-2 py-1.5 text-center font-semibold">Qtd</th>
                  <th className="w-28 px-2 py-1.5 text-right font-semibold">Valor unitário</th>
                  <th className="w-28 px-2 py-1.5 text-right font-semibold">Subtotal</th>
                </>
              ) : (
                <>
                  <th className="w-24 px-2 py-1.5 text-center font-semibold">Prazo</th>
                  <th className="w-32 px-2 py-1.5 text-right font-semibold">Valor unitário</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {quote.items.map((item, index) => (
              <tr key={item.id} className={index % 2 === 1 ? 'bg-slate-50' : undefined}>
                <td className="border-b border-slate-100 px-2 py-1.5">{item.description}</td>
                {quote.pricingMode === 'quantitative' ? (
                  <>
                    <td className="border-b border-slate-100 px-2 py-1.5 text-center">{item.quantity}</td>
                    <td className="border-b border-slate-100 px-2 py-1.5 text-right">{formatCents(item.unitPriceCents)}</td>
                    <td className="border-b border-slate-100 px-2 py-1.5 text-right">
                      {formatCents(itemNetCents(item))}
                      {item.discountCents > 0 && (
                        <span className="block text-[8px] text-slate-500">desc. {formatCents(item.discountCents)}</span>
                      )}
                    </td>
                  </>
                ) : (
                  <>
                    <td className="border-b border-slate-100 px-2 py-1.5 text-center">{item.deliveryDays} dia(s)</td>
                    <td className="border-b border-slate-100 px-2 py-1.5 text-right">{formatCents(item.unitPriceCents)}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {quote.pricingMode === 'quantitative' ? (
          <div className="mt-3 ml-auto w-full max-w-[280px] space-y-1 text-[10px]">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal dos exames</span>
              <span>{formatCents(totals.grossCents)}</span>
            </div>
            {totals.itemDiscountCents > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Descontos nos itens</span>
                <span>- {formatCents(totals.itemDiscountCents)}</span>
              </div>
            )}
            {totals.quoteDiscountCents > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Desconto comercial</span>
                <span>- {formatCents(totals.quoteDiscountCents)}</span>
              </div>
            )}
            {totals.additionCents > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Acréscimos</span>
                <span>{formatCents(totals.additionCents)}</span>
              </div>
            )}
            {programsTotal > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Programas e serviços</span>
                <span>{formatCents(programsTotal)}</span>
              </div>
            )}
            <div className="flex justify-between border-t-2 border-[#A6CE39] pt-1 text-[13px] font-bold text-[#0B6B3A]">
              <span>Valor total</span>
              <span>{formatCents(totals.netCents)}</span>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-[9px] italic text-slate-500">
            Modalidade de tabela unitária: valores de referência por exame, sem quantitativo de colaboradores e sem total global.
          </p>
        )}
      </Block>

      {quote.programs.length > 0 && (
        <Block title="Programas e serviços complementares">
          <table className="w-full border-collapse text-[10px]">
            <thead>
              <tr className="bg-emerald-50 text-left text-[#0B6B3A]">
                <th className="px-2 py-1.5 font-semibold">Programa / serviço</th>
                <th className="w-40 px-2 py-1.5 text-right font-semibold">
                  {quote.pricingMode === 'quantitative' ? 'Valor' : 'Valor de referência'}
                </th>
              </tr>
            </thead>
            <tbody>
              {quote.programs.map((program) => (
                <tr key={program.id}>
                  <td className="border-b border-slate-100 px-2 py-1.5">{program.description}</td>
                  <td className="border-b border-slate-100 px-2 py-1.5 text-right">
                    {program.priceCents === null ? 'Sob consulta' : formatCents(program.priceCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Block>
      )}

      {quote.discountReason.trim() && quote.pricingMode === 'quantitative' && (
        <p className="mt-3 text-[9px] text-slate-500">Justificativa do desconto: {quote.discountReason}</p>
      )}

      {(quote.billingTerms.trim() || quote.paymentMethods.length > 0 || quote.specialConditions.trim()) && (
        <Block title="Condições comerciais">
          {quote.paymentMethods.length > 0 && (
            <p>
              <strong>Formas de pagamento:</strong> {quote.paymentMethods.map((method) => paymentLabels[method]).join(' / ')}
            </p>
          )}
          {quote.billingTerms.trim() && <p className="mt-1">{quote.billingTerms}</p>}
          {quote.specialConditions.trim() && <p className="mt-1">{quote.specialConditions}</p>}
        </Block>
      )}

      {(quote.notes.trim() || quote.additionalNotes.trim()) && (
        <Block title="Observações">
          {quote.notes.trim() && <p>{quote.notes}</p>}
          {quote.additionalNotes.trim() && <p className="mt-1">{quote.additionalNotes}</p>}
        </Block>
      )}

      {(quote.serviceHours.trim() || quote.schedulingPhone.trim() || quote.schedulingEmail.trim()) && (
        <Block title="Agendamento">
          {quote.serviceHours && <p>Horário de atendimento: {quote.serviceHours}</p>}
          {quote.schedulingPhone && <p>Telefone: {quote.schedulingPhone}</p>}
          {quote.schedulingEmail && <p>E-mail: {quote.schedulingEmail}</p>}
        </Block>
      )}

      {showInstitutional && (
        <section className="exam-quote-block mt-6 border-t border-slate-200 pt-4">
          <h2 className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B6B3A]">Sobre a Efetiva</h2>
          <p className="mt-2 text-[10px] leading-relaxed text-slate-700">{settings.institutionalText}</p>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {settings.clinicImages.map((image) => (
              <figure key={image.id}>
                <img src={image.dataUrl} alt={image.caption || 'Imagem institucional Efetiva'} className="h-auto w-full rounded object-cover" />
                {image.caption && <figcaption className="mt-1 text-[8px] italic text-slate-500">{image.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      <div className="exam-quote-block mt-8">
        <p className="text-[10px] text-slate-600">Santarém/PA, {formatDate(quote.issueDate)}.</p>
        <div className="mt-10 grid grid-cols-2 gap-10 text-[9px] text-slate-600">
          <div className="border-t border-slate-400 pt-1">{settings.companyName}</div>
          <div className="border-t border-slate-400 pt-1">Cliente / responsável</div>
        </div>
      </div>

      {!officialLetterhead && <footer className="exam-quote-block mt-8 flex justify-between border-t border-slate-200 pt-2 text-[8px] text-slate-400">
        <span>
          {settings.companyName}
          {settings.phone ? ` · ${settings.phone}` : ''}
          {settings.email ? ` · ${settings.email}` : ''}
        </span>
        <span>Documento gerado pelo Efetiva OS</span>
      </footer>}
    </article>
  )
}
