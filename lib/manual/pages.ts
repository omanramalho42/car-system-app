import { normalizeName, type ManualRequest } from "./catalog"

/** Paginas de manuais no Brasil. */
const brazilianPages: Record<string, string> = {
  byd: "https://www.byd.com/br/manual-proprietario",
  chevrolet: "https://www.chevrolet.com.br/servicos/manuais",
  citroen: "https://www.citroen.com.br/meu-citroen/manuais.html",
  fiat: "https://servicos.fiat.com.br/manuais.html",
  ford: "https://www.ford.com.br/support/owner-manuals/",
  honda: "https://www.honda.com.br/pos-venda/automoveis/escolha-veiculo",
  hyundai: "https://www.hyundai.com.br/proprietarios.html",
  jeep: "https://www.jeep.com.br/proprietarios/manuais.html",
  kia: "https://www.kia.com.br/manual-do-proprietario",
  nissan: "https://www.nissan.com.br/servicos/manuais.html",
  peugeot: "https://www.peugeot.com.br/servicos-e-manuais/manuais.html",
  ram: "https://www.ram.com.br/manuais.html",
  renault: "https://www.renault.com.br/manuais.html",
  toyota: "https://www.toyota.com.br/manuais",
  volkswagen:
    "https://www.vw.com.br/pt/servicos-e-acessorios/servicos-e-produtos/manuais-e-garantia/manuais.html",
}

const internationalPages: Record<string, string> = {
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

/** Pagina de manuais da marca, a brasileira quando o app esta em portugues. */
export function findOfficialPage(makeName: string, locale: string): string | undefined {
  const make = normalizeName(makeName)
  const [first, second] =
    locale === "pt-BR" ? [brazilianPages, internationalPages] : [internationalPages, brazilianPages]
  return first[make] ?? second[make]
}

/** Busca na web pelo PDF deste carro. */
export function manualSearchUrl({ makeName, modelName, year }: ManualRequest) {
  return `https://www.google.com/search?q=${encodeURIComponent(`manual do proprietário ${makeName} ${modelName} ${year} PDF`)}`
}
