/** Manuais ficam no IndexedDB: sao grandes demais para o localStorage e abrem sem internet. */

export interface StoredManual {
  key: string
  title: string
  origin: "official" | "upload"
  sourceUrl?: string
  language?: "pt" | "en"
  note?: string
  size: number
  savedAt: string
  /** Texto de cada pagina, usado pela busca. */
  pages: string[]
}

const DB_NAME = "autogest_manuals"
const INFO = "info"
const FILES = "files"

let dbPromise: Promise<IDBDatabase> | null = null

function openDb() {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1)
    request.onupgradeneeded = () => {
      request.result.createObjectStore(INFO, { keyPath: "key" })
      request.result.createObjectStore(FILES)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => {
      dbPromise = null
      reject(request.error)
    }
  })
  return dbPromise
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function write(run: (tx: IDBTransaction) => void) {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([INFO, FILES], "readwrite")
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error)
    run(tx)
  })
}

export async function readManual(key: string): Promise<StoredManual | undefined> {
  const db = await openDb()
  return requestResult(db.transaction(INFO).objectStore(INFO).get(key))
}

export async function readManualFile(key: string): Promise<Blob | undefined> {
  const db = await openDb()
  return requestResult(db.transaction(FILES).objectStore(FILES).get(key))
}

export function saveManual(info: StoredManual, file: Blob) {
  return write((tx) => {
    tx.objectStore(INFO).put(info)
    tx.objectStore(FILES).put(file, info.key)
  })
}

export function deleteManual(key: string) {
  return write((tx) => {
    tx.objectStore(INFO).delete(key)
    tx.objectStore(FILES).delete(key)
  })
}
