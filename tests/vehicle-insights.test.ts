import { describe, expect, it } from "vitest"
import { getDetails, searchModels } from "@/lib/catalog"
import { currentOdometer, getActiveReminders, getMileageReminders } from "@/lib/mileage"
import { nameKey } from "@/lib/names"
import { getVehicleInsights, researchedModels } from "@/lib/vehicle-insights"
import type { PersonalVehicle } from "@/lib/vehicle-store"

const catalog = searchModels({})

describe("fichas dos modelos", () => {
  it.each(researchedModels)("%s está no catálogo e cada item vale para alguma versão", (name) => {
    const model = catalog.find((m) => nameKey(m.makeName + m.modelName) === nameKey(name))
    expect(model).toBeDefined()
    const { makeId, modelId, makeName, modelName, years } = model!
    const listed = new Set<string>()
    const matched = new Set<string>()
    for (const year of years) {
      for (const insight of getVehicleInsights({ makeName, modelName, year })) listed.add(insight.id)
      for (const version of getDetails({ makeId, modelId, year })!.versions) {
        for (const insight of getVehicleInsights({ makeName, modelName, year, version: version.name })) matched.add(insight.id)
      }
    }
    expect(listed.size).toBeGreaterThan(0)
    expect([...listed].filter((id) => !matched.has(id))).toEqual([])
  })
})

describe("catálogo", () => {
  it("acha pelo nome os carros salvos com a base antiga", () => {
    const details = getDetails({ make: "TOYOTA", model: "Corolla", year: 2020 })
    expect(details?.versions.length).toBeGreaterThan(0)
  })

  it("busca por modelo e por versão", () => {
    expect(searchModels({ search: "toro" }).map((m) => m.modelName)).toContain("Toro")
    expect(searchModels({ search: "gol" }).every((m) => /gol/i.test(m.modelName))).toBe(true)
    expect(searchModels({ search: "toro diesel" }).map((m) => m.modelName)).toEqual(["Toro"])
  })
})

describe("avisos por quilometragem", () => {
  const asx = (extra: Partial<PersonalVehicle> = {}): PersonalVehicle => ({
    makeId: 1, makeName: "Mitsubishi", modelId: 1, modelName: "ASX", year: 2015, vehicleType: "Passenger Car",
    addedAt: "2026-01-01", notes: [], alerts: [], fuelRecords: [], invoices: [], modifications: [], photos: [],
    ...extra,
  }) as PersonalVehicle
  const cvt = (vehicle: PersonalVehicle) =>
    getMileageReminders(vehicle).find((r) => r.insight.id === "mitsubishi-cvt-40")!
  const at = (odometer: number, service?: PersonalVehicle["service"]) =>
    asx({ odometer, odometerDate: "2026-12-01", service })

  it("avisa perto da troca do óleo do câmbio", () => {
    expect(cvt(asx()).status).toBe("no-odometer")
    expect(cvt(at(30000)).status).toBe("ok")
    expect(cvt(at(36000))).toMatchObject({ status: "soon", remainingKm: 4000 })
    expect(cvt(at(50000)).status).toBe("unknown")
  })

  it("conta a partir do último serviço e respeita o intervalo do dono", () => {
    expect(cvt(at(50000, { "mitsubishi-cvt-40": { lastKm: 45000 } }))).toMatchObject({ status: "ok", dueKm: 85000 })
    expect(cvt(at(86000, { "mitsubishi-cvt-40": { lastKm: 45000 } })).status).toBe("overdue")
    expect(cvt(at(76000, { "mitsubishi-cvt-40": { everyKm: 80000 } }))).toMatchObject({ status: "soon", dueKm: 80000 })
  })

  it("não conta avisos desligados", () => {
    const muted = at(38000, { "mitsubishi-cvt-40": { muted: true } })
    expect(getActiveReminders(muted).map((r) => r.insight.id)).not.toContain("mitsubishi-cvt-40")
  })

  it("usa o abastecimento quando ele é mais novo que a leitura manual", () => {
    const fuel = (date: string, odometer: number) => ({ id: date, date, odometer, liters: 40, cost: 200 })
    const vehicle = asx({ odometer: 40000, odometerDate: "2026-06-01" })
    vehicle.fuelRecords = [fuel("2026-05-01", 90000)] as PersonalVehicle["fuelRecords"]
    expect(currentOdometer(vehicle)).toBe(40000)
    vehicle.fuelRecords.push(fuel("2026-07-01", 42000) as PersonalVehicle["fuelRecords"][number])
    expect(currentOdometer(vehicle)).toBe(42000)
  })
})
