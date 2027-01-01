import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { applicant, grantFor, grantStatus, requestFor, type AccessAction, type AccessGrant, type AccessRequest } from './access'
import type { PublicEntry } from './catalog'
import { Feedback } from './DatasetPages'
import { displayDate, type Production } from './production'
import { publicCatalogPath, publicDatasetPath, publicRequestPath, publicStatusPath } from './routes'

export type ChangeAccess = (action: AccessAction) => { requestId: string } | string

export function RequestTimeline({ request, grant }: { request: AccessRequest; grant?: AccessGrant }) {
  return <ol className="grid list-decimal gap-2 pl-5">
    <li>Diajukan · {displayDate(request.submittedAt)}</li>
    {request.reviewedAt && <li>Review dimulai · {displayDate(request.reviewedAt)}</li>}
    {request.decidedAt && <li>{request.status} · {displayDate(request.decidedAt)}</li>}
    {grant && <li>Grant dibuat · {displayDate(grant.createdAt)}</li>}
    {grant?.activatedAt && <li>Grant diaktifkan · {displayDate(grant.activatedAt)}</li>}
  </ol>
}

export function GrantDetails({ grant }: { grant: AccessGrant }) {
  const status = grantStatus(grant)
  return <>
    <p>Status grant: <strong>{status}</strong></p>
    {status === 'Menunggu aktivasi' && <p>Wali data perlu mengaktifkan grant sebelum baris dataset tersedia.</p>}
    {grant.activatedAt && grant.expiresAt && <p>Masa berlaku: {displayDate(grant.activatedAt)} – {displayDate(grant.expiresAt)}</p>}
  </>
}

export function PublicRequests({ entries, state, change }: { entries: PublicEntry[]; state: Production; change: ChangeAccess }) {
  const [params] = useSearchParams()
  const restricted = entries.filter(entry => entry.metadata.access === 'Terbatas')
  const initial = restricted.find(entry => entry.id === params.get('dataset'))?.id ?? ''
  return <RequestForm key={params.get('dataset') ?? ''} entries={restricted} state={state} change={change} initial={initial} invalid={params.has('dataset') && !initial} />
}

function RequestForm({ entries, state, change, initial, invalid }: { entries: PublicEntry[]; state: Production; change: ChangeAccess; initial: string; invalid: boolean }) {
  const navigate = useNavigate()
  const [entryId, setEntryId] = useState(initial)
  const [error, setError] = useState('')
  const existing = requestFor(state, entryId)
  const requests = Object.values(state.requests).filter(item => item.applicantId === applicant.id).reverse()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const result = change({ kind: 'request', entryId, purpose: String(form.get('purpose')), details: String(form.get('details')) })
    if (typeof result === 'string') setError(result)
    else navigate(publicStatusPath + '/' + result.requestId)
  }

  return <>
    <div className="page-heading"><div><h1>Permohonan Data</h1><p>Ajukan akses untuk dataset terbatas yang sudah terbit.</p></div></div>
    <div className="grid gap-4">
      <Card><CardContent className="detail-panel">
        <h2>Permohonan baru</h2>
        {invalid && <p role="status">Dataset yang ditautkan tidak tersedia untuk permohonan.</p>}
        {entries.length ? <form className="metadata-form" onSubmit={submit}>
          <p>Pemohon: <strong>{applicant.name}</strong> · Persona simulasi</p>
          <div><p>Dataset terbatas</p>
            <Select value={entryId} onValueChange={value => { setEntryId(value); setError('') }}>
              <SelectTrigger aria-label="Dataset terbatas" className="max-w-full"><SelectValue placeholder="Pilih dataset" /></SelectTrigger>
              <SelectContent>{entries.map(entry => <SelectItem value={entry.id} key={entry.id}>{entry.metadata.name} · {entry.id}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {existing ? <p>Permohonan untuk dataset ini sudah tercatat. <Link className="dataset-link" to={publicStatusPath + '/' + existing.id}>Lihat status permohonan</Link></p> : <>
            <label>Tujuan penggunaan<Input name="purpose" required maxLength={140} /></label>
            <label>Uraian kebutuhan<Textarea name="details" required maxLength={600} /></label>
            <div><Button type="submit">Ajukan permohonan</Button></div>
          </>}
          {error && <p role="alert" className="text-destructive">{error}</p>}
        </form> : <p>Belum ada dataset terbatas yang terbit.</p>}
      </CardContent></Card>
      <Card><CardContent className="detail-panel">
        <h2>Permohonan saya</h2>
        {requests.length ? <ul className="grid gap-3">{requests.map(request => <li key={request.id}>
          <Link className="dataset-link" to={publicStatusPath + '/' + request.id}>{entries.find(entry => entry.id === request.entryId)?.metadata.name ?? request.entryId}</Link>
          <p>{request.status} · {displayDate(request.submittedAt)}</p>
        </li>)}</ul> : <p>Belum ada permohonan.</p>}
      </CardContent></Card>
    </div>
  </>
}

export function PublicRequestStatus({ entries, state }: { entries: PublicEntry[]; state: Production }) {
  const { requestId } = useParams()
  const request = requestId && Object.hasOwn(state.requests, requestId) ? state.requests[requestId] : undefined
  const entry = request && entries.find(item => item.id === request.entryId)
  if (!request || request.applicantId !== applicant.id || !entry) return <Feedback title="Permohonan tidak ditemukan">
    <Button asChild variant="outline"><Link to={publicRequestPath}>Kembali ke permohonan</Link></Button>
  </Feedback>
  const grant = grantFor(state, request.id)

  return <>
    <div className="breadcrumb"><Link to={publicRequestPath}>Layanan Data</Link> / Status Permohonan</div>
    <div className="page-heading">
      <div><Badge variant="outline" className="mb-2">{request.status}</Badge><h1>Status Permohonan</h1><p>{entry.metadata.name}</p></div>
      <Button asChild variant="outline"><Link to={publicDatasetPath + '/' + entry.id}>Buka dataset</Link></Button>
    </div>
    <div className="grid gap-4">
      <Card><CardContent className="detail-panel">
        <h2>Permohonan</h2>
        <dl><dt>Pemohon</dt><dd>{request.applicantName}</dd><dt>Tujuan</dt><dd className="break-words">{request.purpose}</dd>
          <dt>Kebutuhan</dt><dd className="whitespace-pre-wrap break-words">{request.details}</dd></dl>
        {request.reason && <p className="whitespace-pre-wrap break-words"><strong>Alasan keputusan:</strong> {request.reason}</p>}
      </CardContent></Card>
      <Card><CardContent className="detail-panel">
        <h2>Grant akses</h2>
        {grant ? <GrantDetails grant={grant} /> : <p>Belum ada grant akses.</p>}
      </CardContent></Card>
      <Card><CardContent className="detail-panel">
        <h2>Riwayat permohonan</h2><RequestTimeline request={request} grant={grant} />
      </CardContent></Card>
    </div>
    <Link className="dataset-link mt-4 inline-block" to={publicCatalogPath}>Kembali ke katalog</Link>
  </>
}
