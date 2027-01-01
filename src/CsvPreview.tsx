import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { Csv } from './csv'

export function CsvPreview({ columns, rows }: Csv) {
  return <div className="table-scroll" role="region" aria-label="Pratinjau CSV" tabIndex={0}>
    <Table>
      <TableHeader><TableRow>{columns.map(column => <TableHead key={column}>{column}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{rows.slice(0, 5).map((row, index) => <TableRow key={index}>
        {row.map((cell, column) => <TableCell key={column} className="max-w-56 whitespace-normal break-words">{cell || 'Kosong'}</TableCell>)}
      </TableRow>)}</TableBody>
    </Table>
  </div>
}
