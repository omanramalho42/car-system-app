// Where the vehicle list was last left, so "Voltar" returns to the same page and filters.
let listHref = "/explorar"

export function getListHref() {
  return listHref
}

export function setListHref(href: string) {
  listHref = href
}
