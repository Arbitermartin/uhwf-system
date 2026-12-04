import { createHash } from 'node:crypto'
import * as fs from 'node:fs'
import * as path from 'node:path'

// Research files live in backend/uploads/research, outside the public website folder.
export const RESEARCH_DIR = path.join(process.cwd(), 'uploads', 'research')
export const RESEARCH_TMP_DIR = path.join(RESEARCH_DIR, 'tmp')
fs.mkdirSync(RESEARCH_TMP_DIR, { recursive: true })

// The largest dataset one upload can hold. Set RESEARCH_DATASET_MAX_MB in the server settings.
// Default 100, never more than 2000. Check what your hosting allows before raising it.
const configured = Number(process.env.RESEARCH_DATASET_MAX_MB)
export const DATASET_MAX_MB = Number.isFinite(configured) && configured > 0 ? Math.min(Math.floor(configured), 2000) : 100
export const DATASET_MAX_BYTES = DATASET_MAX_MB * 1024 * 1024

// A final score at or above this share of the maximum may go to implementation. PLACEHOLDER: confirm with UHWF.
export const IMPLEMENTATION_MIN_PERCENT = 50

export const RESEARCH_ROLES = ['student', 'lecturer', 'ict', 'admin'] as const
export type ResearchRole = (typeof RESEARCH_ROLES)[number]
export const isResearchRole = (role: string): role is ResearchRole => (RESEARCH_ROLES as readonly string[]).includes(role)

const TEXT_EXTENSIONS = ['csv', 'tsv', 'json', 'txt']
const ZIP_EXTENSIONS = ['xlsx', 'zip']
export const DATASET_EXTENSIONS = [...TEXT_EXTENSIONS, ...ZIP_EXTENSIONS]

export const datasetExtOf = (fileName: string): string | null => {
    const m = /\.([A-Za-z0-9]+)$/.exec(fileName)
    const ext = m ? m[1].toLowerCase() : ''
    return DATASET_EXTENSIONS.includes(ext) ? ext : null
}

export async function readHead(file: string, bytes = 65536): Promise<Buffer> {
    const handle = await fs.promises.open(file, 'r')
    try {
        const buf = Buffer.alloc(bytes)
        const { bytesRead } = await handle.read(buf, 0, bytes, 0)
        return buf.subarray(0, bytesRead)
    } finally {
        await handle.close()
    }
}

// Looks at what is really in the file, not at its name.
//  - .xlsx and .zip files must start with the ZIP signature
//  - text files must be real text: no zero bytes and almost no control characters
//    (Excel's old CSV encodings are accepted, so no strict UTF-8 check)
export function looksLikeDataset(head: Buffer, ext: string): boolean {
    if (head.length === 0) return false
    if (ZIP_EXTENSIONS.includes(ext)) {
        return head.length >= 4 && head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04
    }
    let control = 0
    for (const b of head) {
        if (b === 0) return false
        if (b < 9 || (b > 13 && b < 32)) control++
    }
    if (control / head.length > 0.01) return false
    if (ext === 'json') {
        const s = head.toString('utf8').replace(/^\uFEFF/, '').trimStart()
        return s.startsWith('{') || s.startsWith('[')
    }
    return true
}

// One pass over the whole file (it can be large): size, SHA-256 fingerprint, and a search for
// a macro part, which only macro-enabled Office files contain.
export async function scanFile(file: string): Promise<{ sha256: string; size: number; hasMacro: boolean }> {
    const hash = createHash('sha256')
    const marker = Buffer.from('vbaProject.bin', 'latin1')
    let tail: Buffer = Buffer.alloc(0)
    let size = 0
    let hasMacro = false
    for await (const chunk of fs.createReadStream(file)) {
        const buf = chunk as Buffer
        hash.update(buf)
        size += buf.length
        if (!hasMacro) {
            const window = Buffer.concat([tail, buf])
            if (window.indexOf(marker) !== -1) hasMacro = true
            tail = Buffer.from(window.subarray(Math.max(0, window.length - (marker.length - 1))))
        }
    }
    return { sha256: hash.digest('hex'), size, hasMacro }
}

export const safeName = (name: string) =>
    path.basename(name).replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 120) || 'file'

// Turns a stored relative path into a full path, and refuses anything outside the research folder.
export function resolveInside(relative: string): string | null {
    const full = path.resolve(RESEARCH_DIR, relative)
    return full.startsWith(RESEARCH_DIR + path.sep) ? full : null
}