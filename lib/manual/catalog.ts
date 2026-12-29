/**
 * De onde vem o manual de cada veiculo.
 *
 * Nao existe uma API publica que devolva o manual de qualquer carro, entao so
 * usamos arquivos publicados pelas proprias montadoras. Quando nao ha arquivo
 * conhecido para o modelo/ano, a tela oferece a pagina oficial da marca e o
 * envio do PDF pelo usuario.
 */

import { msg } from "@/lib/i18n/translator"

export interface ManualRequest {
  makeName: string
  modelName: string
  year: number
}

export interface ManualSource {
  /** Estavel dentro do catalogo; e o que o navegador envia ao servidor. */
  id: string
  url: string
  title: string
  language: "pt" | "en"
  /** Observacao mostrada ao usuario, por exemplo "versao resumida". */
  note?: string
}

interface CatalogEntry {
  make: string
  models: string[]
  from: number
  to: number
  url: string
  language: "pt" | "en"
  note?: string
}

export function normalizeName(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
}

const HONDA_BR = "https://www.honda.com.br/pos-venda/automoveis/sites/customer_service/files"
const HONDA_US = "https://techinfo.honda.com/rjanisis/pubs/OM/AH"
const TOYOTA_BR = "https://www.toyota.com.br/wp-content/uploads"
const TOYOTA_US = "https://assets.sia.toyota.com/publications/en/om-s"
const HYUNDAI_BR = "https://www.hyundai.com.br/content/dam/hmb/download-manuais"
const TESLA = "https://www.tesla.com/ownersmanual"

const SHORT_VERSION = msg("Versão resumida publicada pela Toyota")

const catalog: CatalogEntry[] = [
  // Honda
  { make: "honda", models: ["Accord"], from: 2021, to: 2021, language: "pt", url: `${HONDA_BR}/2021-08/Accord%202021%20-%20Manual%20do%20Propriet%C3%A1rio_20210730.pdf` },
  { make: "honda", models: ["Accord"], from: 2021, to: 2021, language: "en", url: `${HONDA_US}/ATVA2121OM/enu/ATVA2121OM.pdf` },
  { make: "honda", models: ["Accord"], from: 2026, to: 2026, language: "en", url: `${HONDA_US}/A30A2626OMEN/enu/A30A2626OMEN.PDF` },
  { make: "honda", models: ["Prologue"], from: 2024, to: 2024, language: "en", url: `${HONDA_US}/A36R2424OM/enu/A36R2424OMEN.PDF` },
  { make: "honda", models: ["Civic"], from: 2015, to: 2015, language: "pt", url: `${HONDA_BR}/2017-05/Civic%202015%20-%20Manual%20do%20Propriet%C3%A1rio.pdf` },
  { make: "honda", models: ["Civic"], from: 2017, to: 2017, language: "pt", url: `${HONDA_BR}/2017-11/Civic%202017%20-%20Manual%20do%20propriet%C3%A1rio_20171128.pdf` },
  { make: "honda", models: ["Civic"], from: 2018, to: 2018, language: "pt", url: `${HONDA_BR}/2020-02/Civic%202018%20-%20Manual%20do%20propriet%C3%A1rio_20200207.pdf` },
  { make: "honda", models: ["Civic"], from: 2019, to: 2019, language: "pt", url: `${HONDA_BR}/2020-02/Civic%202019%20-%20Manual%20do%20propriet%C3%A1rio_20200207.pdf` },
  { make: "honda", models: ["Civic"], from: 2020, to: 2020, language: "pt", url: `${HONDA_BR}/2020-08/Civic%202020%20-%20Manual%20do%20propriet%C3%A1rio_20200805.pdf` },
  { make: "honda", models: ["Civic"], from: 2022, to: 2022, language: "en", note: msg("Edição do Civic Sedan"), url: `${HONDA_US}/AT202222OM/enu/AT202222OM.PDF` },
  { make: "honda", models: ["CR-V"], from: 2013, to: 2013, language: "pt", url: `${HONDA_BR}/2017-05/CR-V%202013%20-%20Propriet%C3%A1rio.pdf` },
  { make: "honda", models: ["CR-V"], from: 2017, to: 2017, language: "pt", url: `${HONDA_BR}/2017-11/CR-V%202017%20-%20Manual%20do%20propriet%C3%A1rio_20171128.pdf` },
  { make: "honda", models: ["CR-V"], from: 2021, to: 2021, language: "pt", url: `${HONDA_BR}/2021-08/CR-V%202021%20-%20Manual%20do%20Propriet%C3%A1rio_20210802_0.pdf` },
  { make: "honda", models: ["HR-V"], from: 2016, to: 2016, language: "pt", url: `${HONDA_BR}/2018-01/HR-V%202016%20-%20Manual%20do%20propriet%C3%A1rio.pdf` },
  { make: "honda", models: ["HR-V"], from: 2019, to: 2019, language: "pt", url: `${HONDA_BR}/2020-02/HRV%202019%20-%20Manual%20do%20Propriet%C3%A1rio_20200205.pdf` },
  { make: "honda", models: ["HR-V"], from: 2021, to: 2021, language: "pt", url: `${HONDA_BR}/2021-08/HRV%202021%20-%20Manual%20do%20Propriet%C3%A1rio_20210802.pdf` },
  { make: "honda", models: ["WR-V"], from: 2020, to: 2020, language: "pt", url: `${HONDA_BR}/2019-08/WR-V%202020%20-%20Manual%20do%20Propriet%C3%A1rio_20190604.pdf` },
  { make: "honda", models: ["City"], from: 2019, to: 2019, language: "pt", url: `${HONDA_BR}/2020-01/City%202019%20-%20Manual%20do%20propriet%C3%A1rio_20200128.pdf` },

  // Toyota
  { make: "toyota", models: ["Corolla Cross"], from: 2022, to: 2022, language: "pt", url: `${TOYOTA_BR}/2021/03/COROLLA-CROSS-MY22-01999-98B11-RP-OM9A186b_OM9A188b-Full_compressed.pdf` },
  { make: "toyota", models: ["Corolla Cross"], from: 2023, to: 2023, language: "pt", url: `${TOYOTA_BR}/2021/03/Corolla-CROSS-MY23-01999-98B51-RP.pdf` },
  { make: "toyota", models: ["Corolla"], from: 2020, to: 2021, language: "pt", note: msg("Edição brasileira de agosto de 2020"), url: `${TOYOTA_BR}/2020/09/01999-98712-RP-2.pdf` },
  { make: "toyota", models: ["Camry"], from: 2020, to: 2021, language: "pt", note: msg("Edição brasileira de agosto de 2020"), url: `${TOYOTA_BR}/2020/09/OM33E-05BRA-RP-2.pdf` },
  { make: "toyota", models: ["Prius"], from: 2020, to: 2020, language: "pt", url: `${TOYOTA_BR}/2020/12/PRIUS-MY20-OM47E-05BRAOM47E04E.pdf` },
  { make: "toyota", models: ["Yaris"], from: 2023, to: 2023, language: "pt", url: `${TOYOTA_BR}/2022/01/YARIS-PT-MY23-01999-98R00.pdf` },
  { make: "toyota", models: ["Tundra"], from: 2024, to: 2024, language: "en", note: SHORT_VERSION, url: `${TOYOTA_US}/OM0C065U/pdf/OM0C065U.pdf` },
  { make: "toyota", models: ["Highlander"], from: 2024, to: 2024, language: "en", note: SHORT_VERSION, url: `${TOYOTA_US}/OM0E232U/pdf/OM0E232U.pdf` },
  { make: "toyota", models: ["Highlander Hybrid"], from: 2024, to: 2024, language: "en", note: SHORT_VERSION, url: `${TOYOTA_US}/OM0E233U/pdf/OM0E233U.pdf` },
  { make: "toyota", models: ["Sienna"], from: 2024, to: 2024, language: "en", note: SHORT_VERSION, url: `${TOYOTA_US}/OM08067U/pdf/OM08067U.pdf` },

  // Ford
  { make: "ford", models: ["Mustang Mach-E"], from: 2025, to: 2025, language: "en", url: "https://www.fordservicecontent.com/Ford_Content/Catalog/owner_information/25_MACHE_OM_CG3920_ENG.pdf" },

  // Hyundai
  { make: "hyundai", models: ["Kona"], from: 2025, to: 2026, language: "pt", url: `${HYUNDAI_BR}/kona/manual_proprietario_kona_25_26.pdf` },
  { make: "hyundai", models: ["Palisade"], from: 2025, to: 2025, language: "pt", url: `${HYUNDAI_BR}/MP_PALISADE_LX2_PE-2025-pt_BR-WEB.pdf` },

  // Tesla publica um PDF por geracao, sempre atualizado
  { make: "tesla", models: ["Model Y"], from: 2025, to: 2100, language: "en", url: `${TESLA}/modely/en_us/Owners_Manual.pdf` },
  { make: "tesla", models: ["Model 3"], from: 2024, to: 2100, language: "en", url: `${TESLA}/model3/en_us/Owners_Manual.pdf` },
  { make: "tesla", models: ["Model 3"], from: 2017, to: 2023, language: "en", url: `${TESLA}/2017_2023_model3/en_us/Owners_Manual.pdf` },
  { make: "tesla", models: ["Model X"], from: 2021, to: 2100, language: "en", url: `${TESLA}/modelx/en_us/Owners_Manual.pdf` },
  { make: "tesla", models: ["Model X"], from: 2015, to: 2020, language: "en", url: `${TESLA}/2015_2020_modelx/en_us/Owners_Manual.pdf` },
  { make: "tesla", models: ["Model S"], from: 2021, to: 2100, language: "en", url: `${TESLA}/models/en_us/Owners_Manual.pdf` },
  { make: "tesla", models: ["Cybertruck"], from: 2024, to: 2100, language: "en", url: `${TESLA}/cybertruck/en_us/Owners_Manual.pdf` },
]

/** A Nissan segue um padrao de endereco por modelo e ano. */
function nissanSources({ modelName, year }: ManualRequest): ManualSource[] {
  const words = modelName.trim().split(/\s+/).filter((w) => /^[a-z0-9-]+$/i.test(w))
  if (words.length === 0) return []
  if (year >= 2021) {
    const slug = words.join("-").toLowerCase()
    return [
      {
        id: `nissan-${slug}-${year}`,
        url: `https://www.nissanusa.com/content/dam/Nissan/us/manuals-and-guides/${slug}/${year}/${year}-nissan-${slug}-owner-manual.pdf`,
        title: `Nissan ${modelName} ${year}`,
        language: "en",
      },
    ]
  }
  if (year >= 2018) {
    const slug = words.map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join("-")
    return [
      {
        id: `nissan-${slug.toLowerCase()}-${year}`,
        url: `https://owners.nissanusa.com/content/techpub/ManualsAndGuides/${slug}/${year}/${year}-${slug}-owner-manual.pdf`,
        title: `Nissan ${modelName} ${year}`,
        language: "en",
      },
    ]
  }
  return []
}

/** Fontes oficiais do manual, com portugues primeiro. Nunca devolve manual de outro ano. */
export function findManualSources(request: ManualRequest): ManualSource[] {
  const make = normalizeName(request.makeName)
  if (make === "nissan") return nissanSources(request)

  const model = normalizeName(request.modelName)
  return catalog
    .filter(
      (e) =>
        e.make === make &&
        request.year >= e.from &&
        request.year <= e.to &&
        e.models.some((m) => normalizeName(m) === model)
    )
    .sort((a, b) => Number(b.language === "pt") - Number(a.language === "pt"))
    .map((e) => ({
      id: `${make}-${model}-${e.from}-${e.language}`,
      url: e.url,
      title: `${request.makeName} ${request.modelName} ${request.year}`,
      language: e.language,
      note: e.note,
    }))
}

/** Dominios de onde o servidor aceita baixar, inclusive depois de redirecionamentos. */
const ALLOWED_DOMAINS = [
  "honda.com.br",
  "honda.com",
  "toyota.com.br",
  "toyota.com",
  "fordservicecontent.com",
  "hyundai.com.br",
  "tesla.com",
  "nissanusa.com",
]

export function isAllowedManualUrl(url: string) {
  try {
    const { protocol, hostname, port } = new URL(url)
    if (protocol !== "https:" || port) return false
    return ALLOWED_DOMAINS.some((d) => hostname === d || hostname.endsWith(`.${d}`))
  } catch {
    return false
  }
}

const officialPages: Record<string, string> = {
  audi: "https://ownersmanual.audiusa.com/",
  buick: "https://www.buick.com/support/vehicle/manuals-guides",
  cadillac: "https://www.cadillac.com/support/vehicle/manuals-guides",
  chevrolet: "https://www.chevrolet.com/support/vehicle/manuals-and-guides",
  ford: "https://www.ford.com/support/owner-manuals/",
  honda: "https://mygarage.honda.com/s/owners-manuals",
  infiniti: "https://www.infinitiusa.com/owners/ownership/manuals-guides.html",
  jeep: "https://www.mopar.com/jeep/en-us/my-vehicle/owners-manual.html",
  kia: "https://owners.kia.com/content/owners/en/manuals.html",
  lexus: "https://www.lexus.com/My-Lexus/resources#manuals_and_guides_promo",
  mercedesbenz: "https://www.mbusa.com/en/owners/manuals",
  nissan: "https://www.nissanusa.com/owners/manuals-guides.html",
  ram: "https://www.mopar.com/ramtrucks/en-us/my-vehicle/owners-manual.html",
  tesla: "https://www.tesla.com/ownersmanual",
  toyota: "https://www.toyota.com/owners/resources/owners-manuals",
}

/** Pagina oficial da marca; sem uma conhecida, cai numa busca na web. */
export function findManualPage(request: ManualRequest): { url: string; official: boolean } {
  const url = officialPages[normalizeName(request.makeName)]
  if (url) return { url, official: true }
  const query = `manual do proprietário ${request.makeName} ${request.modelName} ${request.year} PDF`
  return { url: `https://www.google.com/search?q=${encodeURIComponent(query)}`, official: false }
}
