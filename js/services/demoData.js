import { COACH_LAYOUT_CONFIGS } from '../config/coaches.js';
import { getLocalTodayISO } from '../utils/date.js';

function get1ACabinLabel(berthNo) {
  const comps = COACH_LAYOUT_CONFIGS['1A'].compartments;
  for (const comp of comps) {
    if (comp.berths.includes(berthNo)) {
      return comp.label;
    }
  }
  return '';
}

function generateBerths({
  totalBerths,
  classCode,
  coachPosition,
  fromStation,
  toStation,
  partialStation,
  fullIndices = [],
  partialIndices = [],
  unknownIndices = [],
}) {
  const fullSet = new Set(fullIndices);
  const partialSet = new Set(partialIndices);
  const unknownSet = new Set(unknownIndices);

  const cycleByClass = {
    '1A': ['LB', 'UB', 'LB', 'UB'],
    '2A': ['LB', 'UB', 'LB', 'UB', 'SL', 'SU'],
    '3A': ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'],
    '3E': ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'],
    SL: ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'],
  };

  const cycle = cycleByClass[classCode] ?? cycleByClass['3A'];
  const berths = [];

  for (let i = 1; i <= totalBerths; i += 1) {
    const type = cycle[(i - 1) % cycle.length];
    let status = 'OCCUPIED';
    let from = fromStation;
    let to = toStation;

    if (fullSet.has(i)) {
      status = 'FULL';
    } else if (partialSet.has(i)) {
      status = 'PARTIAL';
      to = partialStation;
    } else if (unknownSet.has(i)) {
      status = 'UNKNOWN';
      from = '-';
      to = '-';
    }

    const berth = {
      berthNo: i,
      type,
      status,
      from,
      to,
      coachPosition,
    };

    if (classCode === '1A') {
      berth.cabinLabel = get1ACabinLabel(i);
    }

    berths.push(berth);
  }

  return berths;
}

function shiftIndices(indices, offset, max) {
  return indices.map((n) => ((n + offset - 1) % max) + 1);
}

function buildCoach({
  coachName,
  classCode,
  totalBerths,
  coachPosition,
  fromStation,
  toStation,
  partialStation,
  fullIndices,
  partialIndices,
  unknownIndices = [],
  dateOffset = 0,
}) {
  const berths = generateBerths({
    totalBerths,
    classCode,
    coachPosition,
    fromStation,
    toStation,
    partialStation,
    fullIndices: shiftIndices(fullIndices, dateOffset, totalBerths),
    partialIndices: shiftIndices(partialIndices, dateOffset, totalBerths),
    unknownIndices,
  });

  const vacantCount = berths.filter((b) => b.status === 'FULL' || b.status === 'PARTIAL').length;

  return {
    coachName,
    classCode,
    totalBerths,
    vacantCount,
    berths,
  };
}

function addDaysISO(baseIso, offsetDays) {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + offsetDays);
  return getLocalTodayISO(dt);
}

function buildDateWiseAvailability(selectedDate, coaches) {
  const baseVacant = coaches.reduce((sum, c) => sum + c.vacantCount, 0);
  const todayIso = getLocalTodayISO();
  const rows = [];

  for (let offset = -1; offset < 13; offset += 1) {
    const dateStr = addDaysISO(todayIso, offset);
    let availabilityText = '';
    let availabilityType = 'AVAILABLE';

    if (offset < 0) {
      availabilityText = 'TRAIN DEPARTED';
      availabilityType = 'DEPARTED';
    } else if (offset === 1) {
      availabilityText = 'RLWL 2/WL 1';
      availabilityType = 'WAITLIST';
    } else if (offset === 3) {
      availabilityText = 'RLWL 3/CNF';
      availabilityType = 'RAC_CNF';
    } else {
      const count = Math.max(1, baseVacant + ((offset * 7) % 19) - 5);
      availabilityText = `AVAILABLE - ${count}`;
      availabilityType = 'AVAILABLE';
    }

    rows.push({
      date: dateStr,
      classSummary: coaches.map((c) => c.classCode).filter((v, i, a) => a.indexOf(v) === i).join(', '),
      statusText: availabilityText,
      statusType: availabilityType,
      isSelected: dateStr === selectedDate,
    });
  }

  return rows;
}

export const DEMO_TRAINS = [
  {
    trainNo: '12393',
    trainName: 'SAMPOORNA KRANTI EXPRESS (DEMO)',
    defaultStation: 'PNBE',
    destination: 'NDLS',
    chartingStation: 'PNBE',
    partialStop: 'DDU',
    runningDays: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    classes: ['1A', '2A', '3A', '3E', 'SL'],
    route: [
      { code: 'RJPB', name: 'RAJENDRA NAGAR T', arrival: 'Source', departure: '19:10', halt: '-', distanceKm: 0, day: 1, platform: '2' },
      { code: 'PNBE', name: 'PATNA JN', arrival: '19:20', departure: '19:25', halt: '5m', distanceKm: 3, day: 1, platform: '1' },
      { code: 'ARA', name: 'ARA JN', arrival: '20:02', departure: '20:04', halt: '2m', distanceKm: 52, day: 1, platform: '3' },
      { code: 'DDU', name: 'PT DEEN DAYAL UPADHYAYA', arrival: '22:00', departure: '22:10', halt: '10m', distanceKm: 215, day: 1, platform: '4' },
      { code: 'PRYJ', name: 'PRAYAGRAJ JN', arrival: '00:10', departure: '00:15', halt: '5m', distanceKm: 368, day: 2, platform: '1' },
      { code: 'CNB', name: 'KANPUR CENTRAL', arrival: '02:30', departure: '02:35', halt: '5m', distanceKm: 562, day: 2, platform: '2' },
      { code: 'NDLS', name: 'NEW DELHI', arrival: '07:55', departure: 'Dest', halt: '-', distanceKm: 1002, day: 2, platform: '12' },
    ],
    coaches: (fromStation, dateOffset) => [
      buildCoach({
        coachName: 'H1',
        classCode: '1A',
        totalBerths: 24,
        coachPosition: 2,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'PRYJ',
        fullIndices: [3, 10, 19],
        partialIndices: [15],
        dateOffset,
      }),
      buildCoach({
        coachName: 'A1',
        classCode: '2A',
        totalBerths: 54,
        coachPosition: 3,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'CNB',
        fullIndices: [4, 11, 22, 35],
        partialIndices: [8, 19, 44],
        dateOffset,
      }),
      buildCoach({
        coachName: 'B1',
        classCode: '3A',
        totalBerths: 72,
        coachPosition: 4,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'DDU',
        fullIndices: [2, 7, 15, 29, 41, 56, 63],
        partialIndices: [12, 24, 38, 52],
        dateOffset,
      }),
      buildCoach({
        coachName: 'B2',
        classCode: '3A',
        totalBerths: 72,
        coachPosition: 5,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'PRYJ',
        fullIndices: [4, 18, 30, 47, 65],
        partialIndices: [9, 27, 54],
        dateOffset,
      }),
      buildCoach({
        coachName: 'M1',
        classCode: '3E',
        totalBerths: 80,
        coachPosition: 6,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'CNB',
        fullIndices: [5, 14, 27, 46, 60, 71],
        partialIndices: [9, 33, 55],
        dateOffset,
      }),
      buildCoach({
        coachName: 'S1',
        classCode: 'SL',
        totalBerths: 72,
        coachPosition: 7,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'DDU',
        fullIndices: [1, 8, 19, 31, 45, 58, 67, 70],
        partialIndices: [6, 17, 28, 42, 61],
        unknownIndices: [72],
        dateOffset,
      }),
      buildCoach({
        coachName: 'S2',
        classCode: 'SL',
        totalBerths: 72,
        coachPosition: 8,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'CNB',
        fullIndices: [3, 12, 25, 39, 51, 68],
        partialIndices: [14, 34, 62],
        dateOffset,
      }),
    ],
    buildRake: (coaches) => [
      { position: 0, code: 'ENG', classCode: 'LOCO', isPassengerCoach: false },
      { position: 1, code: 'GRD', classCode: 'SLR', isPassengerCoach: false },
      ...coaches.map((c, i) => ({
        position: i + 2,
        code: c.coachName,
        classCode: c.classCode,
        vacantCount: c.vacantCount,
        totalBerths: c.totalBerths,
        isPassengerCoach: true,
      })),
      { position: coaches.length + 2, code: 'GN', classCode: 'GEN', isPassengerCoach: false },
      { position: coaches.length + 3, code: 'PWR', classCode: 'EOG', isPassengerCoach: false },
    ],
  },
  {
    trainNo: '12951',
    trainName: 'MUMBAI TEJAS RAJDHANI (DEMO)',
    defaultStation: 'MMCT',
    destination: 'NDLS',
    chartingStation: 'MMCT',
    partialStop: 'BRC',
    runningDays: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    classes: ['1A', '2A', '3A'],
    route: [
      { code: 'MMCT', name: 'MUMBAI CENTRAL', arrival: 'Source', departure: '17:00', halt: '-', distanceKm: 0, day: 1, platform: '1' },
      { code: 'BVI', name: 'BORIVALI', arrival: '17:22', departure: '17:24', halt: '2m', distanceKm: 30, day: 1, platform: '6' },
      { code: 'ST', name: 'SURAT', arrival: '19:43', departure: '19:48', halt: '5m', distanceKm: 263, day: 1, platform: '1' },
      { code: 'BRC', name: 'VADODARA JN', arrival: '21:08', departure: '21:18', halt: '10m', distanceKm: 392, day: 1, platform: '2' },
      { code: 'RTM', name: 'RATLAM JN', arrival: '00:25', departure: '00:28', halt: '3m', distanceKm: 653, day: 2, platform: '4' },
      { code: 'KOTA', name: 'KOTA JN', arrival: '03:15', departure: '03:20', halt: '5m', distanceKm: 920, day: 2, platform: '1' },
      { code: 'NDLS', name: 'NEW DELHI', arrival: '08:32', departure: 'Dest', halt: '-', distanceKm: 1386, day: 2, platform: '3' },
    ],
    coaches: (fromStation, dateOffset) => [
      buildCoach({
        coachName: 'H1',
        classCode: '1A',
        totalBerths: 24,
        coachPosition: 2,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'KOTA',
        fullIndices: [2, 9],
        partialIndices: [18],
        dateOffset,
      }),
      buildCoach({
        coachName: 'A1',
        classCode: '2A',
        totalBerths: 54,
        coachPosition: 3,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'BRC',
        fullIndices: [5, 16, 28, 42],
        partialIndices: [10, 31],
        dateOffset,
      }),
      buildCoach({
        coachName: 'B1',
        classCode: '3A',
        totalBerths: 72,
        coachPosition: 4,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'RTM',
        fullIndices: [3, 14, 25, 36, 49, 64],
        partialIndices: [7, 21, 58],
        dateOffset,
      }),
    ],
    buildRake: (coaches) => [
      { position: 0, code: 'ENG', classCode: 'LOCO', isPassengerCoach: false },
      { position: 1, code: 'EOG', classCode: 'EOG', isPassengerCoach: false },
      ...coaches.map((c, i) => ({
        position: i + 2,
        code: c.coachName,
        classCode: c.classCode,
        vacantCount: c.vacantCount,
        totalBerths: c.totalBerths,
        isPassengerCoach: true,
      })),
      { position: coaches.length + 2, code: 'PWR', classCode: 'EOG', isPassengerCoach: false },
    ],
  },
  {
    trainNo: '12303',
    trainName: 'POORVA EXPRESS (DEMO)',
    defaultStation: 'PNBE',
    destination: 'NDLS',
    chartingStation: 'JSME',
    partialStop: 'CNB',
    runningDays: ['MON', 'TUE', 'FRI', 'SAT'],
    classes: ['1A', '2A', '3A', 'SL'],
    route: [
      { code: 'HWH', name: 'HOWRAH JN', arrival: 'Source', departure: '08:00', halt: '-', distanceKm: 0, day: 1, platform: '9' },
      { code: 'JSME', name: 'JASIDIH JN', arrival: '12:25', departure: '12:30', halt: '5m', distanceKm: 321, day: 1, platform: '1' },
      { code: 'KIUL', name: 'KIUL JN', arrival: '14:15', departure: '14:20', halt: '5m', distanceKm: 420, day: 1, platform: '3' },
      { code: 'PNBE', name: 'PATNA JN', arrival: '16:05', departure: '16:15', halt: '10m', distanceKm: 544, day: 1, platform: '4' },
      { code: 'DDU', name: 'PT DEEN DAYAL UPADHYAYA', arrival: '19:20', departure: '19:30', halt: '10m', distanceKm: 756, day: 1, platform: '2' },
      { code: 'CNB', name: 'KANPUR CENTRAL', arrival: '00:05', departure: '00:10', halt: '5m', distanceKm: 1103, day: 2, platform: '5' },
      { code: 'NDLS', name: 'NEW DELHI', arrival: '06:05', departure: 'Dest', halt: '-', distanceKm: 1543, day: 2, platform: '8' },
    ],
    coaches: (fromStation, dateOffset) => [
      buildCoach({
        coachName: 'A1',
        classCode: '2A',
        totalBerths: 54,
        coachPosition: 2,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'CNB',
        fullIndices: [6, 17, 32],
        partialIndices: [12, 41],
        dateOffset,
      }),
      buildCoach({
        coachName: 'B1',
        classCode: '3A',
        totalBerths: 72,
        coachPosition: 3,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'DDU',
        fullIndices: [5, 19, 34, 48, 62],
        partialIndices: [11, 26, 53],
        dateOffset,
      }),
      buildCoach({
        coachName: 'S4',
        classCode: 'SL',
        totalBerths: 72,
        coachPosition: 4,
        fromStation,
        toStation: 'NDLS',
        partialStation: 'CNB',
        fullIndices: [16, 21, 22, 23, 25, 26, 29, 30, 31],
        partialIndices: [24],
        dateOffset,
      }),
    ],
    buildRake: (coaches) => [
      { position: 0, code: 'ENG', classCode: 'LOCO', isPassengerCoach: false },
      { position: 1, code: 'GRD', classCode: 'SLR', isPassengerCoach: false },
      ...coaches.map((c, i) => ({
        position: i + 2,
        code: c.coachName,
        classCode: c.classCode,
        vacantCount: c.vacantCount,
        totalBerths: c.totalBerths,
        isPassengerCoach: true,
      })),
      { position: coaches.length + 2, code: 'PWR', classCode: 'EOG', isPassengerCoach: false },
    ],
  },
];

export function searchDemoTrainsByQuery(queryText = '') {
  const q = String(queryText).trim().toLowerCase();
  if (!q) return DEMO_TRAINS;
  return DEMO_TRAINS.filter(
    (t) =>
      t.trainNo.toLowerCase().includes(q) ||
      t.trainName.toLowerCase().includes(q)
  );
}

export function findDemoTrainsBetweenStations(fromCode, toCode) {
  const from = String(fromCode ?? '').trim().toUpperCase();
  const to = String(toCode ?? '').trim().toUpperCase();
  if (!from || !to) return [];

  return DEMO_TRAINS.filter((train) => {
    const fromIdx = train.route.findIndex((s) => s.code === from);
    const toIdx = train.route.findIndex((s) => s.code === to);
    return fromIdx !== -1 && toIdx !== -1 && fromIdx < toIdx;
  }).map((train) => {
    const fromStop = train.route.find((s) => s.code === from);
    const toStop = train.route.find((s) => s.code === to);
    return {
      trainNo: train.trainNo,
      trainName: train.trainName,
      from: fromStop,
      to: toStop,
      runningDays: train.runningDays,
      classes: train.classes,
    };
  });
}

/**
 * Returns a normalized DEMO chart response. Never makes external network calls.
 * @param {{ trainNo?: string, date?: string, boardingStation?: string }} [params]
 */
export function getDemoChart(params = {}) {
  const requestedTrain = String(params.trainNo ?? '12393').trim() || '12393';
  const matched =
    DEMO_TRAINS.find((t) => t.trainNo === requestedTrain) ?? DEMO_TRAINS[0];

  const journeyDate = String(params.date ?? '').trim() || getLocalTodayISO();
  const boardingStation =
    String(params.boardingStation ?? '').trim().toUpperCase() || matched.defaultStation;

  const dayNumber = Number(journeyDate.split('-')[2] ?? 0);
  const dateOffset = Number.isFinite(dayNumber) ? dayNumber % 11 : 0;

  const coaches = matched.coaches(boardingStation, dateOffset);
  const rakeComposition = matched.buildRake(coaches);
  const dateWiseAvailability = buildDateWiseAvailability(journeyDate, coaches);

  return {
    success: true,
    source: 'demo',
    cached: false,
    trainNo: matched.trainNo,
    trainName: matched.trainName,
    journeyDate,
    boardingStation,
    chartingStation: matched.chartingStation,
    runningDays: matched.runningDays,
    route: matched.route,
    chartStatus: 'PREPARED',
    lastUpdated: new Date().toISOString(),
    coaches,
    rakeComposition,
    dateWiseAvailability,
    meta: {
      provider: 'kv-railway-local-demo',
      disclaimer: 'DEMO DATA — Simulated Indian Railways reservation chart for demonstration.',
    },
  };
}
