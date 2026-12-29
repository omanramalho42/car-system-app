/**
 * Alguns PDFs (por exemplo, o do Voyage 2016) nao dizem a que letra cada desenho da fonte
 * corresponde, e o texto extraido sai trocado: "Manual" vira "0DQXDO". Neles, o codigo e a
 * posicao do desenho na ordem padrao das fontes TrueType, entao da para desfazer a troca.
 */

const SPACE = "\u0003"
const ACCENTED =
  "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄¤‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ"

function decode(text: string) {
  let result = ""
  for (const char of text) {
    const glyph = char.charCodeAt(0)
    if (glyph >= 3 && glyph <= 97) result += String.fromCharCode(glyph + 29)
    else result += ACCENTED[glyph - 98] ?? char
  }
  return result
}

interface TextItem {
  str: string
  fontName: string
}

/** Corrige, no lugar, os textos das fontes com esse problema. O espaco com codigo 3 as denuncia. */
export function repairTextItems(items: object[]) {
  const textItems = items.filter((item): item is TextItem => "str" in item)
  const broken = new Set(textItems.filter((item) => item.str.includes(SPACE)).map((item) => item.fontName))
  if (broken.size === 0) return
  for (const item of textItems) {
    if (broken.has(item.fontName) && item.str.trim()) item.str = decode(item.str)
  }
}
