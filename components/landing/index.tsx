"use client"

import "./landing.css"
import { useEffect, useRef, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowDown, ArrowRight, Bell, Car, FileText, Fuel, Wrench } from "lucide-react"
import {
  MotionConfig,
  motion,
  useMotionValueEvent,
  useScroll,
  useTransform,
  type MotionValue,
} from "motion/react"
import { Stage } from "./stage"
import { LanguageSelect } from "@/components/i18n/language-select"
import { useI18n } from "@/lib/i18n"

const SCENES = 4

const rise = {
  initial: { opacity: 0, y: 36 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, amount: 0.4 },
  transition: { duration: 0.9, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] },
}

/** Preferência por menos movimento. Só muda depois da hidratação, para o HTML do servidor bater. */
function useCalm() {
  const [calm, setCalm] = useState(false)
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)")
    const update = () => setCalm(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])
  return calm
}

export function Landing() {
  const { t, chosen, dir } = useI18n()
  const reducedMotion = useCalm()
  const filmRef = useRef<HTMLDivElement>(null)
  const finaleRef = useRef<HTMLElement>(null)
  const workshopRef = useRef<HTMLDivElement>(null)
  const callouts = useRef<Record<"tire" | "engine", HTMLElement | null>>({ tire: null, engine: null })

  const { scrollYProgress } = useScroll({ target: filmRef, offset: ["start start", "end end"] })
  const film = useTransform(scrollYProgress, [0, 1], [0, SCENES - 1])
  const { scrollYProgress: finale } = useScroll({ target: finaleRef, offset: ["start end", "end end"] })

  // O cabeçalho troca de cor enquanto passa sobre a parte clara.
  const [light, setLight] = useState(false)
  const { scrollYProgress: workshop } = useScroll({ target: workshopRef, offset: ["start 40px", "end 40px"] })
  useMotionValueEvent(workshop, "change", (value) => setLight(value > 0 && value < 1))

  return (
    <MotionConfig reducedMotion="user">
      <div className="landing" data-play={chosen}>
        <Stage film={film} finale={finale} play={chosen} reducedMotion={reducedMotion} rtl={dir === "rtl"} callouts={callouts} />
        <div aria-hidden className="landing-callouts">
          <Callout tone="attention" hold={(element) => (callouts.current.tire = element)} title={t("Pneu dianteiro esquerdo")} detail={t("Rodízio em 12 dias")} />
          <Callout tone="inspection" hold={(element) => (callouts.current.engine = element)} title={t("Motor")} detail={t("Troca de óleo em dia")} />
        </div>
        <div aria-hidden className="landing-bar landing-bar-top" />
        <div aria-hidden className="landing-bar landing-bar-bottom" />

        <Header light={light} />

        <div ref={filmRef}>
          <section className="landing-scene landing-opening">
            <div className="landing-copy">
              <h1>{t("Chega de entregar a chave no escuro.")}</h1>
              <p>
                {t(
                  "O AutoGest guarda o histórico do seu carro, avisa a hora de cada manutenção e mostra as peças em 3D. Você chega na oficina sabendo do que ele precisa."
                )}
              </p>
              <Actions />
            </div>
            <a
              href="#historico"
              className="landing-next"
              onClick={(event) => {
                event.preventDefault()
                document.getElementById("historico")?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" })
              }}
            >
              <ArrowDown aria-hidden />
              {t("Veja como funciona")}
            </a>
          </section>

          <Scene id="historico" title={t("Tudo o que já foi feito nele, em um lugar só.")} text={t("Abastecimentos, notas fiscais, alertas e anotações ficam guardados com data e valor.")}>
            <Records />
          </Scene>
          <Scene title={t("O aviso chega antes do problema.")} text={t("Crie um alerta para qualquer peça. No modelo 3D, ela fica amarela quando pede atenção e vermelha quando o prazo passa.")} />
          <Scene title={t("Abra o capô sem sujar a mão.")} text={t("No raio-X, a lataria fica transparente e a mecânica aparece. Toque em uma peça para ver o que está pendente nela.")} />
        </div>

        <Manifesto />
        <div ref={workshopRef}>
          <Quote />
          <Services rtl={dir === "rtl"} />
        </div>

        <section ref={finaleRef} className="landing-scene landing-finale">
          <div className="landing-copy">
            <motion.h2 {...rise}>{t("Comece pelo carro que está na sua garagem.")}</motion.h2>
            <motion.p {...rise}>{t("Escolha a marca, o modelo e o ano. O histórico cresce a cada visita à oficina.")}</motion.p>
            <motion.div {...rise}>
              <Actions />
            </motion.div>
          </div>
          <footer>
            <span>AutoGest</span>
            <nav>
              <Link href="/explorar">{t("Explorar veículos")}</Link>
              <Link href="/meus-veiculos">{t("Meus veículos")}</Link>
              <Link href="/lojas">{t("Lojas")}</Link>
              <Link href="/manutencao">{t("Manutenção")}</Link>
              <Link href="/alertas">{t("Alertas")}</Link>
            </nav>
          </footer>
        </section>
      </div>
    </MotionConfig>
  )
}

function Header({ light }: { light: boolean }) {
  const { t } = useI18n()
  return (
    <header className="landing-header" data-light={light}>
      <Link href="/" className="landing-brand">
        <Car aria-hidden />
        AutoGest
      </Link>
      <LanguageSelect className="landing-language" />
      <Link href="/meus-veiculos" className="landing-enter">
        {t("Entrar no app")}
      </Link>
    </header>
  )
}

function Actions() {
  const { t } = useI18n()
  return (
    <div className="landing-actions">
      <Link href="/meus-veiculos" className="landing-primary">
        {t("Abrir minha garagem")}
        <ArrowRight aria-hidden />
      </Link>
      <Link href="/explorar" className="landing-secondary">
        {t("Explorar veículos")}
      </Link>
    </div>
  )
}

function Callout({ tone, title, detail, hold }: { tone: string; title: string; detail: string; hold: (element: HTMLElement | null) => void }) {
  return (
    <div ref={(element) => void hold(element)} className="landing-callout" data-tone={tone}>
      <i />
      <div>
        <strong>{title}</strong>
        <span>{detail}</span>
      </div>
    </div>
  )
}

/** O texto passa mais devagar que a página e o carro, o que separa os planos. */
function Scene({ id, title, text, children }: { id?: string; title: string; text: string; children?: ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  const reducedMotion = useCalm()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  const titleY = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [140, -140])
  const textY = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [230, -230])
  const opacity = useTransform(scrollYProgress, [0.2, 0.4, 0.56, 0.68], [0, 1, 1, 0])
  return (
    <section ref={ref} id={id} className="landing-scene">
      <motion.div className="landing-copy" style={{ opacity }}>
        <motion.h2 style={{ y: titleY }}>{title}</motion.h2>
        <motion.div style={{ y: textY }}>
          <p>{text}</p>
          {children}
        </motion.div>
      </motion.div>
    </section>
  )
}

function Records() {
  const { t } = useI18n()
  const records = [
    { icon: Fuel, name: t("Abastecimento, 42 litros"), value: "R$ 252,00" },
    { icon: FileText, name: t("Nota fiscal da troca de óleo"), value: "R$ 289,90" },
    { icon: Bell, name: t("Alerta: rodízio dos pneus"), value: t("em 12 dias") },
    { icon: Wrench, name: t("Pastilhas de freio dianteiras"), value: "R$ 340,00" },
  ]
  return (
    <>
      <ul className="landing-records">
        {records.map(({ icon: Icon, name, value }) => (
          <li key={name}>
            <Icon aria-hidden />
            <span>{name}</span>
            <b>{value}</b>
          </li>
        ))}
      </ul>
      <small>{t("Registros de exemplo.")}</small>
    </>
  )
}

function Word({ progress, from, to, children }: { progress: MotionValue<number>; from: number; to: number; children: string }) {
  const opacity = useTransform(progress, [from, to], [0.16, 1])
  return <motion.span style={{ opacity }}>{children} </motion.span>
}

function Manifesto() {
  const { t } = useI18n()
  const ref = useRef<HTMLElement>(null)
  const reducedMotion = useCalm()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })
  const words = t(
    "É difícil saber em quem confiar na hora de consertar o carro. O AutoGest está sendo feito para mudar isso, com oficinas identificadas, preços que dá para comparar e avaliações de quem já foi atendido."
  ).split(" ")
  return (
    <section ref={ref} className="landing-manifesto">
      <p>
        {reducedMotion
          ? words.join(" ")
          : words.map((word, i) => (
              <Word key={i} progress={scrollYProgress} from={(i / words.length) * 0.85} to={((i + 3) / words.length) * 0.85}>
                {word}
              </Word>
            ))}
      </p>
    </section>
  )
}

function Quote() {
  const { t } = useI18n()
  const ref = useRef<HTMLElement>(null)
  const reducedMotion = useCalm()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  const paperY = useTransform(scrollYProgress, [0, 1], reducedMotion ? [0, 0] : [120, -120])
  const rotate = useTransform(scrollYProgress, [0, 0.5, 1], reducedMotion ? [0, 0, 0] : [5, -1.5, -5])
  const lines = [
    { name: t("Amortecedores dianteiros, par"), kind: t("Peça"), value: "R$ 780,00" },
    { name: t("Coxins dianteiros, par"), kind: t("Peça"), value: "R$ 190,00" },
    { name: t("Barra estabilizadora"), kind: t("Peça"), value: "R$ 260,00" },
    { name: t("Troca e alinhamento"), kind: t("Mão de obra"), value: "R$ 320,00" },
  ]
  return (
    <section ref={ref} className="landing-quote">
      <motion.div {...rise}>
        <Soon />
        <h2>{t("O orçamento, linha por linha.")}</h2>
        <p>{t("A oficina descreve o serviço, as peças e a mão de obra. Você recebe tudo no app, compara e decide com calma.")}</p>
      </motion.div>
      <motion.div className="landing-paper" style={{ y: paperY, rotate }}>
        <h3>{t("Suspensão dianteira")}</h3>
        <small>{t("Orçamento de exemplo")}</small>
        <motion.ul initial="off" whileInView="on" viewport={{ once: true, amount: 0.5 }} transition={{ staggerChildren: 0.16 }}>
          {lines.map((line) => (
            <motion.li key={line.name} variants={{ off: { opacity: 0, x: -18 }, on: { opacity: 1, x: 0 } }}>
              <span>
                {line.name}
                <small>{line.kind}</small>
              </span>
              <b>{line.value}</b>
            </motion.li>
          ))}
        </motion.ul>
        <div className="landing-total">
          <span>{t("Total")}</span>
          <b>R$ 1.550,00</b>
        </div>
      </motion.div>
    </section>
  )
}

function Services({ rtl }: { rtl: boolean }) {
  const { t } = useI18n()
  const ref = useRef<HTMLElement>(null)
  const reducedMotion = useCalm()
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] })
  const sign = rtl ? -1 : 1
  const forward = useTransform(scrollYProgress, [0, 1], reducedMotion ? ["0%", "0%"] : ["0%", `${-38 * sign}%`])
  const backward = useTransform(scrollYProgress, [0, 1], reducedMotion ? ["0%", "0%"] : [`${-38 * sign}%`, "0%"])
  // Cada serviço abre a busca de lojas já filtrada pela especialidade.
  const rows = [
    {
      x: forward,
      items: [
        { name: t("Lava-jato"), specialty: "lava-jato" },
        { name: t("Alinhamento e balanceamento"), specialty: "alinhamento" },
        { name: t("Elétrica"), specialty: "eletrica" },
        { name: t("Funilaria"), specialty: "funilaria" },
      ],
    },
    {
      x: backward,
      items: [
        { name: t("Limpeza de TBI"), specialty: "ignicao-injecao" },
        { name: t("Velas e ignição"), specialty: "ignicao-injecao" },
        { name: t("Película fumê"), specialty: "fume" },
        { name: t("Climatização"), specialty: "ar-condicionado" },
      ],
    },
    {
      x: forward,
      items: [
        { name: t("Escapamento"), specialty: "escapamento" },
        { name: t("Antena shark"), specialty: "acessorios" },
        { name: t("Suspensão"), specialty: "suspensao-freios" },
        { name: t("Freios"), specialty: "suspensao-freios" },
      ],
    },
  ]
  return (
    <section ref={ref} className="landing-services">
      <motion.div className="landing-services-copy" {...rise}>
        <h2>{t("Do lava-jato à injeção eletrônica.")}</h2>
        <div>
          <p>{t("Oficinas e lojas com CNPJ conferido, no mapa, com serviços, fotos e preços. Em breve, uma comunidade para contar como foi.")}</p>
          <div className="landing-actions">
            <Link href="/lojas" className="landing-primary">
              {t("Encontrar uma loja")}
              <ArrowRight aria-hidden />
            </Link>
            <Link href="/minha-loja/nova" className="landing-secondary">
              {t("Cadastrar minha loja")}
            </Link>
          </div>
        </div>
      </motion.div>
      <div className="landing-rows">
        {rows.map((row, i) => (
          <motion.ul key={i} style={{ x: row.x }}>
            {[...row.items, ...row.items].map((item, j) => (
              <li key={j} aria-hidden={j >= row.items.length}>
                <Link href={`/lojas?especialidade=${item.specialty}`} prefetch={false} tabIndex={j >= row.items.length ? -1 : undefined}>
                  {item.name}
                </Link>
              </li>
            ))}
          </motion.ul>
        ))}
      </div>
    </section>
  )
}

function Soon() {
  const { t } = useI18n()
  return <span className="landing-soon">{t("Em breve")}</span>
}
