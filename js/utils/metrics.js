/**
 * Computes aggregate KPIs and class-wise breakdown from a normalized chart response.
 * @param {object|null} chartData
 */
export function computeChartMetrics(chartData) {
  const coaches = Array.isArray(chartData?.coaches) ? chartData.coaches : [];
  let totalBerths = 0;
  let fullVacant = 0;
  let partialVacant = 0;
  let occupied = 0;
  let unknown = 0;

  const classMap = new Map();

  for (const coach of coaches) {
    const classCode = coach.classCode || 'UNKNOWN';
    if (!classMap.has(classCode)) {
      classMap.set(classCode, {
        classCode,
        coaches: 0,
        totalBerths: 0,
        fullVacant: 0,
        partialVacant: 0,
        occupied: 0,
      });
    }
    const cls = classMap.get(classCode);
    cls.coaches += 1;

    const berths = Array.isArray(coach.berths) ? coach.berths : [];
    for (const berth of berths) {
      totalBerths += 1;
      cls.totalBerths += 1;
      if (berth.status === 'FULL') {
        fullVacant += 1;
        cls.fullVacant += 1;
      } else if (berth.status === 'PARTIAL') {
        partialVacant += 1;
        cls.partialVacant += 1;
      } else if (berth.status === 'OCCUPIED') {
        occupied += 1;
        cls.occupied += 1;
      } else {
        unknown += 1;
      }
    }
  }

  const totalVacant = fullVacant + partialVacant;
  const occupancyPercent =
    totalBerths > 0 ? Math.round((occupied / totalBerths) * 100) : 0;

  return {
    totalCoaches: coaches.length,
    totalBerths,
    fullVacant,
    partialVacant,
    totalVacant,
    occupied,
    unknown,
    occupancyPercent,
    classBreakdown: Array.from(classMap.values()),
  };
}
