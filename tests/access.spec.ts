import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { applyAccessAction, applicant, grantFor, hasActiveGrant } from '../src/access'
import { publicCsv, publicEntries } from '../src/catalog'
import { emptyProduction, type CatalogEntry, type Production } from '../src/production'
import { openId, restrictedId, restrictedName, seedReviewedData } from './reviewed-fixtures'

const entryId = 'CAT-' + restrictedId
const otherId = 'CAT-DS-2026-008'

test('access rules reject invalid transitions and bind an active grant to its applicant and entry', () => {
  const entry: CatalogEntry = {
    id: entryId, datasetId: restrictedId, submissionId: 'SUB-ACCESS-TEST', status: 'Terbit',
    createdAt: '2026-05-25T10:00:00.000Z', publishedAt: '2026-05-26T10:00:00.000Z',
    metadata: {
      name: restrictedName, category: 'Pelayanan', unit: 'Unit Pelayanan', source: 'Simulasi',
      description: 'Data sintetis.', standard: 'Struktur Tabular Simulasi', access: 'Terbatas',
    },
  }
  const state: Production = {
    ...emptyProduction,
    catalog: { [entry.id]: entry, [otherId]: { ...entry, id: otherId }, open: { ...entry, id: 'open', metadata: { ...entry.metadata, access: 'Terbuka' } } },
    submissions: { [entry.submissionId]: { id: entry.submissionId, datasetId: restrictedId, versionId: 'v1', notes: '', submittedAt: entry.createdAt } },
    versions: { v1: { id: 'v1', datasetId: restrictedId, columns: ['kode'], rows: [['SIM-01']], fileName: 'sim.csv', createdAt: entry.createdAt } },
  }
  const request = { kind: 'request', entryId, purpose: 'Analisis sintetis', details: 'Uji data sintetis.' } as const
  expect(applyAccessAction(state, { ...request, entryId: 'open' })).toEqual(expect.any(String))
  expect(applyAccessAction(state, { ...request, purpose: ' ' })).toEqual(expect.any(String))
  const submitted = applyAccessAction(state, request)
  if (typeof submitted === 'string') throw new Error(submitted)
  expect(applyAccessAction(submitted.state, request)).toEqual(expect.any(String))
  const requestId = submitted.requestId
  const decision = { kind: 'approve', requestId, reason: 'Tujuan simulasi sesuai.' } as const
  expect(applyAccessAction(submitted.state, decision)).toEqual(expect.any(String))
  const reviewing = applyAccessAction(submitted.state, { kind: 'start', requestId })
  if (typeof reviewing === 'string') throw new Error(reviewing)
  expect(applyAccessAction(reviewing.state, { ...decision, reason: ' ' })).toEqual(expect.any(String))
  const approved = applyAccessAction(reviewing.state, decision)
  if (typeof approved === 'string') throw new Error(approved)
  expect(applyAccessAction(approved.state, decision)).toEqual(expect.any(String))
  expect(hasActiveGrant(approved.state, entryId, applicant.id)).toBe(false)
  const grant = grantFor(approved.state, requestId)
  if (!grant) throw new Error('Grant pending tidak ditemukan')
  const activation = { kind: 'activate', grantId: grant.id } as const
  const active = applyAccessAction(approved.state, activation)
  if (typeof active === 'string') throw new Error(active)
  expect(applyAccessAction(active.state, activation)).toEqual(expect.any(String))
  expect(hasActiveGrant(active.state, entryId, applicant.id)).toBe(true)
  expect(hasActiveGrant(active.state, entryId, 'external-other')).toBe(false)
  expect(hasActiveGrant(active.state, otherId, applicant.id)).toBe(false)
  const published = publicEntries(active.state).find(item => item.id === entryId)
  if (!published) throw new Error('Dataset publik tidak ditemukan')
  expect(publicCsv(active.state, published, 'external-other')).toBeUndefined()
  expect(publicCsv(active.state, published, applicant.id)?.rows).toEqual([['SIM-01']])
  expect(hasActiveGrant(active.state, entryId, applicant.id, Date.now() + 31 * 86_400_000)).toBe(false)

  const rejected = applyAccessAction(reviewing.state, { kind: 'reject', requestId, reason: 'Tujuan simulasi tidak sesuai.' })
  if (typeof rejected === 'string') throw new Error(rejected)
  expect(grantFor(rejected.state, requestId)).toBeUndefined()
  expect(applyAccessAction(rejected.state, activation)).toEqual(expect.any(String))
})

test('requests, approval, rejection, and activation update the public portal independently', async ({ page }) => {
  test.setTimeout(60_000)
  await seedReviewedData(page, 3, true, true)
  const datasetUrl = (id: string) => './#/public/pubdataset/' + id
  const queue = './#/workspace/03/accessqueue'
  await page.goto(datasetUrl(entryId))
  await expect(page.getByRole('region', { name: 'Pratinjau CSV' })).toBeHidden()
  await page.getByRole('link', { name: 'Ajukan akses' }).click()
  await expect(page.getByRole('combobox', { name: 'Dataset terbatas' })).toContainText(restrictedName)
  await page.getByRole('textbox', { name: 'Tujuan penggunaan' }).fill(' ')
  await page.getByRole('textbox', { name: 'Uraian kebutuhan' }).fill('Menguji akses pada data sintetis.')
  await page.getByRole('button', { name: 'Ajukan permohonan' }).click()
  await expect(page.getByRole('alert')).toContainText('Isi tujuan')
  await page.getByRole('textbox', { name: 'Tujuan penggunaan' }).fill('Analisis simulasi')
  await page.getByRole('button', { name: 'Ajukan permohonan' }).click()
  await expect(page.getByRole('heading', { name: 'Status Permohonan' })).toBeVisible()
  const statusUrl = page.url()
  await page.getByRole('link', { name: 'Buka dataset' }).click()
  await expect(page.getByRole('link', { name: 'Lihat status permohonan' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Ajukan akses' })).toBeHidden()
  await page.goto('./#/public/pubrequest?dataset=' + entryId)
  await expect(page.getByRole('button', { name: 'Ajukan permohonan' })).toBeHidden()

  await page.goto(datasetUrl(otherId))
  await page.getByRole('link', { name: 'Ajukan akses' }).click()
  await page.getByRole('textbox', { name: 'Tujuan penggunaan' }).fill('Uji penolakan')
  await page.getByRole('textbox', { name: 'Uraian kebutuhan' }).fill('Permohonan simulasi kedua.')
  await page.getByRole('button', { name: 'Ajukan permohonan' }).click()
  await expect(page.getByRole('heading', { name: 'Status Permohonan' })).toBeVisible()
  const rejectedUrl = page.url()

  await page.goto(queue)
  await page.getByRole('link', { name: restrictedName }).click()
  await page.getByRole('button', { name: 'Mulai review akses' }).click()
  await page.getByRole('combobox', { name: 'Keputusan akses' }).click()
  await page.getByRole('option', { name: 'Setujui', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Simpan keputusan' })).toBeDisabled()
  await page.getByRole('textbox', { name: 'Alasan keputusan' }).fill('Tujuan simulasi sesuai.')
  await page.getByRole('button', { name: 'Simpan keputusan' }).click()
  await page.getByRole('button', { name: 'Konfirmasi keputusan akses' }).click()
  await expect(page.getByText('Menunggu aktivasi', { exact: true })).toBeVisible()

  await page.goto(statusUrl)
  await expect(page.getByText('Disetujui', { exact: true })).toBeVisible()
  await expect(page.getByText('Menunggu aktivasi', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Buka dataset' }).click()
  await expect(page.getByText('Data terbatas', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Unduh CSV sintetis' })).toBeHidden()

  await page.goto(queue)
  await page.getByRole('link', { name: 'Dataset Publik 2' }).click()
  await page.getByRole('button', { name: 'Mulai review akses' }).click()
  await page.getByRole('combobox', { name: 'Keputusan akses' }).click()
  await page.getByRole('option', { name: 'Tolak', exact: true }).click()
  await page.getByRole('textbox', { name: 'Alasan keputusan' }).fill('Uraian kebutuhan perlu diperjelas.')
  await page.getByRole('button', { name: 'Simpan keputusan' }).click()
  await page.getByRole('button', { name: 'Konfirmasi keputusan akses' }).click()
  await page.goto(rejectedUrl)
  await expect(page.getByText('Ditolak', { exact: true })).toBeVisible()
  await expect(page.getByText('Uraian kebutuhan perlu diperjelas.', { exact: false })).toBeVisible()
  await expect(page.getByText('Belum ada grant akses.')).toBeVisible()

  await page.goto('./#/workspace/03/activeaccess')
  await expect(page.getByRole('row').filter({ hasText: 'Dataset Publik 2' })).toBeHidden()
  await page.getByRole('button', { name: 'Aktifkan grant untuk ' + restrictedName }).click()
  await page.getByRole('button', { name: 'Batal' }).click()
  await expect(page.getByRole('cell', { name: 'Menunggu aktivasi' })).toBeVisible()
  await page.getByRole('button', { name: 'Aktifkan grant untuk ' + restrictedName }).click()
  await page.getByRole('button', { name: 'Konfirmasi aktivasi' }).click()
  await expect(page.getByRole('cell', { name: 'Aktif', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aktifkan grant untuk ' + restrictedName })).toBeHidden()

  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto(statusUrl)
  await page.reload()
  await expect(page.getByText('Aktif', { exact: true })).toBeVisible()
  await expect(page.getByText('Masa berlaku:', { exact: false })).toBeVisible()
  await page.getByRole('link', { name: 'Buka dataset' }).click()
  await expect(page.getByRole('cell', { name: 'BARIS-TERKUNCI' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Unduh CSV sintetis' }).click()
  expect(await readFile(await (await download).path(), 'utf8')).toContain('BARIS-TERKUNCI')
  await page.goto(datasetUrl(otherId))
  await expect(page.getByText('Data terbatas', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Pratinjau CSV' })).toBeHidden()
  await page.goto('./#/public/pubrequest?dataset=CAT-' + openId)
  await expect(page.getByText('Dataset yang ditautkan tidak tersedia untuk permohonan.')).toBeVisible()
  await page.goto('./#/public/pubstatus/missing')
  await expect(page.getByRole('heading', { name: 'Permohonan tidak ditemukan' })).toBeVisible()

  await page.getByRole('button', { name: 'Reset data demo' }).click()
  await page.getByRole('button', { name: 'Reset data', exact: true }).click()
  await page.goto('./#/workspace/03/activeaccess')
  await expect(page.getByText('Belum ada grant yang cocok.')).toBeVisible()
})
