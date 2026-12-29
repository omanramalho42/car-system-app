/**
 * Confere as traduções: `pnpm i18n:check`.
 *
 * Falha se algum idioma não tiver um texto usado em t("...") ou msg("..."), se faltar uma forma de
 * plural ou se um {valor} mudar de nome. Também avisa sobre textos de tela que ainda não passam por t().
 */
import { readdirSync, readFileSync } from "node:fs"
import { join, relative } from "node:path"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const root = fileURLToPath(new URL("..", import.meta.url))
const messagesDir = join(root, "lib/i18n/messages")
const SOURCE_LOCALE = "pt-BR"
const TEXT_ATTRIBUTES = new Set(["aria-label", "placeholder", "title", "alt", "label"])
// Nomes próprios, iguais em qualquer idioma.
const BRANDS = new Set(["AutoGest", "FIPE", "Next.js", "React"])

/** @type {Map<string, string>} */
const used = new Map()
const untranslated = []
const problems = []

const sourceFiles = ["app", "components", "lib"].flatMap((dir) =>
  readdirSync(join(root, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
)

for (const path of sourceFiles) {
  const name = relative(root, path)
  const file = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true)
  const at = (node) => `${name}:${file.getLineAndCharacterOfPosition(node.getStart()).line + 1}`

  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && /^(t|msg)$/.test(node.expression.text)) {
      const [source] = node.arguments
      if (source && ts.isStringLiteralLike(source)) used.set(source.text, at(node))
      else if (source && (ts.isTemplateExpression(source) || (ts.isBinaryExpression(source) && source.operatorToken.kind === ts.SyntaxKind.PlusToken)))
        problems.push(`${at(node)}: use t("... {valor} ...", { valor }) em vez de montar o texto`)
    } else if (!name.startsWith("components/ui/")) {
      const text = ts.isJsxText(node)
        ? node.text.trim()
        : ts.isJsxAttribute(node) &&
            TEXT_ATTRIBUTES.has(node.name.getText()) &&
            node.initializer &&
            ts.isStringLiteral(node.initializer)
          ? node.initializer.text
          : ""
      if (/\p{L}{2}/u.test(text) && !BRANDS.has(text)) untranslated.push(`${at(node)}: ${text.replace(/\s+/g, " ")}`)
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
}

const placeholders = (text) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort().join(" ")

for (const fileName of readdirSync(messagesDir)) {
  const locale = fileName.replace(/\.json$/, "")
  const messages = JSON.parse(readFileSync(join(messagesDir, fileName), "utf8"))
  const plurals = new Intl.PluralRules(locale)
  const categories = plurals.resolvedOptions().pluralCategories

  for (const [source, where] of used) {
    const message = messages[source]
    if (message === undefined) {
      if (locale !== SOURCE_LOCALE) problems.push(`${locale}: falta "${source}" (${where})`)
      continue
    }
    if (typeof message === "string") {
      if (placeholders(message) !== placeholders(source)) problems.push(`${locale}: valores diferentes em "${source}"`)
      continue
    }
    for (const category of categories) {
      // "many" em português e espanhol só vale para milhões; `other` cobre.
      const optional = category === "many" && plurals.select(1_000_000) === "many"
      if (!message[category] && !optional) problems.push(`${locale}: falta o plural "${category}" de "${source}"`)
    }
  }
  const unused = Object.keys(messages).filter((source) => !used.has(source))
  if (unused.length > 0) console.warn(`${locale}: ${unused.length} traduções sem uso:\n  ${unused.join("\n  ")}\n`)
}

if (untranslated.length > 0) {
  console.warn(`${untranslated.length} textos de tela ainda fora de t():\n  ${untranslated.join("\n  ")}\n`)
}
if (problems.length > 0) {
  console.error(`${problems.length} problemas:\n  ${problems.join("\n  ")}`)
  process.exit(1)
}
console.log(`${used.size} textos conferidos.`)
