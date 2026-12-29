import { describe, expect, it } from "vitest"
import { latestMeasurements } from "@/lib/shops/measurements"
import { accents, backgroundStyle, defaultTheme } from "@/lib/shops/theme"
import {
  equipmentLogSchema,
  fieldErrors,
  measurementSchema,
  shopVehicleSchema,
  taskSchema,
  themeSchema,
  type ShopVehicleInput,
} from "@/lib/shops/validation"

const vehicle: ShopVehicleInput = {
  ownership: "customer",
  make: "Fiat",
  model: "Uno",
  year: 2015,
  plate: "abc-1d23",
  mileage: 80000,
  notes: "",
  customerName: "Ana",
  customerPhone: "(11) 98888-7777",
}

describe("veículos da loja", () => {
  it("normaliza placa e telefone", () => {
    expect(shopVehicleSchema.parse(vehicle)).toMatchObject({ plate: "ABC1D23", customerPhone: "11988887777" })
  })

  it("aceita placa antiga ou vazia e recusa a incompleta", () => {
    expect(shopVehicleSchema.parse({ ...vehicle, plate: "ABC-1234" }).plate).toBe("ABC1234")
    expect(shopVehicleSchema.parse({ ...vehicle, plate: "" }).plate).toBeNull()
    expect(shopVehicleSchema.safeParse({ ...vehicle, plate: "ABC12" }).success).toBe(false)
  })

  it("exige o nome do cliente e descarta esses dados em carro da empresa", () => {
    const missing = shopVehicleSchema.safeParse({ ...vehicle, customerName: "" })
    expect(missing.success ? null : fieldErrors(missing.error)).toHaveProperty("customerName")
    expect(shopVehicleSchema.parse({ ...vehicle, ownership: "shop" })).toMatchObject({
      customerName: null,
      customerPhone: null,
    })
  })

  it("trata ano vazio como erro no campo", () => {
    const result = shopVehicleSchema.safeParse({ ...vehicle, year: NaN })
    expect(result.success ? null : fieldErrors(result.error)).toHaveProperty("year")
  })
})

describe("medições", () => {
  it("fica com a mais recente de cada item", () => {
    const list = [
      { item: "battery" as const, percent: 70 },
      { item: "tires" as const, percent: 40 },
      { item: "battery" as const, percent: 90 },
    ]
    expect(latestMeasurements(list)).toEqual([list[0], list[1]])
  })

  it("só aceita de 0 a 100", () => {
    const measurement = { item: "battery" as const, percent: 100, measuredOn: "2026-12-29" }
    expect(measurementSchema.safeParse(measurement).success).toBe(true)
    for (const percent of [-1, 101, 50.5, NaN]) {
      expect(measurementSchema.safeParse({ ...measurement, percent }).success).toBe(false)
    }
  })
})

it("tarefa sem prazo grava nulo", () => {
  const task = { title: "Trocar óleo", description: "", assigneeId: null, vehicleId: null, dueOn: "" }
  expect(taskSchema.parse(task).dueOn).toBeNull()
  expect(taskSchema.safeParse({ ...task, dueOn: "amanhã" }).success).toBe(false)
})

it("registro de equipamento precisa de saúde ou observação", () => {
  expect(equipmentLogSchema.safeParse({ health: null, note: " " }).success).toBe(false)
  expect(equipmentLogSchema.safeParse({ health: 0, note: "" }).success).toBe(true)
  expect(equipmentLogSchema.safeParse({ health: null, note: "Óleo vazando" }).success).toBe(true)
})

describe("aparência", () => {
  it("só aceita opções da lista", () => {
    expect(themeSchema.safeParse(defaultTheme).success).toBe(true)
    expect(themeSchema.safeParse({ ...defaultTheme, accent: "url(x)" }).success).toBe(false)
  })

  it("mantém a cor de destaque legível sobre o texto dela", () => {
    const lightness = (color: string) => Number(color.match(/oklch\(([\d.]+)/)![1])
    for (const { color, foreground } of Object.values(accents)) {
      expect(Math.abs(lightness(color) - lightness(foreground))).toBeGreaterThan(0.4)
    }
  })

  it("não deixa o endereço da imagem escapar do CSS", () => {
    const style = backgroundStyle({ ...defaultTheme, background: "image", backgroundUrl: 'x"); color: red' })
    expect(style.backgroundImage).toContain('url("x\\"); color: red")')
  })
})
