// A careful reader for CSV files (datasets). Nothing here touches the database, so it can be tested alone.

export const MAX_ROWS = 5000
export const MAX_COLUMNS = 30
export const MAX_CELL = 500

export type Dataset = { columns: string[]; rows: string[][]; numeric: boolean[]; delimiter: ',' | ';' | '\t' }
export type CsvResult = { ok: true; data: Dataset } | { ok: false; message: string }

// Reads one table of cells. Handles "quoted, cells", doubled quotes "", and new lines inside quotes.
function readCells(text: string, delimiter: string): string[][] {
    const rows: string[][] = []
    let row: string[] = []
    let cell = ''
    let quoted = false

    for (let i = 0; i < text.length; i++) {
        const c = text[i]
        if (quoted) {
            if (c === '"') {
                if (text[i + 1] === '"') {
                    cell += '"'
                    i++
                } else quoted = false
            } else cell += c
        } else if (c === '"' && cell === '') {
            quoted = true
        } else if (c === delimiter) {
            row.push(cell)
            cell = ''
        } else if (c === '\n' || c === '\r') {
            if (c === '\r' && text[i + 1] === '\n') i++
            row.push(cell)
            cell = ''
            rows.push(row)
            row = []
        } else cell += c
    }
    if (cell !== '' || row.length > 0) {
        row.push(cell)
        rows.push(row)
    }
    return rows.filter((r) => r.some((x) => x.trim() !== '')) // drop empty lines
}

// Excel in some countries saves with ; or a tab instead of a comma. The first line tells which one.
function detectDelimiter(firstLine: string): ',' | ';' | '\t' {
    const count = (d: string) => firstLine.split(d).length - 1
    const options: (',' | ';' | '\t')[] = [',', ';', '\t']
    return options.reduce((best, d) => (count(d) > count(best) ? d : best), ',')
}

const toNumber = (v: string) => {
    const t = v.trim().replace(/[,\s]/g, '')
    return t !== '' && Number.isFinite(Number(t)) ? Number(t) : null
}

export function parseCsv(buffer: Buffer): CsvResult {
    if (buffer.length === 0) return { ok: false, message: 'The file is empty.' }
    // a PDF or a Word/Excel file is not a CSV, and the message should say so plainly
    if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return { ok: false, message: 'This is a PDF, not a CSV dataset. Hand in a PDF as research or as a report.' }
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
        return { ok: false, message: 'This is a Word or Excel file, not a CSV. In Excel, choose Save as, then "CSV UTF-8".' }
    }
    if (buffer.includes(0)) return { ok: false, message: 'This is not a CSV (text) file. In Excel, choose Save as, then "CSV UTF-8".' }

    let text: string
    try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(buffer)
    } catch {
        return { ok: false, message: 'The file is not saved as UTF-8. In Excel, choose Save as, then "CSV UTF-8".' }
    }
    text = text.replace(/^\uFEFF/, '') // the marker Excel puts at the start

    const delimiter = detectDelimiter(text.split(/\r?\n/, 1)[0] ?? '')
    const table = readCells(text, delimiter)
    if (table.length < 2) return { ok: false, message: 'A dataset needs a first line with the column names, and at least one line of data.' }

    const columns = table[0].map((c) => c.trim())
    if (columns.length > MAX_COLUMNS) return { ok: false, message: `The dataset has ${columns.length} columns. The most allowed is ${MAX_COLUMNS}.` }
    if (columns.some((c) => c === '')) return { ok: false, message: 'Every column needs a name in the first line.' }
    if (new Set(columns.map((c) => c.toLowerCase())).size !== columns.length) return { ok: false, message: 'Two columns have the same name. Give each column its own name.' }

    const rows = table.slice(1)
    if (rows.length > MAX_ROWS) return { ok: false, message: `The dataset has ${rows.length} lines. The most allowed is ${MAX_ROWS}.` }

    // a line with more cells than columns is a sign the file was saved wrongly
    const wide = rows.findIndex((r) => r.length > columns.length)
    if (wide !== -1) return { ok: false, message: `Line ${wide + 2} has more cells than there are columns. Check for a stray comma.` }

    const clean = rows.map((r) => columns.map((_, i) => (r[i] ?? '').trim().slice(0, MAX_CELL)))

    // a column is numeric when almost all of its filled cells are numbers
    const numeric = columns.map((_, i) => {
        const filled = clean.map((r) => r[i]).filter((v) => v !== '')
        return filled.length > 0 && filled.filter((v) => toNumber(v) !== null).length / filled.length >= 0.8
    })

    return { ok: true, data: { columns, rows: clean, numeric, delimiter } }
}
