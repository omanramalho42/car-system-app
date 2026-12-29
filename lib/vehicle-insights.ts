import { msg } from "./i18n/translator"
import { nameKey } from "./names"

/**
 * Ficha pesquisada de cada modelo: problemas conhecidos, pecas dificeis e revisoes por quilometragem.
 *
 * Regras para acrescentar um item:
 * - so entra o que esta escrito na pagina de `source`; nada de memoria;
 * - `origin` diz quem afirma: a montadora, um recall, a imprensa ou os donos;
 * - titulo, descricao e `appliesTo` levam msg(), e aparecem na tela com t(texto);
 * - modelo sem itens quer dizer "ainda nao pesquisado", nunca "sem problemas".
 */

export type InsightKind = "problem" | "maintenance" | "rare-part"
export type InsightOrigin = "fabricante" | "recall" | "imprensa" | "donos"

export interface VehicleInsight {
  id: string
  kind: InsightKind
  title: string
  description: string
  /** Orientacao que se repete em varios itens, mostrada depois da descricao. */
  note?: string
  /** Intervalo de troca ou inspecao. */
  everyKm?: number
  /** Quilometragem em que o problema costuma aparecer, quando a fonte cita. */
  typicalKm?: number
  origin: InsightOrigin
  sourceName: string
  sourceUrl: string
  /** Motor, cambio ou lote a que se refere, quando nao vale para o modelo todo. */
  appliesTo?: string
}

export interface InsightQuery {
  makeName: string
  modelName: string
  year: number
  version?: string
}

const sources = {
  fluidos: ["AutoPapo: prazos de 18 marcas", "https://autopapo.com.br/noticia/quando-trocar-o-fluido-do-cambio-automatico/"],
  asxForum: ["CarroClub: fórum do ASX", "https://www.carroclub.com.br/carros/mitsubishi/asx/forum/?ordem=maisuteis&p=3"],
  asxFreio: ["Mecânica Online", "https://mecanicaonline.com.br/2021/06/recall-devido-problema-na-pinca-do-freio-traseiro-nos-modelos-modelos-asx-e-outlander/"],
  mitsubishiCorreia: ["AutoPapo", "https://autopapo.com.br/noticia/recall-asx-lancer-e-outlander-sao-convocados-pela-mitsubshi/"],
  mitsubishiRele: ["AutoPapo", "https://autopapo.com.br/noticia/recall-da-mitsubishi-motor-pode-desligar/"],
  lancerTrocador: ["Reclame Aqui: Lancer 2014", "https://www.reclameaqui.com.br/mitsubishi/problema-cronico-no-cambio-cvt-do-mitsubishi-lancer_h1seIBvUHYxA2ly_/"],
  trocador: ["O Mecânico", "https://omecanico.com.br/?p=120020"],
  trocador18: ["O Mecânico", "https://omecanico.com.br/?p=122435"],
  procon: ["AutoPapo", "https://autopapo.com.br/curta/procon-descarta-recall-cambio-at6-jeep-e-fiat/"],
  toroDonos: ["Vrum", "https://www.vrum.com.br/aceleradas/2025/03/7092227-fiat-toro-veja-as-principais-reclamacoes-da-picape-intermediaria.html"],
  toroRecall: ["AutoPapo", "https://autopapo.com.br/noticia/fiat-convoca-recall-da-toro/"],
  t270Bomba: ["AutoPapo", "https://autopapo.com.br/noticia/recall-jeep-renegade-compass-commander/"],
  retentor: ["Vrum", "https://www.vrum.com.br/aceleradas/2024/10/6956935-carros-da-fiat-e-jeep-com-motores-1-0-e-1-3-turbo-enfrentam-vazamento-de-oleo.html"],
  renegadeVidro: ["Reclame Aqui", "https://www.reclameaqui.com.br/gambatto-veiculos/renegade-mais-de-60-dias-parado-nao-tem-para-brisas-para-trocar-e-querem-mais-90-de-prazo_zmp1WSUVUdEsPKYA/"],
  fiatCambio: ["AutoPapo", "https://autopapo.com.br/noticia/fiat-convoca-11-mil-defeito-cambio/"],
  strada: ["AUTOO", "https://www.autoo.com.br/do-que-os-donos-da-fiat-strada-reclamam-em-2026-veja-os-principais-problemas/"],
  argo: ["Vrum", "https://www.vrum.com.br/aceleradas/2025/03/7075516-argo-veja-os-principais-problemas-do-hatch-mais-vendido-da-fiat.html"],
  correiaOleo: ["AutoPapo", "https://autopapo.com.br/noticia/correia-dentada-banhada-a-oleo/"],
  onixGarantia: ["AutoPapo", "https://autopapo.com.br/noticia/correia-banhada-a-oleo-garantia/"],
  ka: ["AUTOO", "https://www.autoo.com.br/ford-ka-acumula-queixas-de-donos-por-defeitos-recorrentes-veja-quais-sao/"],
  powershift: ["Gazeta do Povo", "https://www.gazetadopovo.com.br/automoveis/ford-admite-falha-no-cambio-powershift-e-fara-reparo-gratuito-em-fiestaecosport-e-focus-8hxpmf29db07szw92mjto1w4w"],
  hyundaiRadiador: ["Garagem 360", "https://garagem360.com.br/hyundai-confirma-falha-no-radiador-de-alguns-hb20-e-creta-1-0-turbo-e-reparo-em-garantia/"],
  hyundaiFreio: ["AutoPapo", "https://autopapo.com.br/noticia/recall-hb20-creta-freio/"],
  creta: ["AUTOO", "https://www.autoo.com.br/do-que-os-donos-do-hyundai-creta-reclamam-em-2026-veja-os-principais-problemas/"],
  hrv: ["AutoPapo", "https://autopapo.com.br/noticia/oleo-caixa-cvt-hr-v-filtro"],
  kicks: ["AUTOO", "https://www.autoo.com.br/nissan-kicks-do-que-os-proprietarios-mais-reclamam-na-internet/"],
  corollaRecall: ["AutoPapo", "https://autopapo.com.br/noticia/recall-toyota-corolla-airbag-cambio/"],
  takata: ["AutoPapo", "https://autopapo.com.br/noticia/recall-da-toyota-airbag/"],
  ea211: ["O Mecânico", "https://omecanico.com.br/?p=103628"],
  tcross: ["Vrum", "https://www.vrum.com.br/aceleradas/2024/10/6967670-volkswagen-t-cross-veja-os-principais-problemas-do-suv-mais-vendido.html"],
  gol: ["Vrum", "https://www.vrum.com.br/aceleradas/2026/04/7394191-volkswagen-gol-os-5-maiores-defeitos-cronicos-do-queridinho-do-brasil.html"],
  renaultRecall: ["Car.Blog.Br", "https://www.car.blog.br/2017/11/kwid-sandero-logan-duter-e-oroch-recall.html"],
  duster: ["AUTOO", "https://www.autoo.com.br/renault-duster-enfrenta-criticas-de-donos-no-mercado-de-usados/"],
  p208: ["AutoPapo", "https://autopapo.com.br/noticia/carro-usado-9-peugeot-208-2013-a-2020/"],
  pecas: ["Mecânica Online, com dados da Autoglass", "https://mecanicaonline.com.br/2026/09/as-pecas-mais-dificeis-de-achar-no-brasil/"],
} as const satisfies Record<string, readonly [string, string]>

interface Entry extends Omit<VehicleInsight, "sourceName" | "sourceUrl"> {
  source: keyof typeof sources
  /** "Marca Modelo", como no catalogo. */
  models: string[]
  from?: number
  to?: number
  /** Confere com o nome da versao na FIPE. Sem versao escolhida, o item aparece com `appliesTo`. */
  version?: RegExp
}

const AUTOMATIC = /\bAut\b|CVT/i
const RECALL_CHECK = msg("Confira pelo número do chassi na montadora: nem todos os carros do período entram.")

const entries: Entry[] = [
  // Mitsubishi
  {
    id: "mitsubishi-cvt-40",
    kind: "maintenance",
    models: ["Mitsubishi ASX", "Mitsubishi Outlander Sport"],
    from: 2011,
    version: AUTOMATIC,
    title: msg("Óleo do câmbio CVT"),
    description:
      msg("Troca indicada a cada 40.000 km no 2.0 com câmbio CVT. Um dono relata, em fórum, que o manual dele pede 80.000 km: confira o manual do seu ano e ajuste o intervalo se for o caso."),
    everyKm: 40000,
    origin: "fabricante",
    source: "fluidos",
    appliesTo: msg("Câmbio automático CVT"),
  },
  {
    id: "outlander-cvt-40",
    kind: "maintenance",
    models: ["Mitsubishi Outlander"],
    version: /2\.0.*\bAut\b/i,
    title: msg("Óleo do câmbio CVT"),
    description: msg("Troca indicada a cada 40.000 km no 2.0 com câmbio CVT e tração 4x2."),
    everyKm: 40000,
    origin: "fabricante",
    source: "fluidos",
    appliesTo: msg("2.0 com câmbio CVT"),
  },
  {
    id: "eclipse-cross-cvt-70",
    kind: "maintenance",
    models: ["Mitsubishi Eclipse Cross"],
    title: msg("Óleo do câmbio CVT"),
    description: msg("Troca indicada a cada 70.000 km no 1.5 com câmbio CVT."),
    everyKm: 70000,
    origin: "fabricante",
    source: "fluidos",
  },
  {
    id: "asx-cvt-subida",
    kind: "problem",
    models: ["Mitsubishi ASX"],
    from: 2011,
    version: AUTOMATIC,
    title: msg("Aviso do câmbio CVT e perda de força em subidas"),
    description:
      msg("Donos relatam aviso no painel e pouca força em ladeiras. Em um caso, o nível do óleo do CVT estava errado; em outro, a troca do óleo resolveu. Peça para conferir nível e estado do óleo antes de aceitar um reparo maior."),
    origin: "donos",
    source: "asxForum",
    appliesTo: msg("Câmbio automático CVT"),
  },
  {
    id: "asx-recall-freio",
    kind: "problem",
    models: ["Mitsubishi ASX"],
    from: 2016,
    to: 2017,
    title: msg("Recall: freio de estacionamento"),
    description: msg("A vedação da pinça traseira deixa entrar umidade e pode travar o eixo. O carro pode se mover com o freio de mão puxado."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "asxFreio",
  },
  {
    id: "outlander-recall-freio",
    kind: "problem",
    models: ["Mitsubishi Outlander"],
    from: 2016,
    to: 2016,
    title: msg("Recall: freio de estacionamento"),
    description: msg("A vedação da pinça traseira deixa entrar umidade e pode travar o eixo. O carro pode se mover com o freio de mão puxado."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "asxFreio",
  },
  {
    id: "mitsubishi-recall-rele",
    kind: "problem",
    models: ["Mitsubishi ASX", "Mitsubishi Outlander", "Mitsubishi Lancer"],
    from: 2015,
    to: 2017,
    title: msg("Recall: motor pode desligar"),
    description: msg("Uma solda com falha no relé da central pode cortar o motor com o carro andando. No ASX e no Outlander, a mesma campanha troca travas de porta que podem abrir no calor."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "mitsubishiRele",
  },
  {
    id: "mitsubishi-recall-correia",
    kind: "problem",
    models: ["Mitsubishi ASX", "Mitsubishi Outlander", "Mitsubishi Lancer"],
    from: 2008,
    to: 2011,
    title: msg("Recall: tensor da correia do alternador"),
    description: msg("O suporte do tensor pode quebrar e soltar a correia, o que descarrega a bateria e apaga o motor."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "mitsubishiCorreia",
  },
  {
    id: "lancer-trocador",
    kind: "problem",
    models: ["Mitsubishi Lancer"],
    from: 2011,
    version: AUTOMATIC,
    title: msg("Água no câmbio CVT"),
    description:
      msg("Dono de um Lancer 2014 relata que o trocador de calor vazou e misturou água ao óleo do câmbio, que não teve conserto. Orçamento entre R$ 20 mil e R$ 40 mil."),
    origin: "donos",
    source: "lancerTrocador",
    appliesTo: msg("Câmbio automático CVT"),
  },
  {
    id: "l200-cambio-80",
    kind: "maintenance",
    models: ["Mitsubishi L200 Triton", "Mitsubishi Pajero Sport", "Mitsubishi Pajero Full"],
    to: 2020,
    // Varias versoes da L200 e da Pajero nao dizem o cambio no nome; essas mostram o item com `appliesTo`.
    version: /\bAut\b|^(?!.*Mec\b)/i,
    title: msg("Óleo do câmbio automático"),
    description: msg("Troca indicada a cada 80.000 km. Na L200 Triton Sport a partir da linha 2021, o prazo passa a 100.000 km."),
    everyKm: 80000,
    origin: "fabricante",
    source: "fluidos",
    appliesTo: msg("Câmbio automático"),
  },

  // Fiat e Jeep
  {
    id: "at6-trocador",
    kind: "problem",
    models: ["Fiat Toro", "Jeep Renegade", "Jeep Compass"],
    version: /(1\.8|1\.3|T270|2\.0.*Flex).*Aut/i,
    title: msg("Trocador de calor do câmbio: água no óleo"),
    description:
      msg("A peça que resfria o câmbio automático de 6 marchas pode corroer e misturar o líquido do radiador ao óleo do câmbio. O reparo citado vai de R$ 20 mil a R$ 60 mil. A Stellantis nega defeito e atribui os casos à manutenção; o Procon-SP descartou recall em 2022, mas chamou o número de relatos de considerável. Líquido do radiador baixando é sinal para parar e checar."),
    typicalKm: 80000,
    origin: "imprensa",
    source: "trocador",
    appliesTo: msg("Motores flex com câmbio automático de 6 marchas"),
  },
  {
    id: "at6-trocador-40",
    kind: "maintenance",
    models: ["Fiat Toro", "Jeep Renegade", "Jeep Compass"],
    version: /(1\.8|1\.3|T270|2\.0.*Flex).*Aut/i,
    title: msg("Trocador de calor do câmbio e líquido do radiador"),
    description:
      msg("Mecânicos ouvidos pela revista recomendam trocar as duas coisas a cada 40.000 km, por prevenção. Não é uma exigência do manual."),
    everyKm: 40000,
    origin: "imprensa",
    source: "trocador",
    appliesTo: msg("Motores flex com câmbio automático de 6 marchas"),
  },
  {
    id: "at6-procon",
    kind: "problem",
    models: ["Fiat Argo", "Fiat Cronos"],
    version: /1\.8.*Aut/i,
    title: msg("Trocador de calor do câmbio: água no óleo"),
    description:
      msg("O câmbio automático de 6 marchas usa o líquido do motor para se resfriar, e há queixas de vazamento entre os dois. A Stellantis nega defeito e atribui os casos à manutenção. O Procon-SP descartou recall em 2022."),
    origin: "imprensa",
    source: "procon",
    appliesTo: msg("1.8 com câmbio automático de 6 marchas"),
  },
  {
    id: "renegade-18-cambio-60",
    kind: "maintenance",
    models: ["Jeep Renegade"],
    version: /1\.8.*Aut/i,
    title: msg("Óleo do câmbio automático"),
    description:
      msg("A revista indica troca a cada 60.000 km ou 4 anos. O manual da Jeep trata o óleo como vitalício, então vale conversar com a oficina."),
    everyKm: 60000,
    origin: "imprensa",
    source: "trocador18",
    appliesTo: msg("1.8 automático"),
  },
  {
    id: "toro-oleo",
    kind: "problem",
    models: ["Fiat Toro"],
    from: 2022,
    version: /1\.3|T270/i,
    title: msg("Nível do óleo do motor baixando"),
    description:
      msg("Donos relatam consumo de óleo no 1.3 turbo. Um deles achou a vareta seca por volta dos 6.000 km. Confira o nível entre as revisões."),
    typicalKm: 6000,
    origin: "donos",
    source: "toroDonos",
    appliesTo: msg("1.3 turbo T270"),
  },
  {
    id: "toro-multimidia",
    kind: "problem",
    models: ["Fiat Toro"],
    title: msg("Central multimídia reiniciando"),
    description: msg("Há relatos de falha de conexão, central presa ao reiniciar e câmera de ré que funciona às vezes."),
    origin: "donos",
    source: "toroDonos",
  },
  {
    id: "toro-recall-diesel",
    kind: "problem",
    models: ["Fiat Toro"],
    from: 2016,
    to: 2018,
    version: /Diesel.*Mec/i,
    title: msg("Recall: nível do óleo no diesel manual"),
    description: msg("Em trajetos curtos e lentos, o nível do óleo pode subir e acelerar o motor."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "toroRecall",
    appliesTo: msg("Diesel com câmbio manual"),
  },
  {
    id: "t270-recall-bomba",
    kind: "problem",
    models: ["Jeep Renegade", "Jeep Compass", "Jeep Commander"],
    from: 2022,
    to: 2023,
    version: /1\.3|T270/i,
    title: msg("Recall: bomba de combustível de alta pressão"),
    description: msg("Um parafuso da bomba pode quebrar e causar vazamento de combustível, com risco de incêndio."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "t270Bomba",
    appliesTo: msg("1.3 turbo T270"),
  },
  {
    id: "stellantis-retentor",
    kind: "problem",
    models: ["Fiat Toro", "Fiat Pulse", "Fiat Fastback", "Fiat Strada", "Jeep Renegade", "Jeep Compass", "Jeep Commander"],
    from: 2024,
    to: 2025,
    version: /turbo|\bTB\b|T200|T270|turb/i,
    title: msg("Vazamento de óleo no retentor do virabrequim"),
    description:
      msg("Carros feitos entre abril e julho de 2024 podem ter a peça montada fora do lugar. A Stellantis diz que o conserto é gratuito e que não haverá recall. Procure óleo entre o motor e o câmbio."),
    origin: "imprensa",
    source: "retentor",
    appliesTo: msg("1.0 e 1.3 turbo"),
  },
  {
    id: "renegade-parabrisa",
    kind: "rare-part",
    models: ["Jeep Renegade"],
    title: msg("Para-brisa"),
    description:
      msg("Em 2024, um dono esperou mais de 60 dias. A concessionária respondeu que a peça estava em falta na fábrica."),
    origin: "donos",
    source: "renegadeVidro",
  },
  {
    id: "fiat-recall-cambio",
    kind: "problem",
    models: ["Fiat Argo", "Fiat Cronos", "Fiat Mobi", "Fiat Uno", "Fiat Grand Siena", "Fiat Palio", "Fiat Palio Weekend", "Fiat Strada"],
    from: 2017,
    to: 2019,
    version: /GSR|Dualogic|Dual\.|\bAut\b/i,
    title: msg("Recall: câmbio automatizado vai para o neutro"),
    description: msg("O câmbio pode sair da marcha sozinho e o carro perde força. O reparo troca um sensor."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "fiatCambio",
    appliesTo: msg("Câmbio automatizado (GSR ou Dualogic)"),
  },
  {
    id: "strada-wastegate",
    kind: "problem",
    models: ["Fiat Strada"],
    from: 2024,
    version: /turbo|T200|\bTB\b/i,
    title: msg("Haste do turbo quebrada"),
    description: msg("Donos do 1.0 turbo relatam quebra do atuador da turbina. Em um caso, com cerca de 30.000 km."),
    typicalKm: 30000,
    origin: "donos",
    source: "strada",
    appliesTo: msg("1.0 turbo T200"),
  },
  {
    id: "strada-turbina-peca",
    kind: "rare-part",
    models: ["Fiat Strada"],
    from: 2024,
    version: /turbo|T200|\bTB\b/i,
    title: msg("Turbina e atuador do 1.0 turbo"),
    description: msg("Uma Strada Ranch 2025 ficou parada por mais de 25 dias à espera da peça vinda da fábrica."),
    origin: "donos",
    source: "strada",
    appliesTo: msg("1.0 turbo T200"),
  },
  {
    id: "strada-marcha",
    kind: "problem",
    models: ["Fiat Strada"],
    from: 2025,
    version: /\bMec\b|^(?!.*\bAut\b)/i,
    title: msg("Engate da 1ª para a 2ª marcha"),
    description: msg("Donos de unidades 2026 relatam ruído e dificuldade no engate. Em um caso, com cerca de 30.000 km."),
    typicalKm: 30000,
    origin: "donos",
    source: "strada",
    appliesTo: msg("Câmbio manual"),
  },
  {
    id: "argo-direcao",
    kind: "problem",
    models: ["Fiat Argo"],
    title: msg("Caixa de direção"),
    description:
      msg("Há várias queixas no Reclame Aqui. O dono de um Argo 2019 trocou a peça duas vezes, uma delas por mais de R$ 2.800."),
    origin: "donos",
    source: "argo",
  },

  // Chevrolet
  {
    id: "gm-oleo-10",
    kind: "maintenance",
    models: ["Chevrolet Onix", "Chevrolet Onix Plus"],
    from: 2020,
    version: /12V/i,
    title: msg("Óleo do motor, com a especificação certa"),
    description:
      msg("A cada 10.000 km ou 1 ano, antes em uso severo. Use só óleo Dexos 1 Gen 3: 0W20 no aspirado e 5W30 no turbo. O óleo errado estraga a correia, que trabalha banhada nele, e pode custar a garantia."),
    everyKm: 10000,
    origin: "fabricante",
    source: "onixGarantia",
    appliesTo: msg("Motores 1.0 de 12 válvulas"),
  },
  {
    id: "gm-correia-240",
    kind: "maintenance",
    models: ["Chevrolet Onix", "Chevrolet Onix Plus", "Chevrolet Tracker", "Chevrolet Montana"],
    from: 2020,
    version: /12V|1\.2|1\.0.*T/i,
    title: msg("Correia dentada banhada a óleo"),
    description: msg("Troca prevista aos 240.000 km ou 15 anos, o que vier primeiro."),
    everyKm: 240000,
    origin: "fabricante",
    source: "correiaOleo",
    appliesTo: msg("Motores de 3 cilindros"),
  },
  {
    id: "onix-correia",
    kind: "problem",
    models: ["Chevrolet Onix", "Chevrolet Onix Plus"],
    from: 2020,
    version: /12V/i,
    title: msg("Desgaste da correia banhada a óleo"),
    description:
      msg("Com óleo errado, a correia pode inchar e desfiar dentro do motor. A GM estendeu a garantia da peça para 240.000 km, para carros com as revisões em dia, e oferece inspeção paga para reativar a cobertura."),
    origin: "fabricante",
    source: "onixGarantia",
    appliesTo: msg("Motores 1.0 de 12 válvulas"),
  },

  // Ford
  {
    id: "ka-10-correia",
    kind: "maintenance",
    models: ["Ford Ka", "Ford Ka Sedan"],
    from: 2015,
    version: /1\.0/,
    title: msg("Correia dentada banhada a óleo"),
    description:
      msg("A fonte cita troca aos 240.000 km ou 10 anos, mas há donos com quebra antes disso. Peça a inspeção em cada revisão."),
    everyKm: 240000,
    origin: "fabricante",
    source: "correiaOleo",
    appliesTo: msg("1.0 de 3 cilindros"),
  },
  {
    id: "ford-15-correia",
    kind: "maintenance",
    models: ["Ford Ka", "Ford Ka Sedan", "Ford EcoSport"],
    from: 2018,
    version: /1\.5(?!.*16V)/,
    title: msg("Correia dentada banhada a óleo"),
    description: msg("Troca prevista aos 160.000 km no 1.5 de 3 cilindros."),
    everyKm: 160000,
    origin: "fabricante",
    source: "correiaOleo",
    appliesTo: msg("1.5 de 3 cilindros (12 válvulas)"),
  },
  {
    id: "ka-correia-quebra",
    kind: "problem",
    models: ["Ford Ka", "Ford Ka Sedan"],
    from: 2015,
    version: /1\.0|1\.5(?!.*16V)/,
    title: msg("Quebra da correia antes do prazo"),
    description:
      msg("Donos relatam desgaste ou quebra da correia aos 81 mil, 110 mil e 180 mil km, com dano ao motor. Barulho novo no motor ou luz do óleo pede inspeção."),
    typicalKm: 81000,
    origin: "donos",
    source: "ka",
    appliesTo: msg("Motores de 3 cilindros"),
  },
  {
    id: "ka-farol",
    kind: "problem",
    models: ["Ford Ka", "Ford Ka Sedan"],
    from: 2015,
    to: 2020,
    title: msg("Farol derretendo por dentro"),
    description: msg("Donos relatam o plástico interno derretido. Em um Ka 2020, por volta dos 40.000 km."),
    typicalKm: 40000,
    origin: "donos",
    source: "ka",
  },
  {
    id: "ka-agua",
    kind: "problem",
    models: ["Ford Ka", "Ford Ka Sedan"],
    from: 2017,
    title: msg("Entrada de água na cabine"),
    description: msg("Há relatos de assoalho e porta-malas molhados depois de chuva forte."),
    origin: "donos",
    source: "ka",
  },
  {
    id: "ford-powershift",
    kind: "problem",
    models: ["Ford EcoSport", "Ford Fiesta", "Ford Fiesta Sedan", "Ford Focus", "Ford Focus Sedan"],
    from: 2013,
    to: 2014,
    version: /\bAut\b/i,
    title: msg("Trepidação no câmbio Powershift"),
    description:
      msg("A Ford admitiu contaminação da embreagem pelo óleo do câmbio e ampliou a garantia para 5 anos ou 160.000 km. Donos citam também perda de força e superaquecimento. Antes de comprar, peça o histórico do reparo."),
    origin: "fabricante",
    source: "powershift",
    appliesTo: msg("Câmbio Powershift"),
  },

  // Hyundai
  {
    id: "hyundai-radiador",
    kind: "problem",
    models: ["Hyundai HB20", "Hyundai Creta"],
    from: 2020,
    version: /1\.0.*(TB|Turbo).*Aut/i,
    title: msg("Radiador mistura água ao óleo do câmbio"),
    description:
      msg("A Hyundai confirmou a falha em parte dos carros e diz que repara em garantia desde 2023. Não há lista fechada de anos. Líquido do radiador baixando, perda de força ou trancos pedem inspeção."),
    origin: "fabricante",
    source: "hyundaiRadiador",
    appliesTo: msg("1.0 turbo automático"),
  },
  {
    id: "hyundai-recall-freio",
    kind: "problem",
    models: ["Hyundai HB20", "Hyundai Creta"],
    from: 2020,
    to: 2020,
    title: msg("Recall: freio pode perder eficiência"),
    description: msg("Fluido de freio contaminado em carros feitos de 2 a 8 de março de 2020. A marca pediu para não rodar antes da inspeção."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "hyundaiFreio",
  },
  {
    id: "hyundai-cambio-100",
    kind: "maintenance",
    models: ["Hyundai HB20", "Hyundai HB20S", "Hyundai HB20X", "Hyundai Creta"],
    version: /\bAut\b/i,
    title: msg("Óleo do câmbio automático em uso severo"),
    description: msg("Troca a cada 100.000 km só em uso severo, como trânsito pesado. Em uso normal, a marca não pede troca."),
    everyKm: 100000,
    origin: "fabricante",
    source: "fluidos",
    appliesTo: msg("Câmbio automático"),
  },
  {
    id: "creta-pecas",
    kind: "rare-part",
    models: ["Hyundai Creta"],
    from: 2025,
    title: msg("Peças de colisão e amortecedor"),
    description: msg("Donos relatam mais de 90 dias de espera por peças depois de uma batida, e demora também por um amortecedor."),
    origin: "donos",
    source: "creta",
  },
  {
    id: "creta-injecao",
    kind: "problem",
    models: ["Hyundai Creta"],
    from: 2024,
    version: /TB|Turbo/i,
    title: msg("Luz de injeção e perda de força"),
    description:
      msg("Donos do 1.0 turbo relatam falha de injetores, às vezes antes dos 19.000 km, com garantia negada por causa do combustível. Guarde as notas dos abastecimentos."),
    typicalKm: 19000,
    origin: "donos",
    source: "creta",
    appliesTo: msg("1.0 turbo"),
  },

  // Honda
  {
    id: "hrv-cvt-40",
    kind: "maintenance",
    models: ["Honda HR-V"],
    version: /\bAut\b/i,
    title: msg("Óleo do câmbio CVT"),
    description:
      msg("A cada 40.000 km ou 36 meses, com o fluido HCF-2. A Honda pede a troca por gravidade e diz que não é preciso trocar o filtro por prevenção."),
    everyKm: 40000,
    origin: "fabricante",
    source: "hrv",
    appliesTo: msg("Câmbio CVT"),
  },
  {
    id: "honda-cvt-40",
    kind: "maintenance",
    models: ["Honda Civic", "Honda City", "Honda Fit", "Honda WR-V"],
    from: 2017,
    version: /\bAut\b/i,
    title: msg("Óleo do câmbio CVT"),
    description: msg("Nos Honda com CVT, a troca é a cada 40.000 km ou 36 meses, segundo os manuais."),
    everyKm: 40000,
    origin: "fabricante",
    source: "fluidos",
    appliesTo: msg("Câmbio CVT"),
  },

  // Nissan
  {
    id: "nissan-cvt-100",
    kind: "maintenance",
    models: ["Nissan Kicks", "Nissan Versa", "Nissan March", "Nissan Sentra"],
    from: 2014,
    version: /CVT|\bAut\b/i,
    title: msg("Inspeção do câmbio CVT"),
    description: msg("A Nissan prevê inspeção aos 100.000 km, sem troca marcada. Se trocar, o fluido é o NS3, próprio da marca."),
    everyKm: 100000,
    origin: "fabricante",
    source: "fluidos",
    appliesTo: msg("Câmbio CVT"),
  },
  {
    id: "kicks-cvt",
    kind: "problem",
    models: ["Nissan Kicks"],
    from: 2018,
    version: /CVT|\bAut\b/i,
    title: msg("Falha do câmbio CVT depois da garantia"),
    description: msg("Donos relatam falhas aos 71 mil e aos 80 mil km. A troca foi orçada em mais de R$ 30 mil."),
    typicalKm: 71000,
    origin: "donos",
    source: "kicks",
    appliesTo: msg("Câmbio CVT"),
  },
  {
    id: "kicks-direcao",
    kind: "problem",
    models: ["Nissan Kicks"],
    title: msg("Barulho na caixa de direção"),
    description: msg("Ruído em curvas fechadas e ruas de pedra. Um dono ouviu da oficina, aos 40.000 km, que a falha se repete na marca."),
    typicalKm: 40000,
    origin: "donos",
    source: "kicks",
  },
  {
    id: "kicks-pintura",
    kind: "problem",
    models: ["Nissan Kicks"],
    from: 2017,
    title: msg("Pintura descascando"),
    description: msg("Queixas de manchas e tinta soltando, principalmente no branco perolizado."),
    origin: "donos",
    source: "kicks",
  },

  // Toyota
  {
    id: "toyota-cambio-80",
    kind: "maintenance",
    models: ["Toyota Corolla", "Toyota Hilux", "Toyota SW4", "Toyota Prius", "Toyota RAV4", "Toyota Camry"],
    from: 2008,
    version: /\bAut\b|H[ií]brid|Prius/i,
    title: msg("Óleo do câmbio automático"),
    description: msg("Troca a cada 80.000 km ou 48 meses."),
    everyKm: 80000,
    origin: "fabricante",
    source: "fluidos",
    appliesTo: msg("Câmbio automático"),
  },
  {
    id: "corolla-recall-cvt",
    kind: "problem",
    models: ["Toyota Corolla"],
    from: 2014,
    to: 2017,
    version: /GLi.*1\.8/i,
    title: msg("Recall: programação do câmbio CVT"),
    description: msg("O carro pode entrar em modo de emergência e ficar limitado a 60 km/h."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "corollaRecall",
    appliesTo: msg("GLi 1.8 com CVT"),
  },
  {
    id: "toyota-recall-takata",
    kind: "problem",
    models: ["Toyota Corolla", "Toyota Etios", "Toyota Hilux", "Toyota SW4"],
    from: 2015,
    to: 2017,
    title: msg("Recall: airbag da Takata"),
    description: msg("O insuflador pode romper na batida e lançar pedaços de metal nos ocupantes. Trate como urgente. Há lotes de Corolla mais antigos na mesma campanha."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "takata",
  },
  {
    id: "corolla-recall-takata-antigo",
    kind: "problem",
    models: ["Toyota Corolla", "Toyota Fielder"],
    from: 2002,
    to: 2008,
    title: msg("Recall: airbag da Takata"),
    description: msg("O insuflador pode romper na batida e lançar pedaços de metal nos ocupantes. Trate como urgente."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "takata",
  },

  // Volkswagen
  {
    id: "vw-ea211-correia",
    kind: "maintenance",
    models: ["Volkswagen Polo", "Volkswagen Virtus", "Volkswagen T-Cross", "Volkswagen Nivus", "Volkswagen up!"],
    from: 2014,
    version: /1\.0|up!/i,
    title: msg("Correia dentada e tensores"),
    description:
      msg("Troca a cada 120.000 km ou 4 anos e meio. Em uso severo, como trânsito urbano constante ou estrada de terra, cai para 60.000 km ou 2 anos e meio. O desgaste não aparece a olho nu."),
    everyKm: 120000,
    origin: "fabricante",
    source: "ea211",
    appliesTo: msg("1.0 de 3 cilindros"),
  },
  {
    id: "tcross-eixo",
    kind: "problem",
    models: ["Volkswagen T-Cross"],
    title: msg("Trinca no eixo traseiro"),
    description:
      msg("Donos relatam eixo trincado, em um caso com 30.000 km. A reportagem cita queixas iguais no Polo e no Virtus. Barulho na traseira pede inspeção logo."),
    typicalKm: 30000,
    origin: "donos",
    source: "tcross",
  },
  {
    id: "tcross-multimidia",
    kind: "problem",
    models: ["Volkswagen T-Cross"],
    title: msg("Tela VW Play travando"),
    description: msg("A central trava ou mostra imagem falhada, principalmente no calor."),
    origin: "donos",
    source: "tcross",
  },
  {
    id: "gol-oleo",
    kind: "problem",
    models: ["Volkswagen Gol"],
    from: 2008,
    to: 2013,
    version: /1\.0/,
    title: msg("Consumo de óleo no motor 1.0"),
    description: msg("O desenho dos anéis pode elevar o consumo de óleo. Confira a vareta com frequência."),
    origin: "imprensa",
    source: "gol",
    appliesTo: msg("1.0 EA111"),
  },

  // Renault
  {
    id: "kwid-recall",
    kind: "problem",
    models: ["Renault Kwid"],
    from: 2017,
    to: 2018,
    title: msg("Recall: freio e tubo de combustível"),
    description: msg("Peças do freio podem trincar, e o tubo de combustível pode furar pelo atrito. São duas campanhas."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "renaultRecall",
  },
  {
    id: "renault-recall-direcao",
    kind: "problem",
    models: ["Renault Sandero", "Renault Logan", "Renault Duster", "Renault Oroch"],
    from: 2016,
    to: 2017,
    title: msg("Recall: mangueira da direção hidráulica"),
    description: msg("A mangueira pode se deteriorar, vazar fluido e deixar a direção pesada."),
    note: RECALL_CHECK,
    origin: "recall",
    source: "renaultRecall",
  },
  {
    id: "duster-rack",
    kind: "rare-part",
    models: ["Renault Duster"],
    title: msg("Borracha de vedação do rack do teto"),
    description:
      msg("A borracha resseca e deixa entrar água, mas a Renault diz que não vende a peça separada: vem junto com o rack inteiro."),
    origin: "donos",
    source: "duster",
  },
  {
    id: "duster-amortecedor",
    kind: "problem",
    models: ["Renault Duster"],
    from: 2022,
    title: msg("Amortecedor dianteiro vazando cedo"),
    description: msg("Donos relatam vazamento entre 20.000 e 30.000 km."),
    typicalKm: 20000,
    origin: "donos",
    source: "duster",
  },
  {
    id: "duster-cambio",
    kind: "problem",
    models: ["Renault Duster"],
    from: 2015,
    version: /\bAut\b|CVT/i,
    title: msg("Trancos no câmbio automático"),
    description: msg("Há relatos de trancos, ré demorada e modo de emergência, com 34 mil e com 134 mil km."),
    typicalKm: 34000,
    origin: "donos",
    source: "duster",
    appliesTo: msg("Câmbio automático"),
  },

  // Peugeot e Citroën
  {
    id: "puretech-correia",
    kind: "maintenance",
    models: ["Peugeot 208", "Citroën C3"],
    from: 2016,
    to: 2021,
    version: /1\.2/,
    title: msg("Correia dentada banhada a óleo"),
    description: msg("Troca aos 80.000 km no 1.2 PureTech, segundo o manual."),
    everyKm: 80000,
    origin: "fabricante",
    source: "correiaOleo",
    appliesTo: msg("1.2 PureTech"),
  },
  {
    id: "p208-puretech",
    kind: "problem",
    models: ["Peugeot 208"],
    from: 2016,
    to: 2020,
    version: /1\.2/,
    title: msg("Correia do motor 1.2"),
    description: msg("A reportagem recomenda evitar o 1.2 PureTech por causa dos problemas da correia banhada a óleo na Europa."),
    origin: "imprensa",
    source: "p208",
    appliesTo: msg("1.2 PureTech"),
  },
  {
    id: "p208-suspensao",
    kind: "problem",
    models: ["Peugeot 208"],
    from: 2013,
    to: 2020,
    title: msg("Amortecedores e pastilhas gastando cedo"),
    description: msg("Há queixas de vazamento nos amortecedores, pastilhas gastas antes da hora e trepidação ao pisar na embreagem."),
    origin: "donos",
    source: "p208",
  },

  // Pecas dificeis, levantamento da Autoglass
  ...(
    [
      ["Fiat Punto", 2008, 2012],
      ["Fiat Doblo", 2010, 2021],
      ["Volkswagen Polo", 2007, 2015],
      ["Volkswagen Golf", 2008, 2014],
    ] as const
  ).map(
    ([model, from, to]): Entry => ({
      id: `${nameKey(model)}-iluminacao`,
      kind: "rare-part",
      models: [model],
      from,
      to,
      title: msg("Faróis e lanternas"),
      description: msg("Entre as peças mais difíceis de achar, por serem específicas desta geração, que saiu de linha."),
      origin: "imprensa",
      source: "pecas",
    })
  ),
  {
    id: "gm-classicos",
    kind: "rare-part",
    models: ["Chevrolet Kadett", "Chevrolet Monza", "Chevrolet Chevette"],
    title: msg("Peças em geral"),
    description: msg("Dependem de estoque antigo, peça recondicionada ou importação."),
    origin: "imprensa",
    source: "pecas",
  },
  {
    id: "chineses-vidros",
    kind: "rare-part",
    models: ["MG 4", "Denza B5", "Geely EX5"],
    title: msg("Vidros"),
    description: msg("A oferta ainda é pequena no Brasil."),
    origin: "imprensa",
    source: "pecas",
  },
  {
    id: "shark-pecas",
    kind: "rare-part",
    models: ["BYD Shark"],
    title: msg("Peças em geral"),
    description: msg("Alguns componentes têm reposição limitada."),
    origin: "imprensa",
    source: "pecas",
  },
]

/** Lista vazia quer dizer que o modelo ainda nao foi pesquisado, nao que ele nao tem problemas. */
export function getVehicleInsights({ makeName, modelName, year, version }: InsightQuery): VehicleInsight[] {
  const key = nameKey(makeName + modelName)
  return entries
    .filter(
      (e) =>
        e.models.some((model) => nameKey(model) === key) &&
        (!e.from || year >= e.from) &&
        (!e.to || year <= e.to) &&
        (!e.version || !version || e.version.test(version))
    )
    .map(({ source, models: _m, from: _f, to: _t, version: _v, ...item }) => ({
      ...item,
      sourceName: sources[source][0],
      sourceUrl: sources[source][1],
    }))
}

/** Todos os modelos citados, para conferir com o catalogo. */
export const researchedModels = [...new Set(entries.flatMap((e) => e.models))]
