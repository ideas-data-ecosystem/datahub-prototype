import type { CatalogEntry, Production } from './production'

export const applicant = { id: 'external-nara', name: 'Nara Pratama' }
export const requestStatuses = ['Diajukan', 'Dalam review', 'Disetujui', 'Ditolak'] as const
export const grantStatuses = ['Menunggu aktivasi', 'Aktif', 'Berakhir'] as const
export const restrictedPolicy = { access: 'Terbatas', condition: 'Akses diberikan setelah persetujuan wali data dan aktivasi grant.', days: 30 }
export const accessPolicies = [
  { access: 'Terbuka', condition: 'CSV sintetis tersedia setelah entri terbit.' },
  restrictedPolicy,
]

export type AccessRequest = {
  id: string
  entryId: string
  applicantId: string
  applicantName: string
  purpose: string
  details: string
  status: typeof requestStatuses[number]
  submittedAt: string
  reviewedAt?: string
  decidedAt?: string
  reason?: string
}

export type AccessGrant = {
  id: string
  requestId: string
  status: 'Menunggu aktivasi' | 'Aktif'
  createdAt: string
  activatedAt?: string
  expiresAt?: string
}

export type AccessAction =
  | { kind: 'request'; entryId: string; purpose: string; details: string }
  | { kind: 'start'; requestId: string }
  | { kind: 'approve' | 'reject'; requestId: string; reason: string }
  | { kind: 'activate'; grantId: string }

function validText(value: unknown, limit: number): value is string {
  return typeof value === 'string' && Boolean(value.trim()) && value.length <= limit
}

function validDate(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function restricted(entry: CatalogEntry | undefined) {
  return entry?.status === 'Terbit' && entry.metadata.access === 'Terbatas'
}

export function requestFor(state: Production, entryId: string, applicantId = applicant.id) {
  return Object.values(state.requests).find(item => item.entryId === entryId && item.applicantId === applicantId)
}

export function grantFor(state: Production, requestId: string): AccessGrant | undefined {
  return state.grants['GRANT-' + requestId]
}

export function grantStatus(grant: AccessGrant, now = Date.now()): typeof grantStatuses[number] {
  return grant.status === 'Aktif' && (!grant.expiresAt || Date.parse(grant.expiresAt) <= now) ? 'Berakhir' : grant.status
}

export function hasActiveGrant(state: Production, entryId: string, applicantId: string, now = Date.now()) {
  const request = requestFor(state, entryId, applicantId)
  const grant = request?.status === 'Disetujui' && grantFor(state, request.id)
  return Boolean(grant && grant.requestId === request.id && grant.activatedAt &&
    Date.parse(grant.activatedAt) <= now && grantStatus(grant, now) === 'Aktif')
}

export function readAccess(raw: Partial<Production> | null, catalog: Production['catalog']) {
  const requests = Object.fromEntries(Object.entries(raw?.requests ?? {}).filter(([id, request]) =>
    request?.id === id && restricted(catalog[request.entryId]) &&
    validText(request.applicantId, 80) && validText(request.applicantName, 100) &&
    id === 'REQ-' + request.applicantId + '-' + request.entryId &&
    validText(request.purpose, 140) && validText(request.details, 600) &&
    requestStatuses.includes(request.status) && validDate(request.submittedAt) &&
    (request.status === 'Diajukan' || validDate(request.reviewedAt)) &&
    ((request.status !== 'Disetujui' && request.status !== 'Ditolak') ||
      (validDate(request.decidedAt) && validText(request.reason, 500))),
  ))
  const grants = Object.fromEntries(Object.entries(raw?.grants ?? {}).filter(([id, grant]) =>
    grant?.id === id && id === 'GRANT-' + grant.requestId && requests[grant.requestId]?.status === 'Disetujui' &&
    validDate(grant.createdAt) && (grant.status === 'Menunggu aktivasi' || (grant.status === 'Aktif' &&
      validDate(grant.activatedAt) && validDate(grant.expiresAt) && Date.parse(grant.expiresAt) > Date.parse(grant.activatedAt))),
  ))
  return { requests, grants }
}

export function applyAccessAction(state: Production, action: AccessAction): { state: Production; requestId: string } | string {
  const now = new Date().toISOString()
  if (action.kind === 'request') {
    if (!restricted(state.catalog[action.entryId])) return 'Pilih dataset terbatas yang telah terbit.'
    if (!validText(action.purpose, 140) || !validText(action.details, 600)) return 'Isi tujuan penggunaan dan uraian kebutuhan.'
    if (requestFor(state, action.entryId)) return 'Permohonan untuk dataset ini sudah tercatat.'
    const id = 'REQ-' + applicant.id + '-' + action.entryId
    const request: AccessRequest = {
      id, entryId: action.entryId, applicantId: applicant.id, applicantName: applicant.name,
      purpose: action.purpose.trim(), details: action.details.trim(), status: 'Diajukan', submittedAt: now,
    }
    return { state: { ...state, requests: { ...state.requests, [id]: request } }, requestId: id }
  }

  if (action.kind === 'activate') {
    const grant = state.grants[action.grantId]
    const request = grant && state.requests[grant.requestId]
    if (grant?.status !== 'Menunggu aktivasi' || request?.status !== 'Disetujui' || !restricted(state.catalog[request.entryId])) {
      return 'Hanya grant tertunda untuk permohonan yang disetujui yang dapat diaktifkan.'
    }
    const expiresAt = new Date(Date.parse(now) + restrictedPolicy.days * 86_400_000).toISOString()
    const active: AccessGrant = { ...grant, status: 'Aktif', activatedAt: now, expiresAt }
    return { state: { ...state, grants: { ...state.grants, [grant.id]: active } }, requestId: request.id }
  }

  const request = state.requests[action.requestId]
  if (!request || !restricted(state.catalog[request.entryId])) return 'Permohonan tidak ditemukan.'
  if (action.kind === 'start') {
    if (request.status !== 'Diajukan') return 'Review hanya dapat dimulai dari permohonan yang baru diajukan.'
    const reviewing: AccessRequest = { ...request, status: 'Dalam review', reviewedAt: now }
    return { state: { ...state, requests: { ...state.requests, [request.id]: reviewing } }, requestId: request.id }
  }

  if (request.status !== 'Dalam review' || !validText(action.reason, 500)) return 'Mulai review dan isi alasan sebelum menyimpan keputusan.'
  const approved = action.kind === 'approve'
  const decided: AccessRequest = { ...request, status: approved ? 'Disetujui' : 'Ditolak', reason: action.reason.trim(), decidedAt: now }
  const grant: AccessGrant = { id: 'GRANT-' + request.id, requestId: request.id, status: 'Menunggu aktivasi', createdAt: now }
  return {
    state: { ...state, requests: { ...state.requests, [request.id]: decided }, grants: approved ? { ...state.grants, [grant.id]: grant } : state.grants },
    requestId: request.id,
  }
}
