import type { Page } from '@playwright/test'

export const openId = 'DS-2026-006'
export const restrictedId = 'DS-2026-007'
export const openName = 'Fasilitas Terbuka Simulasi'
export const restrictedName = 'Layanan Terbatas Simulasi'

export async function seedReviewedData(page: Page, count = 2, publish = false, extraRestricted = false) {
  await page.addInitScript(({ count, publish, openName, restrictedName, extraRestricted }) => {
    const key = 'datahub.production.v1'
    if (localStorage.getItem(key) !== null) return
    const date = '2026-05-26T10:00:00.000Z'
    const state = { drafts: {}, edits: {}, versions: {}, submissions: {}, inspections: {}, catalog: {} }
    for (let index = 0; index < count; index++) {
      const id = 'DS-2026-' + String(index + 6).padStart(3, '0')
      const submissionId = 'SUB-' + id
      const versionId = id + '-v1'
      const restricted = index === 1 || (extraRestricted && index > 1)
      const metadata = {
        name: index === 0 ? openName : index === 1 ? restrictedName : 'Dataset Publik ' + index,
        description: 'Deskripsi publik sintetis.', category: restricted ? 'Pelayanan' : 'Infrastruktur',
        unit: restricted ? 'Unit Pelayanan' : 'Unit Sarana', source: 'Sumber simulasi',
        access: restricted ? 'Terbatas' : 'Terbuka', standard: 'Struktur Tabular Simulasi',
      }
      Object.assign(state.drafts, { [id]: { id, createdAt: date, ...metadata } })
      Object.assign(state.edits, { [id]: { name: metadata.name, description: metadata.description, category: metadata.category, standard: metadata.standard } })
      Object.assign(state.versions, { [versionId]: { id: versionId, datasetId: id, fileName: 'data.csv', createdAt: date, columns: ['kode', 'catatan'], rows: [[restricted ? 'BARIS-TERKUNCI' : 'SIM-OPEN', '=1+1']] } })
      Object.assign(state.submissions, { [submissionId]: { id: submissionId, datasetId: id, versionId, notes: 'CATATAN-INTERNAL-SIMULASI', submittedAt: date } })
      Object.assign(state.inspections, { [submissionId]: { submissionId, status: 'Selesai', startedAt: date, decidedAt: date, notes: 'PEMERIKSAAN-INTERNAL-SIMULASI' } })
      if (publish) {
        const entryId = 'CAT-' + id
        Object.assign(state.catalog, { [entryId]: { id: entryId, datasetId: id, submissionId, metadata, status: 'Terbit', createdAt: date, reviewedAt: date, publishedAt: date } })
      }
    }
    localStorage.setItem(key, JSON.stringify(state))
  }, { count, publish, openName, restrictedName, extraRestricted })
}
