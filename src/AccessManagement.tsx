import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Textarea } from '@/components/ui/textarea'
import { accessPolicies, grantFor, grantStatus, grantStatuses, requestStatuses, restrictedPolicy } from './access'
import { Feedback, Filter } from './DatasetPages'
import { displayDate, type Production } from './production'
import { GrantDetails, RequestTimeline, type ChangeAccess } from './PublicAccess'
import { accessQueuePath, accessReviewPath, activeAccessPath, catalogDetailPath } from './routes'

export function AccessQueue({ state }: { state: Production }) {
  const [filter, setFilter] = useState('all')
  const requests = Object.values(state.requests).filter(request => filter === 'all' || request.status === filter).reverse()
  return <>
    <div className="page-heading"><div><h1>Permohonan Akses</h1><p>Tinjau permohonan dataset terbatas yang diajukan dalam simulasi.</p></div></div>
    <Card><CardContent className="detail-panel">
      <Filter label="Status permohonan" all="Semua status" options={[...requestStatuses]} value={filter} set={setFilter} />
      {requests.length ? <div className="table-scroll" role="region" aria-label="Daftar permohonan akses" tabIndex={0}>
        <Table className="min-w-[600px]">
          <TableHeader><TableRow>{['Dataset', 'Pemohon', 'Tujuan', 'Status'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{requests.map(request => <TableRow key={request.id}>
            <TableCell className="max-w-64 whitespace-normal break-words"><Link className="dataset-link" to={accessReviewPath + '/' + request.id}>{state.catalog[request.entryId].metadata.name}</Link></TableCell>
            <TableCell>{request.applicantName}</TableCell><TableCell className="max-w-60 whitespace-normal break-words">{request.purpose}</TableCell>
            <TableCell>{request.status}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </div> : <p role="status">Belum ada permohonan yang cocok.</p>}
    </CardContent></Card>
  </>
}

export function AccessReview({ state, change }: { state: Production; change: ChangeAccess }) {
  const { objectId } = useParams()
  const request = objectId && Object.hasOwn(state.requests, objectId) ? state.requests[objectId] : undefined
  const entry = request && state.catalog[request.entryId]
  if (!request || !entry) return <Feedback title="Permohonan tidak ditemukan"><Button asChild variant="outline"><Link to={accessQueuePath}>Kembali ke permohonan akses</Link></Button></Feedback>
  const grant = grantFor(state, request.id)
  return <>
    <div className="breadcrumb"><Link to={accessQueuePath}>Permohonan Akses</Link> / Review</div>
    <div className="page-heading"><div><Badge variant="outline" className="mb-2">{request.status}</Badge><h1>Review Permohonan</h1><p>{entry.metadata.name}</p></div></div>
    <div className="grid gap-4">
      <Card><CardContent className="detail-panel">
        <h2>Pemohon dan tujuan</h2>
        <dl><dt>Pemohon</dt><dd>{request.applicantName}</dd><dt>Tujuan</dt><dd className="break-words">{request.purpose}</dd>
          <dt>Kebutuhan</dt><dd className="whitespace-pre-wrap break-words">{request.details}</dd>
          <dt>Dataset</dt><dd><Link className="dataset-link" to={catalogDetailPath + '/' + entry.id}>{entry.metadata.name}</Link></dd></dl>
        <p>Kewenangan simulasi: Wali Data Sektoral meninjau permohonan dengan kelas akses {entry.metadata.access.toLowerCase()}.</p>
        <p>{restrictedPolicy.condition} Masa berlaku simulasi {restrictedPolicy.days} hari sejak aktivasi.</p>
      </CardContent></Card>
      {request.decidedAt ? <Card><CardContent className="detail-panel">
        <h2>Keputusan</h2>
        <p className="whitespace-pre-wrap break-words"><strong>Alasan keputusan:</strong> {request.reason}</p>
        {grant && <><GrantDetails grant={grant} /><Link className="dataset-link" to={activeAccessPath}>Buka daftar grant</Link></>}
      </CardContent></Card> : <DecisionForm key={request.id} requestId={request.id} reviewing={request.status === 'Dalam review'} change={change} />}
      <Card><CardContent className="detail-panel"><h2>Riwayat permohonan</h2><RequestTimeline request={request} grant={grant} /></CardContent></Card>
    </div>
  </>
}

function DecisionForm({ requestId, reviewing, change }: { requestId: string; reviewing: boolean; change: ChangeAccess }) {
  const [decision, setDecision] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  return <Card><CardContent className="detail-panel">
    <h2>Keputusan simulasi</h2>
    {reviewing ? <div className="metadata-form">
      <div><p>Keputusan</p><Filter label="Keputusan akses" options={['Setujui', 'Tolak']} value={decision} set={setDecision} placeholder="Pilih keputusan" /></div>
      <label>Alasan keputusan<Textarea required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <div><AlertDialog>
        <AlertDialogTrigger asChild><Button disabled={!decision || !reason.trim()}>Simpan keputusan</Button></AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>{decision === 'Setujui' ? 'Setujui permohonan ini?' : 'Tolak permohonan ini?'}</AlertDialogTitle>
            <AlertDialogDescription>{decision === 'Setujui' ? 'Persetujuan membuat grant yang menunggu aktivasi.' : 'Pemohon akan melihat alasan penolakan.'}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={() => {
              if (!decision || !reason.trim()) return
              const result = change({ kind: decision === 'Setujui' ? 'approve' : 'reject', requestId, reason })
              setError(typeof result === 'string' ? result : '')
            }}>Konfirmasi keputusan akses</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog></div>
    </div> : <div><Button onClick={() => {
      const result = change({ kind: 'start', requestId })
      setError(typeof result === 'string' ? result : '')
    }}>Mulai review akses</Button></div>}
    {error && <p role="alert" className="text-destructive">{error}</p>}
  </CardContent></Card>
}

export function ActiveAccess({ state, change }: { state: Production; change: ChangeAccess }) {
  const [filter, setFilter] = useState('all')
  const [error, setError] = useState('')
  const grants = Object.values(state.grants).filter(grant => filter === 'all' || grantStatus(grant) === filter).reverse()
  return <>
    <div className="page-heading"><div><h1>Akses Aktif dan Riwayat</h1><p>Aktifkan grant yang disetujui dan lihat masa berlakunya.</p></div></div>
    <Card><CardContent className="detail-panel">
      <Filter label="Status grant" all="Semua status" options={[...grantStatuses]} value={filter} set={setFilter} />
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {grants.length ? <div className="table-scroll" role="region" aria-label="Daftar grant akses" tabIndex={0}>
        <Table className="min-w-[680px]">
          <TableHeader><TableRow>{['Dataset dan pemohon', 'Status', 'Riwayat', 'Tindakan'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{grants.map(grant => {
            const request = state.requests[grant.requestId]
            const name = state.catalog[request.entryId].metadata.name
            return <TableRow key={grant.id}>
              <TableCell className="max-w-64 whitespace-normal break-words"><Link className="dataset-link" to={accessReviewPath + '/' + request.id}>{name}</Link>
                <small className="row-caption">{request.applicantName}</small></TableCell>
              <TableCell>{grantStatus(grant)}</TableCell>
              <TableCell>{grant.activatedAt && grant.expiresAt ? <>{displayDate(grant.activatedAt)} – {displayDate(grant.expiresAt)}</> : <>Dibuat {displayDate(grant.createdAt)}</>}</TableCell>
              <TableCell>{grant.status === 'Menunggu aktivasi' && <AlertDialog>
                <AlertDialogTrigger asChild><Button variant="outline" aria-label={'Aktifkan grant untuk ' + name}>Aktifkan grant</Button></AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>Aktifkan grant ini?</AlertDialogTitle>
                    <AlertDialogDescription>{request.applicantName} akan mendapat akses simulasi ke {name} selama {restrictedPolicy.days} hari.</AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction onClick={() => {
                      const result = change({ kind: 'activate', grantId: grant.id })
                      setError(typeof result === 'string' ? result : '')
                    }}>Konfirmasi aktivasi</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>}</TableCell>
            </TableRow>
          })}</TableBody>
        </Table>
      </div> : <p role="status">Belum ada grant yang cocok.</p>}
    </CardContent></Card>
  </>
}

export function AccessPolicy() {
  const [filter, setFilter] = useState('all')
  return <>
    <div className="page-heading"><div><h1>Kebijakan Akses</h1><p>Kondisi akses yang digunakan dalam simulasi.</p></div></div>
    <Card><CardContent className="detail-panel">
      <Filter label="Kelas akses" all="Semua kelas" options={accessPolicies.map(policy => policy.access)} value={filter} set={setFilter} />
      <dl className="gap-y-3">{accessPolicies.filter(policy => filter === 'all' || policy.access === filter).map(policy =>
        <div key={policy.access} className="contents"><dt>{policy.access}</dt><dd>{policy.condition}{policy.access === 'Terbatas' && ' Masa berlaku ' + restrictedPolicy.days + ' hari.'}</dd></div>,
      )}</dl>
    </CardContent></Card>
  </>
}
