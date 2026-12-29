import { cn } from "@/lib/utils"
import styles from "./mascot.module.css"

export type MascotMood = "idle" | "listening" | "thinking" | "talking" | "happy" | "alert"

/**
 * Biela, a mascote do app: um hatch turquesa visto de frente, com os olhos nos faróis,
 * a boca na grade e uma antena de chave de boca. É um personagem original.
 */
export function Mascot({
  mood = "idle",
  className,
  title,
}: {
  mood?: MascotMood
  className?: string
  /** Texto para leitores de tela. Sem ele, a figura é tratada como decorativa. */
  title?: string
}) {
  const smiling = mood === "happy"
  return (
    <svg
      viewBox="0 0 200 200"
      data-mood={mood}
      className={cn(styles.mascot, className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <ellipse cx="100" cy="184" rx="66" ry="7" fill="#000" opacity="0.28" />

      {/* Pneus */}
      <rect x="36" y="148" width="28" height="36" rx="9" fill="#20262b" />
      <rect x="136" y="148" width="28" height="36" rx="9" fill="#20262b" />

      <g className={styles.body}>
        {/* Antena */}
        <g className={styles.antenna}>
          <path d="M132 44 L139 22" stroke="#c9d3d8" strokeWidth="4" strokeLinecap="round" />
          <path
            d="M133 18 a9 9 0 1 1 13 5 l-1.5 -7 -5 -1.5 -3.5 4 z"
            fill="#ffb545"
            stroke="#d98a1b"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </g>

        {/* Retrovisores, que também são os braços */}
        <g className={styles.leftArm}>
          <rect x="12" y="82" width="26" height="17" rx="8.5" fill="#12a79d" stroke="#0a736d" strokeWidth="2.5" />
        </g>
        <g className={styles.rightArm}>
          <rect x="162" y="82" width="26" height="17" rx="8.5" fill="#12a79d" stroke="#0a736d" strokeWidth="2.5" />
        </g>

        {/* Cabine */}
        <path
          d="M52 88 C54 58 62 42 78 40 H122 C138 42 146 58 148 88 Z"
          fill="#fff1d6"
          stroke="#0a736d"
          strokeWidth="3"
        />
        <path d="M62 86 C64 65 70 54 82 53 H118 C130 54 136 65 138 86 Z" fill="#17323c" />
        <path d="M74 82 C75 68 79 60 86 58 H96 L84 82 Z" fill="#fff" opacity="0.14" />

        {/* Carroceria */}
        <path
          d="M30 122 C30 96 42 84 62 82 H138 C158 84 170 96 170 122 V146 C170 158 162 164 150 164 H50 C38 164 30 158 30 146 Z"
          fill="#19c2b5"
          stroke="#0a736d"
          strokeWidth="3"
        />
        <path d="M58 90 C80 84 120 84 142 90" stroke="#8df0e6" strokeWidth="4" strokeLinecap="round" fill="none" />
        <circle cx="100" cy="99" r="5" fill="#ffb545" stroke="#d98a1b" strokeWidth="1.5" />

        {/* Olhos nos faróis */}
        {[66, 134].map((x) => (
          <g key={x}>
            <circle cx={x} cy="114" r="22" fill="#0a736d" />
            <circle cx={x} cy="114" r="18.5" fill="#fffdf5" />
            {smiling ? (
              <path
                d={`M${x - 10} 117 Q${x} 104 ${x + 10} 117`}
                stroke="#17323c"
                strokeWidth="5"
                strokeLinecap="round"
                fill="none"
              />
            ) : (
              <>
                <g className={styles.pupil}>
                  <circle cx={x} cy="115" r="10" fill="#7a4a21" />
                  <circle cx={x} cy="115" r="6" fill="#1b1410" />
                  <circle cx={x + 3.5} cy="111" r="3" fill="#fff" />
                </g>
                <circle className={styles.eyelid} cx={x} cy="114" r="19" fill="#12a79d" />
              </>
            )}
          </g>
        ))}
        <path className={styles.leftBrow} d="M50 91 Q64 84 80 90" stroke="#0a736d" strokeWidth="5" strokeLinecap="round" fill="none" />
        <path className={styles.rightBrow} d="M120 90 Q136 84 150 91" stroke="#0a736d" strokeWidth="5" strokeLinecap="round" fill="none" />

        {/* Boca na grade */}
        <path className={styles.smile} d="M80 143 Q100 157 120 143" stroke="#0b3d3a" strokeWidth="5" strokeLinecap="round" fill="none" />
        <g className={styles.mouth}>
          <path d="M80 141 H120 C120 154 111 160 100 160 C89 160 80 154 80 141 Z" fill="#0b2f33" />
          <path d="M84 141 H116 V145 H84 Z" fill="#fffdf5" />
          <ellipse cx="100" cy="157" rx="9" ry="4" fill="#f2766b" />
        </g>
        <circle cx="46" cy="142" r="6" fill="#ff9d7a" opacity="0.55" />
        <circle cx="154" cy="142" r="6" fill="#ff9d7a" opacity="0.55" />
      </g>

      {mood === "thinking" && (
        <g fill="#ffb545">
          <circle className={styles.dot} cx="160" cy="58" r="4" />
          <circle className={styles.dot} cx="173" cy="45" r="5.5" />
          <circle className={styles.dot} cx="187" cy="29" r="7" />
        </g>
      )}
      {mood === "alert" && (
        <g className={styles.badge}>
          <circle cx="172" cy="42" r="16" fill="#ffb545" />
          <path d="M172 33 V44" stroke="#3b2503" strokeWidth="5" strokeLinecap="round" />
          <circle cx="172" cy="51.5" r="3" fill="#3b2503" />
        </g>
      )}
      {mood === "listening" && (
        <g fill="none" stroke="#19c2b5" strokeWidth="4" strokeLinecap="round">
          <path className={styles.wave} d="M178 64 Q184 72 178 80" />
          <path className={styles.wave} d="M186 58 Q196 72 186 86" />
        </g>
      )}
    </svg>
  )
}
