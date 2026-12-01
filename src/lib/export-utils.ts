// Reusable UTF-8 / Arabic-safe Export Utilities (Excel & CSV) for current filtered table views

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value)
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function escapeHtml(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value)
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportRowsToCsv(
  baseFileName: string,
  headers: string[],
  rows: Array<Array<unknown>>
): void {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ]
  // UTF-8 BOM guarantees Excel opens Arabic text cleanly without garbled characters
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  })
  const dateStamp = new Date().toISOString().slice(0, 10)
  triggerDownload(blob, `${baseFileName}_${dateStamp}.csv`)
}

export function exportRowsToExcel(
  baseFileName: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<unknown>>,
  isRtl = false
): void {
  const headerCells = headers
    .map(
      (h) =>
        `<th style="background:#111213;color:#3EEA85;font-weight:bold;padding:8px 10px;border:1px solid #333;white-space:nowrap;">${escapeHtml(h)}</th>`
    )
    .join('')

  const bodyRows = rows
    .map(
      (row, idx) =>
        `<tr style="background:${idx % 2 === 0 ? '#ffffff' : '#f7f9f7'};">${row
          .map(
            (cell) =>
              `<td style="padding:6px 10px;border:1px solid #e2e8f0;mso-number-format:'\\@';">${escapeHtml(cell)}</td>`
          )
          .join('')}</tr>`
    )
    .join('')

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40"
      dir="${isRtl ? 'rtl' : 'ltr'}">
<head>
  <meta charset="UTF-8" />
  <!--[if gte mso 9]><xml>
    <x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>
      <x:Name>${escapeHtml(sheetName.slice(0, 31))}</x:Name>
      <x:WorksheetOptions><x:DisplayGridlines/>${isRtl ? '<x:DisplayRightToLeft/>' : ''}</x:WorksheetOptions>
    </x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook>
  </xml><![endif]-->
</head>
<body>
  <table border="1" style="border-collapse:collapse;font-family:Arial,Tahoma,sans-serif;font-size:12px;">
    <thead><tr>${headerCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`

  const blob = new Blob(['\uFEFF' + html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  })
  const dateStamp = new Date().toISOString().slice(0, 10)
  triggerDownload(blob, `${baseFileName}_${dateStamp}.xls`)
}
