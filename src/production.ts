import { categories, datasets, readEdits, standards, units, type Dataset, type Metadata } from './datasets'
import type { Csv } from './csv'
import { readAccess, type AccessGrant, type AccessRequest } from './access'

export type Draft = Pick<Dataset, 'name' | 'description' | 'category' | 'unit' | 'source' | 'access'>
export type DataVersion = Csv & { id: string; datasetId: string; fileName: string; createdAt: string; number?: number }
export type Submission = { id: string; datasetId: string; versionId: string; notes: string; submittedAt: string }
export const catalogStatuses = ['Draf', 'Dalam review', 'Terbit'] as const
export type CatalogMetadata = Draft & { standard: string }
export type CatalogEntry = {
  id: string
  datasetId: string
  submissionId: string
  metadata: CatalogMetadata
  status: typeof catalogStatuses[number]
  createdAt: string
  reviewedAt?: string
  publishedAt?: string
}

export const severities = ['Rendah', 'Sedang', 'Tinggi'] as const
export type FindingInput = { title: string; description: string; severity: typeof severities[number] }
export type Finding = FindingInput & { id: string; submissionId: string }
export type Inspection = {
  submissionId: string
  status: 'Dalam pemeriksaan' | 'Temuan diterbitkan' | 'Selesai'
  startedAt: string
  decidedAt?: string
  notes: string
}

export type Production = {
  drafts: Record<string, Draft & { id: string; createdAt: string }>
  edits: Record<string, Metadata>
  versions: Record<string, DataVersion>
  submissions: Record<string, Submission>
  inspections: Record<string, Inspection>
  findings: Record<string, Finding>
  catalog: Record<string, CatalogEntry>
  requests: Record<string, AccessRequest>
  grants: Record<string, AccessGrant>
}

export const productionKey = 'datahub.production.v1'
export const emptyProduction: Production = { drafts: {}, edits: {}, versions: {}, submissions: {}, inspections: {}, findings: {}, catalog: {}, requests: {}, grants: {} }

export function validMetadata(value: Metadata) {
  return typeof value?.name === 'string' && Boolean(value.name.trim()) && value.name.length <= 140 &&
    typeof value.description === 'string' && Boolean(value.description.trim()) && value.description.length <= 600 &&
    categories.includes(value.category) &&
    (value.standard === undefined || value.standard === '' || standards.includes(value.standard))
}

export function validDraft(draft: Draft) {
  return validMetadata(draft) && units.includes(draft.unit) && ['Terbuka', 'Terbatas'].includes(draft.access) &&
    typeof draft.source === 'string' && Boolean(draft.source.trim()) && draft.source.length <= 140
}

export function validCatalogMetadata(metadata: CatalogMetadata) {
  return validDraft(metadata) && standards.includes(metadata.standard)
}

function timestamp(value: string) {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

export function readProduction(): Production {
  try {
    const stored = localStorage.getItem(productionKey)
    if (stored === null) return { ...emptyProduction, edits: readEdits() }
    const raw = JSON.parse(stored) as Production
    const drafts = Object.fromEntries(Object.entries(raw?.drafts ?? {}).filter(([id, draft]) =>
      /^DS-\d{4}-\d{3,}$/.test(id) && !datasets.some(seed => seed.id === id) &&
      draft?.id === id && validDraft(draft) && timestamp(draft.createdAt),
    ))
    const known = new Set([...datasets.map(dataset => dataset.id), ...Object.keys(drafts)])
    const edits = Object.fromEntries(Object.entries(raw?.edits ?? {}).filter(([id, edit]) => known.has(id) && validMetadata(edit)))
    const versions = Object.fromEntries(Object.entries(raw?.versions ?? {}).filter(([id, version]) =>
      version?.id === id && known.has(version.datasetId) && typeof version.fileName === 'string' && timestamp(version.createdAt) &&
      Array.isArray(version.columns) && version.columns.length > 0 && version.columns.length <= 20 &&
      version.columns.every(cell => typeof cell === 'string') &&
      Array.isArray(version.rows) && version.rows.length > 0 && version.rows.length <= 200 &&
      version.rows.every(row => Array.isArray(row) && row.length === version.columns.length && row.every(cell => typeof cell === 'string')),
    ))
    const submissions = Object.fromEntries(Object.entries(raw?.submissions ?? {}).flatMap(([key, submission]) =>
      submission && known.has(submission.datasetId) && versions[submission.versionId]?.datasetId === submission.datasetId &&
      typeof submission.id === 'string' && (key === submission.id || key === submission.datasetId) &&
      typeof submission.notes === 'string' && timestamp(submission.submittedAt)
        ? [[submission.id, submission] as const] : [],
    ))
    const inspections = Object.fromEntries(Object.entries(raw?.inspections ?? {}).filter(([id, inspection]) =>
      inspection?.submissionId === id && Object.hasOwn(submissions, id) && timestamp(inspection.startedAt) &&
      typeof inspection.notes === 'string' &&
      (inspection.status === 'Dalam pemeriksaan' ||
        (['Temuan diterbitkan', 'Selesai'].includes(inspection.status) && Boolean(inspection.decidedAt && timestamp(inspection.decidedAt)))),
    ))
    const findings = Object.fromEntries(Object.entries(raw?.findings ?? {}).filter(([id, finding]) =>
      finding?.id === id && inspections[finding.submissionId]?.status === 'Temuan diterbitkan' && validFinding(finding),
    ))
    const catalog = Object.fromEntries(Object.entries(raw?.catalog ?? {}).filter(([id, entry]) =>
      entry?.id === id && id === 'CAT-' + entry.datasetId && known.has(entry.datasetId) &&
      submissions[entry.submissionId]?.datasetId === entry.datasetId &&
      inspections[entry.submissionId]?.status === 'Selesai' &&
      validCatalogMetadata(entry.metadata) && catalogStatuses.includes(entry.status) && timestamp(entry.createdAt) &&
      (entry.status === 'Draf' || Boolean(entry.reviewedAt && timestamp(entry.reviewedAt))) &&
      (entry.status !== 'Terbit' || Boolean(entry.publishedAt && timestamp(entry.publishedAt))),
    ))
    return { drafts, edits, versions, submissions, inspections, findings, catalog, ...readAccess(raw, catalog) }
  } catch {
    return emptyProduction
  }
}

export function displayDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'long' }).format(new Date(value))
}

export function datasetRecords(state: Production): Dataset[] {
  const drafts = Object.values(state.drafts).map(draft => ({
    ...draft, status: 'Draf', version: '', standard: '', date: displayDate(draft.createdAt),
  }))
  return [...datasets, ...drafts].map(dataset => {
    const submission = datasetSubmissions(state, dataset.id)[0]
    const inspection = submission && state.inspections[submission.id]
    const status = inspection?.status === 'Temuan diterbitkan' ? 'Perlu perbaikan'
      : inspection?.status === 'Selesai' ? 'Tinjauan selesai'
      : inspection?.status === 'Dalam pemeriksaan' ? inspection.status
      : submission && versionNumber(state, submission) > 1 ? 'Diajukan ulang' : 'Diajukan'
    return {
      ...dataset,
      ...state.edits[dataset.id],
      ...(submission && { status, version: 'v' + versionNumber(state, submission), date: displayDate(inspection?.decidedAt ?? submission.submittedAt) }),
    }
  })
}

export function validFinding(finding: FindingInput) {
  return typeof finding?.title === 'string' && Boolean(finding.title.trim()) && finding.title.length <= 120 &&
    typeof finding.description === 'string' && Boolean(finding.description.trim()) && finding.description.length <= 500 &&
    severities.includes(finding.severity)
}

export function versionNumber(state: Production, submission: Submission) {
  const number = state.versions[submission.versionId]?.number
  return typeof number === 'number' && Number.isSafeInteger(number) && number > 0 ? number : 1
}

export function datasetSubmissions(state: Production, datasetId: string) {
  return Object.values(state.submissions).filter(submission => submission.datasetId === datasetId)
    .sort((first, second) => versionNumber(state, second) - versionNumber(state, first))
}

export function submissionFindings(state: Production, submissionId: string) {
  return Object.values(state.findings).filter(finding => finding.submissionId === submissionId)
}
