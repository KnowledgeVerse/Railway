const VALID_SOURCES = new Set(['demo', 'live', 'fallback']);
const VALID_CHART_STATUS = new Set([
  'PREPARED',
  'NOT_PREPARED',
  'PARTIALLY_PREPARED',
  'UNKNOWN',
]);
const VALID_BERTH_STATUS = new Set(['FULL', 'PARTIAL', 'OCCUPIED', 'UNKNOWN']);
const VALID_CLASSES = new Set(['1A', '2A', '3A', '3E', 'SL', 'CC', 'EC', '2S']);

/**
 * Validates and normalizes any upstream or demo chart payload into the strict
 * NormalizedChartResponse contract. Rejects malformed payloads safely.
 * @param {unknown} raw
 */
export function validateAndNormalizeChartResponse(raw) {
  if (!raw || typeof raw !== 'object') {
    throw { code: 'INVALID_PROVIDER_RESPONSE' };
  }

  if (raw.success !== true || !Array.isArray(raw.coaches)) {
    throw { code: 'INVALID_PROVIDER_RESPONSE' };
  }

  const trainNo = String(raw.trainNo ?? '').trim();
  const journeyDate = String(raw.journeyDate ?? '').trim();
  const boardingStation = String(raw.boardingStation ?? '').trim().toUpperCase();

  if (!trainNo || !journeyDate || !boardingStation) {
    throw { code: 'INVALID_PROVIDER_RESPONSE' };
  }

  const source = VALID_SOURCES.has(raw.source) ? raw.source : 'live';
  const chartStatus = VALID_CHART_STATUS.has(raw.chartStatus)
    ? raw.chartStatus
    : 'UNKNOWN';

  const coaches = raw.coaches.map((c) => {
    if (!c || typeof c !== 'object' || !Array.isArray(c.berths)) {
      throw { code: 'INVALID_PROVIDER_RESPONSE' };
    }

    const berths = c.berths.map((b) => ({
      berthNo: Number(b.berthNo),
      type: String(b.type || 'UNKNOWN').toUpperCase(),
      status: VALID_BERTH_STATUS.has(b.status) ? b.status : 'UNKNOWN',
      from: String(b.from ?? '-'),
      to: String(b.to ?? '-'),
      ...(b.cabinLabel ? { cabinLabel: String(b.cabinLabel) } : {}),
      ...(b.coachPosition !== undefined ? { coachPosition: Number(b.coachPosition) } : {}),
    }));

    const vacantCount =
      typeof c.vacantCount === 'number'
        ? c.vacantCount
        : berths.filter((b) => b.status === 'FULL' || b.status === 'PARTIAL').length;

    return {
      coachName: String(c.coachName || 'UNKNOWN'),
      classCode: VALID_CLASSES.has(c.classCode) ? c.classCode : '3A',
      totalBerths: typeof c.totalBerths === 'number' ? c.totalBerths : berths.length,
      vacantCount,
      berths,
    };
  });

  return {
    success: true,
    source,
    cached: Boolean(raw.cached),
    trainNo,
    trainName: String(raw.trainName || `TRAIN ${trainNo}`),
    journeyDate,
    boardingStation,
    chartingStation: raw.chartingStation ? String(raw.chartingStation) : boardingStation,
    runningDays: Array.isArray(raw.runningDays) ? raw.runningDays : [],
    route: Array.isArray(raw.route) ? raw.route : [],
    chartStatus,
    lastUpdated: String(raw.lastUpdated || new Date().toISOString()),
    coaches,
    rakeComposition: Array.isArray(raw.rakeComposition) ? raw.rakeComposition : [],
    dateWiseAvailability: Array.isArray(raw.dateWiseAvailability)
      ? raw.dateWiseAvailability
      : [],
    liveStatus: raw.liveStatus ?? null,
    meta: typeof raw.meta === 'object' && raw.meta !== null ? raw.meta : {},
  };
}
