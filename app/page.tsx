import type { Metadata } from "next"
import { Archivo } from "next/font/google"
import { Landing } from "@/components/landing"
import { getI18n } from "@/lib/i18n/server"

const archivo = Archivo({ subsets: ["latin", "latin-ext"], axes: ["wdth"], variable: "--font-display" })

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n()
  return {
    title: t("AutoGest: o histórico do seu carro, peça por peça"),
    description: t(
      "Guarde o histórico do seu carro, receba avisos de manutenção e veja as peças em 3D antes de levar para a oficina."
    ),
  }
}

export default function LandingPage() {
  return (
    <div className={archivo.variable}>
      <Landing />
    </div>
  )
}
