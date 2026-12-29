import { msg } from "@/lib/i18n/translator"

/** A NHTSA identifica o tipo pelo nome em inglês, que também é o valor salvo no veículo. */
const labels: Record<string, string> = {
  "Passenger Car": msg("Carro de passeio"),
  Truck: msg("Caminhonete ou caminhão"),
  "Multipurpose Passenger Vehicle (MPV)": msg("Utilitário (SUV ou minivan)"),
  Motorcycle: msg("Motocicleta"),
  Bus: msg("Ônibus"),
  Trailer: msg("Reboque"),
  "Low Speed Vehicle (LSV)": msg("Veículo de baixa velocidade"),
  "Incomplete Vehicle": msg("Veículo incompleto (chassi)"),
}

export const vehicleTypes = Object.keys(labels)

export function vehicleTypeLabel(type: string) {
  return Object.hasOwn(labels, type) ? labels[type] : type
}
