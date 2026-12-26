import { useSyncExternalStore } from "react"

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
  addedAt: string
}

export interface Note {
  id: string
  title: string
  content: string
  part?: string
  createdAt: string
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

/** "2026-12-26" é uma data local. `new Date()` leria como UTC e mostraria o dia anterior no Brasil. */
export function parseDueDate(dueDate: string) {
  return new Date(dueDate.includes("T") ? dueDate : `${dueDate}T00:00:00`)
}

/** O alerta só atrasa no dia seguinte à data limite. */
export function isAlertOverdue(alert: Pick<Alert, "dueDate">) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return parseDueDate(alert.dueDate) < today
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
      "photos" | "notes" | "modifications" | "alerts" | "fuelRecords" | "invoices" | "partPhotos" | "addedAt"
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
