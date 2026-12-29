import "server-only"
import { isValidCnpj, normalizeCnpj } from "./cnpj"

export interface Company {
  cnpj: string
  active: boolean
  status: string
  legalName: string
  tradeName: string
  cnae: string
  cnaeDescription: string
  /** Falso quando nenhuma atividade registrada é do ramo automotivo. */
  automotive: boolean
  phone: string
  zip: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
}

export type CompanyLookup =
  | { ok: true; company: Company }
  | { ok: false; reason: "invalid" | "not-found" | "unavailable" }

/** BrasilAPI e Minha Receita publicam os dados abertos da Receita Federal no mesmo formato. */
const SOURCES = [
  (cnpj: string) => `https://brasilapi.com.br/api/cnpj/v1/${cnpj}`,
  (cnpj: string) => `https://minhareceita.org/${cnpj}`,
]

const text = (value: unknown) => (value === null || value === undefined ? "" : String(value).trim())

export function parseCompany(cnpj: string, data: Record<string, unknown>): Company {
  const secondary = Array.isArray(data.cnaes_secundarios)
    ? data.cnaes_secundarios.map((c: { codigo?: unknown }) => text(c?.codigo))
    : []
  const cnae = text(data.cnae_fiscal)
  const status = text(data.descricao_situacao_cadastral)
  return {
    cnpj,
    active: Number(data.situacao_cadastral) === 2 || status.toUpperCase() === "ATIVA",
    status,
    legalName: text(data.razao_social),
    tradeName: text(data.nome_fantasia),
    cnae,
    cnaeDescription: text(data.cnae_fiscal_descricao),
    // Divisão 45 da CNAE: comércio e reparação de veículos.
    automotive: [cnae, ...secondary].some((code) => code.startsWith("45")),
    phone: text(data.ddd_telefone_1).replace(/\D/g, ""),
    zip: text(data.cep).replace(/\D/g, "").padStart(8, "0"),
    street: [text(data.descricao_tipo_de_logradouro), text(data.logradouro)].filter(Boolean).join(" "),
    number: text(data.numero),
    complement: text(data.complemento).replace(/\s+/g, " "),
    district: text(data.bairro),
    city: text(data.municipio),
    state: text(data.uf),
  }
}

export async function lookupCompany(value: string): Promise<CompanyLookup> {
  if (!isValidCnpj(value)) return { ok: false, reason: "invalid" }
  const cnpj = normalizeCnpj(value)
  let notFound = false

  for (const source of SOURCES) {
    try {
      const response = await fetch(source(cnpj), {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      })
      if (response.ok) return { ok: true, company: parseCompany(cnpj, await response.json()) }
      if (response.status === 404) notFound = true
    } catch (error) {
      console.error("Consulta de CNPJ falhou", source(""), error)
    }
  }
  return { ok: false, reason: notFound ? "not-found" : "unavailable" }
}

export const lookupMessages = {
  invalid: "CNPJ inválido. Confira os números digitados.",
  "not-found": "Este CNPJ não foi encontrado na base da Receita Federal.",
  unavailable: "A consulta à Receita Federal está fora do ar. Tente de novo em alguns minutos.",
} as const

export const inactiveMessage = (status: string) =>
  `Este CNPJ está com situação "${status || "desconhecida"}" na Receita Federal. Só empresas ativas podem ter loja.`
