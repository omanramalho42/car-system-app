import type { Metadata } from "next"
import { Archivo } from "next/font/google"
import { Landing } from "@/components/landing"

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-display" })

export const metadata: Metadata = {
  title: "AutoGest: o histórico do seu carro, peça por peça",
  description:
    "Guarde o histórico do seu carro, receba avisos de manutenção e veja cada peça em 3D antes de levar para a oficina.",
}

export default function LandingPage() {
  return (
    <div className={archivo.variable}>
      <Landing />
    </div>
  )
}
