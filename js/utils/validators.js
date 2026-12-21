import { isValidISODate } from './date.js';

/**
 * Validates an Indian Railways 5-digit train number.
 * @param {string} trainNo
 * @returns {boolean}
 */
export function isValidTrainNumber(trainNo) {
  return typeof trainNo === 'string' && /^\d{5}$/.test(trainNo.trim());
}

/**
 * Validates an Indian Railways station code (2 to 5 uppercase letters).
 * @param {string} stationCode
 * @returns {boolean}
 */
export function isValidStationCode(stationCode) {
  return typeof stationCode === 'string' && /^[A-Z]{2,5}$/.test(stationCode.trim().toUpperCase());
}

/**
 * Validates the complete chart search query.
 * @param {{ trainNo: string, date: string, boardingStation: string }} query
 * @returns {{ valid: boolean, errors: { trainNo?: string, date?: string, boardingStation?: string }, normalized: { trainNo: string, date: string, boardingStation: string } }}
 */
export function validateChartQuery(query) {
  const trainNo = String(query?.trainNo ?? '').trim();
  const date = String(query?.date ?? '').trim();
  const boardingStation = String(query?.boardingStation ?? '').trim().toUpperCase();

  const errors = {};
  if (!isValidTrainNumber(trainNo)) {
    errors.trainNo = 'INVALID_INPUT';
  }
  if (!isValidISODate(date)) {
    errors.date = 'INVALID_INPUT';
  }
  if (!isValidStationCode(boardingStation)) {
    errors.boardingStation = 'INVALID_STATION_CODE';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: { trainNo, date, boardingStation },
  };
}
