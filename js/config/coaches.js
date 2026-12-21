/**
 * Declarative Indian Railways Coach Layout Registry (inspired by etrain.info seat maps).
 * Supports 1A (Cabin/Coupe), 2A (4+2), 3A (6+2), 3E (6+2, 80-berth), and SL (6+2).
 */
export const COACH_LAYOUT_CONFIGS = {
  '1A': {
    classCode: '1A',
    displayName: 'AC First Class (1A)',
    shortLabel: '1A',
    defaultCapacity: 24,
    layoutType: 'CABIN_COUPE',
    compartments: [
      { label: 'Cabin A', kind: 'CABIN', berths: [1, 2, 3, 4], types: ['LB', 'UB', 'LB', 'UB'] },
      { label: 'Cabin B', kind: 'CABIN', berths: [5, 6, 7, 8], types: ['LB', 'UB', 'LB', 'UB'] },
      { label: 'Coupe C', kind: 'COUPE', berths: [9, 10], types: ['LB', 'UB'] },
      { label: 'Coupe D', kind: 'COUPE', berths: [11, 12], types: ['LB', 'UB'] },
      { label: 'Coupe E', kind: 'COUPE', berths: [13, 14], types: ['LB', 'UB'] },
      { label: 'Cabin F', kind: 'CABIN', berths: [15, 16, 17, 18], types: ['LB', 'UB', 'LB', 'UB'] },
      { label: 'Cabin G', kind: 'CABIN', berths: [19, 20, 21, 22], types: ['LB', 'UB', 'LB', 'UB'] },
      { label: 'Coupe H', kind: 'COUPE', berths: [23, 24], types: ['LB', 'UB'] },
    ],
    facilities: {
      top: ['Toilet (Western)', 'Toilet (Indian)'],
      bottom: ['Attendant Chamber', 'Toilet (Indian)'],
    },
  },
  '2A': {
    classCode: '2A',
    displayName: 'AC 2 Tier (2A)',
    shortLabel: '2A',
    defaultCapacity: 54,
    layoutType: 'BAY_4_2',
    totalBays: 9,
    mainBerthsPerBay: 4,
    sideBerthsPerBay: 2,
    mainPattern: ['LB', 'UB', 'LB', 'UB'],
    sidePattern: ['SL', 'SU'],
    emergencyBays: [3, 7],
    facilities: {
      top: ['Toilet (Western)', 'Store / Pantry'],
      bottom: ['Toilet (Indian)', 'Toilet (Indian)'],
    },
  },
  '3A': {
    classCode: '3A',
    displayName: 'AC 3 Tier (3A)',
    shortLabel: '3A',
    defaultCapacity: 72,
    layoutType: 'BAY_6_2',
    totalBays: 9,
    mainBerthsPerBay: 6,
    sideBerthsPerBay: 2,
    mainPattern: ['LB', 'MB', 'UB', 'LB', 'MB', 'UB'],
    sidePattern: ['SL', 'SU'],
    emergencyBays: [3, 7],
    facilities: {
      top: ['Toilet (Western)', 'Store'],
      bottom: ['Attendant', 'Toilet (Indian)'],
    },
  },
  '3E': {
    classCode: '3E',
    displayName: 'AC 3 Economy (3E)',
    shortLabel: '3E',
    defaultCapacity: 80,
    layoutType: 'BAY_6_2',
    totalBays: 10,
    mainBerthsPerBay: 6,
    sideBerthsPerBay: 2,
    mainPattern: ['LB', 'MB', 'UB', 'LB', 'MB', 'UB'],
    sidePattern: ['SL', 'SU'],
    emergencyBays: [3, 8],
    facilities: {
      top: ['Toilet (Western)', 'Mini Pantry'],
      bottom: ['Toilet (Indian)', 'Toilet (Indian)'],
    },
  },
  SL: {
    classCode: 'SL',
    displayName: 'Sleeper Class (SL)',
    shortLabel: 'SL',
    defaultCapacity: 72,
    layoutType: 'BAY_6_2',
    totalBays: 9,
    mainBerthsPerBay: 6,
    sideBerthsPerBay: 2,
    mainPattern: ['LB', 'MB', 'UB', 'LB', 'MB', 'UB'],
    sidePattern: ['SL', 'SU'],
    emergencyBays: [3, 7],
    facilities: {
      top: ['Toilet (Western)', 'Toilet (Indian)'],
      bottom: ['Toilet (Indian)', 'Toilet (Indian)'],
    },
  },
};

export function getCoachLayoutConfig(classCode) {
  return COACH_LAYOUT_CONFIGS[classCode] ?? COACH_LAYOUT_CONFIGS['3A'];
}
