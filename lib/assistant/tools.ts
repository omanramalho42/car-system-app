import { z } from "zod/v4"
import { specialties } from "@/lib/shops/specialties"

/**
 * Ferramentas do assistente. O servidor as descreve para a IA; quem executa é o navegador,
 * porque os veículos e os manuais ficam guardados nele.
 */

const vehicle = z.string().describe("Chave do veículo, como aparece em <veiculos>")
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe("Data no formato AAAA-MM-DD")
const positive = z.number().positive()

export const fuelTypes = ["gasolina", "etanol", "diesel", "gnv", "eletrico"] as const
export const expenseCategories = ["fuel", "repair", "parts", "insurance", "inspection", "other"] as const
export const alertTypes = ["maintenance", "inspection", "insurance", "other"] as const
export const placeKinds = ["dealership", "car_wash", "mechanic", "tires", "parts", "fuel", "charging"] as const
export type PlaceKind = (typeof placeKinds)[number]

export const actionSchemas = {
  save_fuel: z.object({
    vehicle,
    date,
    liters: positive,
    cost: positive.describe("Valor total pago"),
    odometer: positive.describe("Quilometragem no painel"),
    fuelType: z.enum(fuelTypes),
    station: z.string().optional().describe("Nome do posto"),
  }),
  save_expense: z.object({
    vehicle,
    date,
    title: z.string().min(1),
    description: z.string().describe("Itens ou detalhes; vazio se não houver"),
    cost: positive,
    category: z.enum(expenseCategories),
    vendor: z.string().optional().describe("Loja ou empresa que emitiu a nota"),
  }),
  create_alert: z.object({
    vehicle,
    title: z.string().min(1),
    description: z.string(),
    dueDate: date,
    dueMileage: positive.optional().describe("Quilometragem em que o alerta vence"),
    type: z.enum(alertTypes),
    severity: z.enum(["attention", "critical"]),
  }),
  save_odometer: z.object({ vehicle, odometer: positive.describe("Quilometragem atual no painel") }),
  save_service: z.object({
    vehicle,
    item: z.string().min(1).describe("Campo id de uma revisão (kind maintenance) devolvida por get_model_insights"),
    lastKm: positive.describe("Quilometragem em que o serviço foi feito"),
    lastDate: date,
  }),
  save_note: z.object({
    vehicle,
    title: z.string().min(1),
    content: z.string().min(1),
  }),
}

export type ActionName = keyof typeof actionSchemas
export const isAction = (name: string): name is ActionName => name in actionSchemas

export const querySchemas = {
  get_vehicle_records: z.object({ vehicle }),
  get_model_insights: z.object({ vehicle }),
  search_manual: z.object({
    vehicle,
    query: z.string().min(2).describe("Uma a três palavras-chave, por exemplo 'pressão dos pneus'"),
  }),
  find_places: z.object({
    kind: z.enum(placeKinds),
    specialty: z
      .enum(specialties.map((s) => s.id) as [string, ...string[]])
      .optional()
      .describe("Serviço específico, para achar lojas do AutoGest que o oferecem. Use com kind mechanic se não houver outro melhor"),
    city: z.string().optional().describe("Cidade ou bairro. Omita para usar a localização do aparelho"),
  }),
}

export type QueryName = keyof typeof querySchemas

const descriptions: Record<ActionName | QueryName, string> = {
  save_fuel:
    "Propõe registrar um abastecimento. O usuário vê um cartão com os valores, pode corrigir, e só então o registro é salvo. Se faltar a quilometragem ou outro valor obrigatório, pergunte antes; nunca invente.",
  save_expense:
    "Propõe registrar uma nota fiscal ou gasto que não seja abastecimento. O usuário confere e confirma em um cartão antes de salvar.",
  create_alert:
    "Propõe criar um lembrete para o veículo. O usuário confirma em um cartão antes de salvar. Se só houver quilometragem, estime a data pelo uso do carro e diga que é uma estimativa.",
  save_odometer: "Propõe atualizar a quilometragem atual do carro, que alimenta os avisos de revisão. O usuário confirma antes.",
  save_service:
    "Propõe registrar que uma revisão da ficha do modelo foi feita, para o próximo aviso contar a partir dela. O usuário confirma antes. Chame get_model_insights primeiro para saber o id.",
  save_note: "Propõe guardar uma anotação no veículo, por exemplo um sintoma relatado. O usuário confirma antes de salvar.",
  get_vehicle_records:
    "Lê abastecimentos, notas, alertas, anotações e modificações do veículo. Use para responder sobre gastos, consumo ou histórico.",
  get_model_insights:
    "Lê a ficha pesquisada do modelo: problemas conhecidos, peças difíceis de achar, revisões por quilometragem e a situação de cada revisão neste carro. Cada item traz a origem (fabricante, recall, imprensa ou donos) e a fonte. Os itens também aparecem para o usuário, com o link. Use antes de falar de problemas crônicos ou revisões.",
  search_manual:
    "Busca no manual do proprietário guardado no aparelho e devolve o texto das páginas encontradas. Use antes de afirmar especificações como óleo, pressão, fluidos, fusíveis e intervalos de revisão.",
  find_places:
    "Procura lugares próximos nas lojas cadastradas no AutoGest (com CNPJ validado, listadas primeiro) e no OpenStreetMap: dealership (concessionárias e lojas de carros), car_wash (lava-jatos), mechanic (oficinas), tires (pneus), parts (autopeças), fuel (postos), charging (recarga elétrica). O resultado também aparece para o usuário em cartões.",
}

export const toolSchemas = { ...querySchemas, ...actionSchemas }

export const toolDefinitions = Object.entries(toolSchemas).map(([name, schema]) => {
  const { $schema: _, ...input_schema } = z.toJSONSchema(schema)
  return {
    name,
    description: descriptions[name as keyof typeof toolSchemas],
    input_schema: input_schema as { type: "object"; [key: string]: unknown },
    eager_input_streaming: true,
  }
})
