"use client"

import { Component, useEffect, useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import type { StageProps } from "./stage-scene"

const StageScene = dynamic(() => import("./stage-scene"), { ssr: false })

/** Se o 3D falhar, a página continua legível sobre o fundo escuro. */
class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

export function Stage(props: StageProps) {
  const [supported, setSupported] = useState(false)
  useEffect(() => {
    const context = document.createElement("canvas").getContext("webgl2")
    context?.getExtension("WEBGL_lose_context")?.loseContext()
    setSupported(!!context)
  }, [])
  return (
    <div aria-hidden className="landing-stage">
      <Safe>{supported && <StageScene {...props} />}</Safe>
    </div>
  )
}
