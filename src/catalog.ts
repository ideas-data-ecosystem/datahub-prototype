import type { Csv } from './csv'
import type { Dataset } from './datasets'
import { hasActiveGrant } from './access'
import { datasetSubmissions, validCatalogMetadata, type CatalogEntry, type CatalogMetadata, type Production } from './production'

export function catalogMetadata(dataset: Dataset): CatalogMetadata {
  const { name, description, category, unit, source, standard, access } = dataset
  return { name, description, category, unit, source, standard, access }
}

export function eligibleSubmission(state: Production, dataset: Dataset) {
  const submission = datasetSubmissions(state, dataset.id)[0]
  if (submission && state.inspections[submission.id]?.status === 'Selesai' &&
    !state.catalog['CAT-' + dataset.id] && validCatalogMetadata(catalogMetadata(dataset))) return submission
}

export type PublicEntry = {
  id: string
  metadata: CatalogMetadata
  publishedAt: string
}

export function publicEntries(state: Production): PublicEntry[] {
  return Object.values(state.catalog).flatMap(entry => entry.status === 'Terbit' && entry.publishedAt
    ? [{ id: entry.id, metadata: entry.metadata, publishedAt: entry.publishedAt }] : [])
    .sort((first, second) => second.publishedAt.localeCompare(first.publishedAt))
}

export function publicCsv(state: Production, entry: PublicEntry, applicantId: string): Csv | undefined {
  const record: CatalogEntry | undefined = state.catalog[entry.id]
  if (record?.status !== 'Terbit' || (record.metadata.access !== 'Terbuka' && !hasActiveGrant(state, record.id, applicantId))) return
  const submission = state.submissions[record.submissionId]
  const version = submission && state.versions[submission.versionId]
  if (version) return { columns: version.columns, rows: version.rows }
}

export function downloadCsv(data: Csv) {
  return [data.columns, ...data.rows].map(row => row.map(cell => {
    // Keep formula-like text inert when the synthetic CSV is opened in a spreadsheet.
    const text = /^(?:\s*[=+\-@＝＋－＠]|[\t\r\n])/.test(cell) ? "'" + cell : cell
    return '"' + text.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
}
