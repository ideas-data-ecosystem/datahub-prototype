import { useState } from 'react'
import { HashRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { DatasetDetail, DatasetList, Feedback } from './DatasetPages'
import { RegisterDataset, SubmitDataset, type Upload } from './ProductionPages'
import { InspectionDetail, InspectionIndex, type InspectAction } from './InspectionPages'
import { CatalogAdmin, CatalogEntryPage, type CatalogAction } from './CatalogManagement'
import { PublicCatalog, PublicDataset, PublicHome } from './PublicCatalog'
import { PublicRequests, PublicRequestStatus } from './PublicAccess'
import { AccessPolicy, AccessQueue, AccessReview, ActiveAccess } from './AccessManagement'
import { applyAccessAction, type AccessAction } from './access'
import { catalogMetadata, eligibleSubmission, publicEntries } from './catalog'
import { Workspace } from './Workspace'
import type { Metadata } from './datasets'
import { datasetRecords, datasetSubmissions, emptyProduction, productionKey, readProduction, validCatalogMetadata, validDraft, validFinding, validMetadata, versionNumber, type CatalogEntry, type Draft } from './production'
import { accessPolicyPath, accessQueuePath, accessReviewPath, activeAccessPath, catalogAdminPath, catalogDetailPath, catalogReviewPath, detailPath, findingsPath, inspectPath, inspectionHistoryPath, listPath, publicCatalogPath, publicDatasetPath, publicHomePath, publicRequestPath, publicStatusPath, queuePath, registerPath, submitPath, tasksPath, workspaces } from './routes'

const deferredPages = [
  ...workspaces.flatMap(workspace => workspace.groups.flatMap(group =>
    group.links.map(([title, route]) => [workspace.base + '/' + route, title]),
  )).filter(([path]) => ![listPath, tasksPath, queuePath, findingsPath, inspectionHistoryPath, catalogAdminPath, publicHomePath, publicCatalogPath,
    publicRequestPath, accessQueuePath, accessPolicyPath, activeAccessPath].includes(path)),
]

function App() {
  const [state, setState] = useState(readProduction)
  const [resetCount, setResetCount] = useState(0)
  const records = datasetRecords(state)
  const published = publicEntries(state)

  function persist(next: typeof state) {
    try {
      localStorage.setItem(productionKey, JSON.stringify(next))
      setState(next)
      return true
    } catch {
      return false
    }
  }

  function save(id: string, metadata: Metadata) {
    const current = readProduction()
    if (!validMetadata(metadata) || !datasetRecords(current).some(dataset => dataset.id === id)) return false
    return persist({ ...current, edits: { ...current.edits, [id]: metadata } })
  }

  function register(draft: Draft) {
    if (!validDraft(draft)) return
    const current = readProduction()
    const ids = new Set(datasetRecords(current).map(dataset => dataset.id))
    let sequence = 1
    let id = ''
    do {
      id = 'DS-2026-' + String(sequence++).padStart(3, '0')
    } while (ids.has(id))
    const record = { ...draft, id, createdAt: new Date().toISOString() }
    if (persist({ ...current, drafts: { ...current.drafts, [id]: record } })) return id
  }

  function submit(id: string, upload: Upload, notes: string, correctionId?: string) {
    const current = readProduction()
    const dataset = datasetRecords(current).find(record => record.id === id)
    const previous = datasetSubmissions(current, id)[0]
    if (!dataset || (correctionId
      ? previous?.id !== correctionId || current.inspections[correctionId]?.status !== 'Temuan diterbitkan' || !notes.trim()
      : previous || dataset.status !== 'Draf')) return 'Status dataset berubah atau catatan perbaikan belum diisi.'
    if (!dataset.standard || !validMetadata(dataset) || !dataset.source.trim()) return 'Lengkapi metadata dan standar sebelum menyampaikan dataset.'
    const submittedAt = new Date().toISOString()
    const number = previous ? versionNumber(current, previous) + 1 : 1
    const versionId = id + '-v' + number
    const submissionId = 'SUB-' + id + (number === 1 ? '' : '-v' + number)
    const version = { ...upload, id: versionId, number, datasetId: id, createdAt: submittedAt }
    const saved = persist({
      ...current,
      versions: { ...current.versions, [versionId]: version },
      submissions: { ...current.submissions, [submissionId]: { id: submissionId, datasetId: id, versionId, notes, submittedAt } },
    })
    return saved ? '' : 'Penyampaian gagal disimpan di browser. Coba lagi.'
  }

  function inspect(action: InspectAction) {
    const current = readProduction()
    const submission = current.submissions[action.submissionId]
    if (!submission || datasetSubmissions(current, submission.datasetId)[0]?.id !== submission.id) return 'Penyampaian ini bukan versi terbaru.'
    const previous = current.inspections[submission.id]
    const now = new Date().toISOString()
    if (action.kind === 'start') {
      if (previous) return 'Pemeriksaan sudah dimulai.'
      const saved = persist({ ...current, inspections: { ...current.inspections,
        [submission.id]: { submissionId: submission.id, status: 'Dalam pemeriksaan', startedAt: now, notes: '' },
      } })
      return saved ? '' : 'Pemeriksaan gagal disimpan di browser.'
    }
    if (previous?.status !== 'Dalam pemeriksaan') return 'Keputusan hanya dapat disimpan selama pemeriksaan berlangsung.'
    if (!action.notes.trim() || action.notes.length > 500) return 'Isi catatan keputusan.'
    const findings = action.kind === 'correct' ? action.findings : []
    if (action.kind === 'correct' && (!findings.length || findings.length > 10 || !findings.every(validFinding))) return 'Isi judul, tingkat, dan uraian untuk setiap temuan.'
    if (action.kind === 'complete' && !action.checksPassed) return 'Tinjau metadata dan standar sebelum menyelesaikan pemeriksaan.'
    const issued = Object.fromEntries(findings.map((finding, index) => {
      const id = submission.id + '-F' + (index + 1)
      return [id, { ...finding, id, submissionId: submission.id }]
    }))
    const saved = persist({
      ...current,
      inspections: { ...current.inspections, [submission.id]: {
        ...previous, status: action.kind === 'correct' ? 'Temuan diterbitkan' : 'Selesai', decidedAt: now, notes: action.notes,
      } },
      findings: { ...current.findings, ...issued },
    })
    return saved ? '' : 'Keputusan gagal disimpan di browser.'
  }

  function reset() {
    if (!persist(emptyProduction)) return false
    setResetCount(count => count + 1)
    return true
  }

  function changeCatalog(action: CatalogAction) {
    const current = readProduction()
    const now = new Date().toISOString()
    let entry: CatalogEntry
    if (action.kind === 'create') {
      const dataset = datasetRecords(current).find(record => record.id === action.datasetId)
      const submission = dataset && eligibleSubmission(current, dataset)
      if (!dataset || !submission) return 'Dataset harus selesai diperiksa dan belum memiliki entri.'
      entry = {
        id: 'CAT-' + dataset.id, datasetId: dataset.id, submissionId: submission.id,
        metadata: catalogMetadata(dataset), status: 'Draf', createdAt: now,
      }
    } else {
      const existing = current.catalog[action.entryId]
      if (!existing || datasetSubmissions(current, existing.datasetId)[0]?.id !== existing.submissionId ||
        current.inspections[existing.submissionId]?.status !== 'Selesai' ||
        !validCatalogMetadata(existing.metadata)) return 'Entri memerlukan metadata lengkap dan versi terbaru yang telah selesai diperiksa.'
      if (action.kind === 'review') {
        if (existing.status !== 'Draf') return 'Review hanya dapat dimulai dari draf.'
        entry = { ...existing, status: 'Dalam review', reviewedAt: now }
      } else {
        if (existing.status !== 'Dalam review' || !action.checksPassed) return 'Selesaikan daftar periksa sebelum menerbitkan entri.'
        entry = { ...existing, status: 'Terbit', publishedAt: now }
      }
    }
    return persist({ ...current, catalog: { ...current.catalog, [entry.id]: entry } }) ? '' : 'Perubahan entri gagal disimpan di browser.'
  }

  function changeAccess(action: AccessAction) {
    const result = applyAccessAction(readProduction(), action)
    if (typeof result === 'string') return result
    return persist(result.state) ? { requestId: result.requestId } : 'Perubahan akses gagal disimpan di browser.'
  }

  return <HashRouter>
    <Workspace reset={reset}>
      <Routes>
        <Route path="/" element={<Navigate replace to={listPath} />} />
        <Route path={listPath} element={<DatasetList datasets={records} />} />
        <Route path={detailPath + '/:objectId'} element={<DatasetDetail key={resetCount} datasets={records} save={save} state={state} />} />
        <Route path={registerPath} element={<RegisterDataset key={resetCount} register={register} />} />
        <Route path={submitPath + '/:objectId'} element={<SubmitDataset key={resetCount} datasets={records} state={state} submit={submit} />} />
        <Route path={tasksPath} element={<InspectionIndex key="tasks" kind="tasks" datasets={records} state={state} />} />
        <Route path={queuePath} element={<InspectionIndex key="queue" kind="queue" datasets={records} state={state} />} />
        <Route path={findingsPath} element={<InspectionIndex key="findings" kind="findings" datasets={records} state={state} />} />
        <Route path={inspectionHistoryPath} element={<InspectionIndex key="history" kind="history" datasets={records} state={state} />} />
        <Route path={inspectPath + '/:objectId'} element={<InspectionDetail datasets={records} state={state} inspect={inspect} />} />
        <Route path={catalogAdminPath} element={<CatalogAdmin datasets={records} state={state} change={changeCatalog} />} />
        <Route path={catalogDetailPath + '/:objectId'} element={<CatalogEntryPage state={state} change={changeCatalog} />} />
        <Route path={catalogReviewPath + '/:objectId'} element={<CatalogEntryPage state={state} review change={changeCatalog} />} />
        <Route path={publicHomePath} element={<PublicHome entries={published} />} />
        <Route path={publicCatalogPath} element={<PublicCatalog entries={published} />} />
        <Route path={publicDatasetPath + '/:objectId'} element={<PublicDataset entries={published} state={state} />} />
        <Route path={publicRequestPath} element={<PublicRequests key={resetCount} entries={published} state={state} change={changeAccess} />} />
        <Route path={publicStatusPath + '/:requestId'} element={<PublicRequestStatus entries={published} state={state} />} />
        <Route path={accessQueuePath} element={<AccessQueue state={state} />} />
        <Route path={accessReviewPath + '/:objectId'} element={<AccessReview state={state} change={changeAccess} />} />
        <Route path={activeAccessPath} element={<ActiveAccess state={state} change={changeAccess} />} />
        <Route path={accessPolicyPath} element={<AccessPolicy />} />
        {deferredPages.map(([path, title]) => <Route key={path} path={path} element={
          <><div className="page-heading"><h1>{title}</h1></div><Feedback title="Belum diimplementasikan"><p>Halaman ini tersedia pada batch prototipe berikutnya.</p></Feedback></>
        } />)}
        <Route path="*" element={<Feedback title="Halaman tidak ditemukan"><Button asChild><Link to={listPath}>Buka Daftar Dataset</Link></Button></Feedback>} />
      </Routes>
    </Workspace>
  </HashRouter>
}

export default App
