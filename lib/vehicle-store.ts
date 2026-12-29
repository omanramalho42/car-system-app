import { useSyncExternalStore } from "react"
import { localToday, parseLocalDate } from "./dates"
import { deleteSpin } from "./photo-spin"
import type { BodyType } from "@/components/car-inspector/body-types"

export interface PersonalVehicle {
  makeId: number
  makeName: string
  modelId: number
  modelName: string
  year: number
  vehicleType: string
  photos: string[]
  notes: Note[]
  modifications: Modification[]
  alerts: Alert[]
  fuelRecords: FuelRecord[]
  invoices: Invoice[]
  partPhotos: Record<string, string[]>
  maintenance: MaintenanceRecord[]
  healthReadings: HealthReading[]
  /** Carroceria e cor do modelo 3D escolhidas pelo usuário. */
  appearance?: { bodyType?: BodyType; paint?: string }
  addedAt: string
  /** Versao como na tabela FIPE, por exemplo "ASX 2.0 16V 4x2 Flex Aut.". */
  version?: string
  /** Ultima quilometragem informada a mao e o dia em que foi informada. */
  odometer?: number
  odometerDate?: string
  /** Acompanhamento de cada item de revisao, pelo id da ficha do modelo. */
  service?: Record<string, ServiceRecord>
}

/** O que este carro tem de diferente do intervalo padrao do modelo. */
export interface ServiceRecord {
  /** Quilometragem da ultima troca. */
  lastKm?: number
  lastDate?: string
  /** Intervalo escolhido pelo dono, no lugar do indicado na ficha. */
  everyKm?: number
  /** O dono nao quer aviso deste item. */
  muted?: boolean
}

export interface Note {
  id: string
  title: string
  content: string
  part?: string
  createdAt: string
}

export interface MaintenanceRecord {
  id: string
  part: string
  partPosition?: string
  title: string
  date: string
  mileage?: number
  cost: number
  workshop?: string
  notes?: string
}

export type HealthItem = "battery" | "tires" | "brakes" | "oil"

/** Valor medido na oficina ou pelo dono. A queda até a próxima medição é estimada em lib/health.ts. */
export interface HealthReading {
  id: string
  item: HealthItem
  percent: number
  date: string
  workshop?: string
}

export interface Modification {
  id: string
  title: string
  description: string
  cost: number
  date: string
  category: "performance" | "visual" | "comfort" | "safety" | "maintenance"
}

export interface Alert {
  id: string
  title: string
  description: string
  dueDate: string
  dueMileage?: number
  type: "maintenance" | "inspection" | "insurance" | "other"
  completed: boolean
  /** Peça do carro à qual o alerta se refere (mesmos ids de fotos e anotações por peça). */
  part?: string
  /** Unidade específica da peça, por exemplo "fl" para o pneu dianteiro esquerdo. */
  partPosition?: string
  severity?: "attention" | "critical"
}

/** O alerta só atrasa no dia seguinte à data limite, ou ao chegar na quilometragem marcada. */
export function isAlertOverdue(alert: Pick<Alert, "dueDate" | "dueMileage">, odometer?: number | null) {
  if (alert.dueMileage && odometer && odometer >= alert.dueMileage) return true
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return parseLocalDate(alert.dueDate) < today
}

export interface FuelRecord {
  id: string
  date: string
  liters: number
  cost: number
  odometer: number
  fuelType: string
  station?: string
}

export interface Invoice {
  id: string
  title: string
  description: string
  cost: number
  date: string
  category: "fuel" | "repair" | "parts" | "insurance" | "inspection" | "other"
  vendor?: string
}

type Listener = () => void

const EMPTY_VEHICLES: PersonalVehicle[] = []

let personalVehicles: PersonalVehicle[] = []
let listeners: Set<Listener> = new Set()

function emitChange() {
  listeners.forEach((listener) => listener())
  if (typeof window !== "undefined") {
    localStorage.setItem("autogest_vehicles", JSON.stringify(personalVehicles))
  }
}

function loadFromStorage() {
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("autogest_vehicles")
    if (stored) {
      try {
        const parsed = JSON.parse(stored)
        personalVehicles = parsed.map((v: PersonalVehicle) => ({
          ...v,
          fuelRecords: v.fuelRecords || [],
          invoices: v.invoices || [],
          partPhotos: v.partPhotos || {},
          maintenance: v.maintenance || [],
          healthReadings: v.healthReadings || [],
        }))
      } catch {
        personalVehicles = []
      }
    }
  }
}

loadFromStorage()

function updateVehicle(
  makeId: number,
  modelId: number,
  year: number,
  updater: (v: PersonalVehicle) => PersonalVehicle
) {
  personalVehicles = personalVehicles.map((v) => {
    if (v.makeId === makeId && v.modelId === modelId && v.year === year) {
      return updater(v)
    }
    return v
  })
  emitChange()
}

export const vehicleStore = {
  subscribe(listener: Listener) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  getSnapshot() {
    return personalVehicles
  },
  getServerSnapshot() {
    return EMPTY_VEHICLES
  },
  addVehicle(
    vehicle: Omit<
      PersonalVehicle,
      | "photos" | "notes" | "modifications" | "alerts" | "fuelRecords" | "invoices" | "partPhotos" | "maintenance" | "healthReadings" | "addedAt"
    >
  ) {
    const exists = personalVehicles.find(
      (v) => v.makeId === vehicle.makeId && v.modelId === vehicle.modelId && v.year === vehicle.year
    )
    if (exists) return false
    personalVehicles = [
      ...personalVehicles,
      {
        ...vehicle,
        photos: [],
        notes: [],
        modifications: [],
        alerts: [],
        fuelRecords: [],
        invoices: [],
        partPhotos: {},
        maintenance: [],
        healthReadings: [],
        addedAt: new Date().toISOString(),
      },
    ]
    emitChange()
    return true
  },
  removeVehicle(makeId: number, modelId: number, year: number) {
    personalVehicles = personalVehicles.filter(
      (v) => !(v.makeId === makeId && v.modelId === modelId && v.year === year)
    )
    emitChange()
    // Sem IndexedDB (navegação privada em alguns navegadores) não há fotos guardadas para apagar.
    deleteSpin({ makeId, modelId, year }).catch(() => {})
  },
  setVersion(makeId: number, modelId: number, year: number, version: string | undefined) {
    updateVehicle(makeId, modelId, year, (v) => ({ ...v, version }))
  },
  setOdometer(makeId: number, modelId: number, year: number, odometer: number) {
    updateVehicle(makeId, modelId, year, (v) => ({ ...v, odometer, odometerDate: localToday() }))
  },
  updateService(makeId: number, modelId: number, year: number, itemId: string, updates: Partial<ServiceRecord>) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      service: { ...v.service, [itemId]: { ...v.service?.[itemId], ...updates } },
    }))
  },
  isPersonalVehicle(makeId: number, modelId: number, year: number) {
    return personalVehicles.some(
      (v) => v.makeId === makeId && v.modelId === modelId && v.year === year
    )
  },
  addPhoto(makeId: number, modelId: number, year: number, photoUrl: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      photos: [...v.photos, photoUrl],
    }))
  },
  removePhoto(makeId: number, modelId: number, year: number, photoUrl: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      photos: v.photos.filter((p) => p !== photoUrl),
    }))
  },
  addPartPhoto(makeId: number, modelId: number, year: number, part: string, photoUrl: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      partPhotos: {
        ...v.partPhotos,
        [part]: [...(v.partPhotos[part] || []), photoUrl],
      },
    }))
  },
  removePartPhoto(makeId: number, modelId: number, year: number, part: string, photoUrl: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      partPhotos: {
        ...v.partPhotos,
        [part]: (v.partPhotos[part] || []).filter((p) => p !== photoUrl),
      },
    }))
  },
  addNote(makeId: number, modelId: number, year: number, note: Omit<Note, "id" | "createdAt">) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      notes: [...v.notes, { ...note, id: crypto.randomUUID(), createdAt: new Date().toISOString() }],
    }))
  },
  removeNote(makeId: number, modelId: number, year: number, noteId: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      notes: v.notes.filter((n) => n.id !== noteId),
    }))
  },
  setAppearance(makeId: number, modelId: number, year: number, appearance: PersonalVehicle["appearance"]) {
    updateVehicle(makeId, modelId, year, (v) => ({ ...v, appearance: { ...v.appearance, ...appearance } }))
  },
  addMaintenance(makeId: number, modelId: number, year: number, record: Omit<MaintenanceRecord, "id">) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      maintenance: [...v.maintenance, { ...record, id: crypto.randomUUID() }],
    }))
  },
  removeMaintenance(makeId: number, modelId: number, year: number, recordId: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      maintenance: v.maintenance.filter((m) => m.id !== recordId),
    }))
  },
  addHealthReading(makeId: number, modelId: number, year: number, reading: Omit<HealthReading, "id">) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      healthReadings: [...v.healthReadings, { ...reading, id: crypto.randomUUID() }],
    }))
  },
  addModification(makeId: number, modelId: number, year: number, mod: Omit<Modification, "id">) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      modifications: [...v.modifications, { ...mod, id: crypto.randomUUID() }],
    }))
  },
  removeModification(makeId: number, modelId: number, year: number, modId: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      modifications: v.modifications.filter((m) => m.id !== modId),
    }))
  },
  addAlert(makeId: number, modelId: number, year: number, alert: Omit<Alert, "id" | "completed">) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      alerts: [...v.alerts, { ...alert, id: crypto.randomUUID(), completed: false }],
    }))
  },
  toggleAlert(makeId: number, modelId: number, year: number, alertId: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      alerts: v.alerts.map((a) => (a.id === alertId ? { ...a, completed: !a.completed } : a)),
    }))
  },
  removeAlert(makeId: number, modelId: number, year: number, alertId: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      alerts: v.alerts.filter((a) => a.id !== alertId),
    }))
  },
  addFuelRecord(makeId: number, modelId: number, year: number, record: Omit<FuelRecord, "id">) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      fuelRecords: [...v.fuelRecords, { ...record, id: crypto.randomUUID() }],
    }))
  },
  removeFuelRecord(makeId: number, modelId: number, year: number, recordId: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      fuelRecords: v.fuelRecords.filter((r) => r.id !== recordId),
    }))
  },
  addInvoice(makeId: number, modelId: number, year: number, invoice: Omit<Invoice, "id">) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      invoices: [...v.invoices, { ...invoice, id: crypto.randomUUID() }],
    }))
  },
  removeInvoice(makeId: number, modelId: number, year: number, invoiceId: string) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      invoices: v.invoices.filter((i) => i.id !== invoiceId),
    }))
  },
  editFuelRecord(makeId: number, modelId: number, year: number, recordId: string, updates: Partial<Omit<FuelRecord, "id">>) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      fuelRecords: v.fuelRecords.map((r) => (r.id === recordId ? { ...r, ...updates } : r)),
    }))
  },
  editInvoice(makeId: number, modelId: number, year: number, invoiceId: string, updates: Partial<Omit<Invoice, "id">>) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      invoices: v.invoices.map((i) => (i.id === invoiceId ? { ...i, ...updates } : i)),
    }))
  },
  editNote(makeId: number, modelId: number, year: number, noteId: string, updates: Partial<Omit<Note, "id" | "createdAt">>) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      notes: v.notes.map((n) => (n.id === noteId ? { ...n, ...updates } : n)),
    }))
  },
  editAlert(makeId: number, modelId: number, year: number, alertId: string, updates: Partial<Omit<Alert, "id" | "completed">>) {
    updateVehicle(makeId, modelId, year, (v) => ({
      ...v,
      alerts: v.alerts.map((a) => (a.id === alertId ? { ...a, ...updates } : a)),
    }))
  },
}

export function usePersonalVehicles() {
  return useSyncExternalStore(vehicleStore.subscribe, vehicleStore.getSnapshot, vehicleStore.getServerSnapshot)
}
