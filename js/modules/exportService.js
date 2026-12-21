/**
 * Escapes a single CSV cell per RFC 4180.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC 4180 CSV string with UTF-8 BOM from filtered berth records.
 * @param {Array<object>} records
 * @returns {string}
 */
export function buildVacantBerthsCsv(records) {
  const headers = [
    'Coach',
    'Berth Number',
    'Berth Type',
    'Class',
    'Cabin / Coupe',
    'Status',
    'Vacant From',
    'Vacant To',
    'Route Segment',
  ];

  const rows = records.map((r) => [
    r.coachName,
    r.berthNo,
    r.type,
    r.classCode,
    r.cabinLabel ?? '-',
    r.status,
    r.from,
    r.to,
    `${r.from} -> ${r.to}`,
  ]);

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}

/**
 * Generates a formatted JSON string from filtered berth records and chart metadata.
 * @param {Array<object>} records
 * @param {object} chartData
 * @returns {string}
 */
export function buildVacantBerthsJson(records, chartData) {
  const payload = {
    exportedAt: new Date().toISOString(),
    source: chartData?.source ?? 'demo',
    trainNo: chartData?.trainNo ?? '',
    trainName: chartData?.trainName ?? '',
    journeyDate: chartData?.journeyDate ?? '',
    boardingStation: chartData?.boardingStation ?? '',
    totalRecords: records.length,
    records: records.map((r) => ({
      coach: r.coachName,
      berthNo: r.berthNo,
      berthType: r.type,
      classCode: r.classCode,
      cabin: r.cabinLabel ?? null,
      status: r.status,
      vacantFrom: r.from,
      vacantTo: r.to,
      routeSegment: `${r.from} -> ${r.to}`,
    })),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Triggers a browser file download for text content.
 * @param {string} content
 * @param {string} filename
 * @param {string} mimeType
 */
export function triggerFileDownload(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

export function exportFilteredCsv(records, chartData) {
  const trainNo = chartData?.trainNo || 'chart';
  const date = chartData?.journeyDate || 'date';
  const csv = buildVacantBerthsCsv(records);
  triggerFileDownload(csv, `kv-railway-${trainNo}-${date}-berths.csv`, 'text/csv;charset=utf-8;');
}

export function exportFilteredJson(records, chartData) {
  const trainNo = chartData?.trainNo || 'chart';
  const date = chartData?.journeyDate || 'date';
  const json = buildVacantBerthsJson(records, chartData);
  triggerFileDownload(json, `kv-railway-${trainNo}-${date}-berths.json`, 'application/json;charset=utf-8;');
}
