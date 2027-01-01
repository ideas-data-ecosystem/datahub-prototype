import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { CsvPreview } from './CsvPreview'
import { Feedback, Filter, FindingList } from './DatasetPages'
import type { Dataset } from './datasets'
import { datasetSubmissions, displayDate, severities, submissionFindings, validFinding, versionNumber, type FindingInput, type Production } from './production'
import { detailPath, inspectPath, queuePath, submitPath } from './routes'

export type InspectAction =
  | { kind: 'start'; submissionId: string }
  | { kind: 'correct'; submissionId: string; notes: string; findings: FindingInput[] }
  | { kind: 'complete'; submissionId: string; notes: string; checksPassed: boolean }

const queueStatuses = ['Diajukan', 'Diajukan ulang', 'Dalam pemeriksaan']
const titles = { queue: 'Antrean Pemeriksaan', tasks: 'Tugas Saya', findings: 'Temuan Pemeriksaan', history: 'Riwayat Pemeriksaan' }

function inspectionLink(datasetId: string, submissionId: string) {
  return inspectPath + '/' + datasetId + '?' + new URLSearchParams({ submission: submissionId })
}

export function InspectionIndex({ kind, datasets, state }: {
  kind: keyof typeof titles
  datasets: Dataset[]
  state: Production
}) {
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const options = kind === 'findings' ? [...severities] : kind === 'queue' ? queueStatuses
    : ['Temuan diterbitkan', 'Selesai']
  const list = datasets.flatMap(dataset => {
    const submissions = datasetSubmissions(state, dataset.id)
    return submissions.flatMap((submission, index) => {
      const inspection = state.inspections[submission.id]
      const findings = submissionFindings(state, submission.id)
      const open = index === 0
      const awaiting = open && inspection?.status === 'Temuan diterbitkan'
      const title = dataset.name
      const version = 'v' + versionNumber(state, submission)
      const link = inspectionLink(dataset.id, submission.id)
      const base = { id: submission.id, title, unit: dataset.unit, version, link }
      if (kind === 'findings') return findings.filter(finding => filter === 'all' || filter === finding.severity)
        .map(finding => ({ ...base, id: finding.id, status: awaiting ? 'Menunggu perbaikan' : 'Perbaikan diajukan', description: finding.title + ' · ' + finding.severity, action: 'Lihat pemeriksaan' }))
      if (kind === 'tasks' && awaiting) return [{ ...base, status: 'Perlu perbaikan', description: findings.map(finding => finding.title).join(', '),
        link: submitPath + '/' + dataset.id, action: 'Buka perbaikan' }]
      if (kind === 'queue' && open && queueStatuses.includes(dataset.status) && (filter === 'all' || filter === dataset.status)) {
        return [{ ...base, status: dataset.status, description: displayDate(submission.submittedAt), action: 'Buka pemeriksaan' }]
      }
      if (kind === 'history' && inspection?.decidedAt && (filter === 'all' || filter === inspection.status)) {
        return [{ ...base, status: inspection.status, description: inspection.notes, action: 'Lihat hasil' }]
      }
      return []
    })
  }).filter(row => kind !== 'tasks' || [row.title, row.description].some(value => value.toLowerCase().includes(query.trim().toLowerCase())))

  return <>
    <div className="page-heading"><div><h1>{titles[kind]}</h1><p>{kind === 'tasks' ? 'Perbaikan dataset yang menunggu tindak lanjut.' : 'Pemeriksaan dataset sintetis berdasarkan versi penyampaian.'}</p></div></div>
    <Card><CardContent className="detail-panel">
      {kind === 'tasks'
        ? <Input aria-label="Cari tugas perbaikan" placeholder="Cari dataset atau temuan" className="max-w-sm" value={query} onChange={event => setQuery(event.target.value)} />
        : <Filter label={kind === 'findings' ? 'Filter tingkat' : 'Filter status pemeriksaan'} all="Semua" options={options} value={filter} set={setFilter} />}
      {list.length ? <div className="table-scroll" role="region" aria-label={titles[kind] + ' — tabel'} tabIndex={0}>
        <Table className="min-w-[660px]">
          <TableHeader><TableRow>{['Dataset', 'Versi', 'Status', 'Keterangan', 'Tindakan'].map(title => <TableHead key={title}>{title}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{list.map(row => <TableRow key={row.id}>
            <TableCell className="max-w-56 whitespace-normal break-words"><span className="font-semibold">{row.title}</span><small className="row-caption">{row.unit}</small></TableCell>
            <TableCell>{row.version}</TableCell><TableCell>{row.status}</TableCell>
            <TableCell className="max-w-60 whitespace-normal break-words">{row.description}</TableCell>
            <TableCell><Link to={row.link} className="dataset-link">{row.action}</Link></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </div> : <p role="status">Belum ada item yang cocok.</p>}
    </CardContent></Card>
  </>
}

export function InspectionDetail({ datasets, state, inspect }: { datasets: Dataset[]; state: Production; inspect: (action: InspectAction) => string }) {
  const { objectId } = useParams()
  const [search] = useSearchParams()
  const dataset = datasets.find(record => record.id === objectId)
  const submissions = datasetSubmissions(state, objectId ?? '')
  const requested = search.get('submission')
  const index = requested ? submissions.findIndex(item => item.id === requested) : 0
  const submission = submissions[index]
  const version = submission && state.versions[submission.versionId]
  if (!dataset || !submission || !version) return <Feedback title="Penyampaian tidak ditemukan">
    <Button asChild variant="outline"><Link to={queuePath}>Kembali ke antrean</Link></Button>
  </Feedback>

  const inspection = state.inspections[submission.id]
  const findings = submissionFindings(state, submission.id)
  const previous = submissions[index + 1]
  const priorVersion = previous && state.versions[previous.versionId]
  const priorFindings = previous ? submissionFindings(state, previous.id) : []
  const filled = version.rows.reduce((total, row) => total + row.filter(cell => cell.trim()).length, 0)
  const cells = version.rows.length * version.columns.length
  const completion = Math.round(filled / cells * 100)
  return <>
    <div className="breadcrumb"><Link to={queuePath}>Antrean Pemeriksaan</Link> / {dataset.id}</div>
    <div className="page-heading"><div><h1>Pemeriksaan Dataset</h1>
      <p>{dataset.name} · v{versionNumber(state, submission)} · {inspection?.status ?? 'Menunggu pemeriksaan'}</p>
    </div></div>
    <div className="grid gap-4">
      <Card><CardContent className="detail-panel">
        <h2>Profil CSV dan metadata</h2>
        <p>{version.rows.length} baris · {version.columns.length} kolom · {cells - filled} sel kosong</p>
        <p>Skor kelengkapan simulasi: {completion}% ({filled} dari {cells} sel terisi)</p>
        <p><strong>Metadata saat ini:</strong> {dataset.description}</p>
        <p><strong>Standar simulasi:</strong> {dataset.standard || 'Belum dipilih'} · <strong>Sumber:</strong> {dataset.source}</p>
        <p><strong>Catatan produsen:</strong> {submission.notes || 'Tidak ada catatan.'}</p>
        <CsvPreview {...version} />
        {priorVersion && <details>
          <summary className="cursor-pointer font-semibold">Bandingkan versi sebelumnya (v{versionNumber(state, previous)})</summary>
          <CsvPreview {...priorVersion} />
          {priorFindings.length > 0 && <FindingList findings={priorFindings} />}
          <Link className="dataset-link" to={inspectionLink(dataset.id, previous.id)}>Lihat keputusan versi sebelumnya</Link>
        </details>}
      </CardContent></Card>
      {inspection?.decidedAt ? <Card><CardContent className="detail-panel">
        <h2>Keputusan pemeriksaan</h2>
        <p><strong>{inspection.status}</strong> · {displayDate(inspection.decidedAt)}</p>
        <p className="whitespace-pre-wrap break-words">{inspection.notes}</p>
        {findings.length > 0 && <FindingList findings={findings} />}
      </CardContent></Card> : index === 0 && <ReviewDecision key={submission.id} submissionId={submission.id} active={Boolean(inspection)} inspect={inspect} />}
    </div>
    <Link className="dataset-link mt-4 inline-block" to={detailPath + '/' + dataset.id + '?tab=history'}>Riwayat dataset</Link>
  </>
}

const blankFinding: FindingInput = { title: '', description: '', severity: 'Sedang' }

function ReviewDecision({ active, submissionId, inspect }: { active: boolean; submissionId: string; inspect: (action: InspectAction) => string }) {
  const [findings, setFindings] = useState([blankFinding])
  const [metadata, setMetadata] = useState(false)
  const [standard, setStandard] = useState(false)
  const [decision, setDecision] = useState('Selesaikan pemeriksaan')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const correction = decision === 'Minta perbaikan'
  const checksPassed = metadata && standard
  const ready = Boolean(notes.trim()) && (correction ? findings.every(validFinding) : checksPassed)

  function editFinding(index: number, change: Partial<FindingInput>) {
    setFindings(current => current.map((finding, position) => position === index ? { ...finding, ...change } : finding))
  }

  return <Card><CardContent className="detail-panel">
    <h2>Tinjauan dan keputusan</h2>
    {active ? <div className="metadata-form">
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Pemeriksaan manual</legend>
        <label className="flex! items-center gap-2"><input type="checkbox" checked={metadata} onChange={event => setMetadata(event.target.checked)} /> Metadata telah diperiksa</label>
        <label className="flex! items-center gap-2"><input type="checkbox" checked={standard} onChange={event => setStandard(event.target.checked)} /> Standar telah diperiksa</label>
      </fieldset>
      <div><p>Keputusan</p><Filter label="Keputusan" options={['Selesaikan pemeriksaan', 'Minta perbaikan']} value={decision} set={setDecision} /></div>
      <label>Catatan keputusan<Textarea value={notes} maxLength={500} onChange={event => setNotes(event.target.value)} /></label>
      {correction && <>
        {findings.map((finding, index) => <fieldset key={index} className="grid w-full gap-2 rounded-md border border-border p-3">
          <legend className="px-1 font-semibold">Temuan {index + 1}</legend>
          <label>Judul temuan<Input value={finding.title} maxLength={120} onChange={event => editFinding(index, { title: event.target.value })} /></label>
          <label>Uraian perbaikan<Textarea value={finding.description} maxLength={500} onChange={event => editFinding(index, { description: event.target.value })} /></label>
          <Filter label={'Tingkat temuan ' + (index + 1)} options={[...severities]} value={finding.severity}
            set={severity => editFinding(index, { severity: severity as FindingInput['severity'] })} />
        </fieldset>)}
        <div className="flex! flex-wrap gap-2">
          <Button variant="outline" disabled={findings.length >= 10} onClick={() => setFindings([...findings, blankFinding])}>Tambah temuan</Button>
          {findings.length > 1 && <Button variant="ghost" onClick={() => setFindings(findings.slice(0, -1))}>Hapus temuan terakhir</Button>}
        </div>
      </>}
      <div><AlertDialog>
        <AlertDialogTrigger asChild><Button disabled={!ready}>{decision}</Button></AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Simpan keputusan pemeriksaan?</AlertDialogTitle>
            <AlertDialogDescription>{correction ? 'Temuan akan muncul sebagai tugas perbaikan produsen.' : 'Versi ini akan ditandai sebagai selesai diperiksa.'}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (!ready) return
              setError(inspect(correction ? { kind: 'correct', submissionId, notes: notes.trim(), findings } :
                { kind: 'complete', submissionId, notes: notes.trim(), checksPassed }))
            }}>Konfirmasi keputusan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog></div>
    </div> : <div><Button onClick={() => setError(inspect({ kind: 'start', submissionId }))}>Mulai pemeriksaan</Button></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </CardContent></Card>
}
