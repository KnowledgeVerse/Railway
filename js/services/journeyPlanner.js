/**
 * Smart Berth & Coach-Continuity Journey Planner
 * Ranks options for a From -> To journey:
 * 1. DIRECT: Single berth covering 100% of From -> To.
 * 2. SAME_COACH_CONTINUITY: Stay in the SAME coach, switch between 2 berths
 *    (0-gap full coverage first, then minimal uncovered gap / highest coverage %).
 * 3. PARTIAL_BEST: Longest single-berth coverage when full continuity is unavailable.
 */
export function planSmartBerthOptions(chartData, fromCode, toCode) {
  const route = Array.isArray(chartData?.route) ? chartData.route : [];
  const coaches = Array.isArray(chartData?.coaches) ? chartData.coaches : [];

  if (route.length < 2 || coaches.length === 0) {
    return { fromCode, toCode, totalStops: 0, direct: [], sameCoachSplit: [], partialBest: [] };
  }

  const indexMap = new Map(route.map((stop, idx) => [stop.code, idx]));
  const fromIdx = indexMap.get(fromCode);
  const toIdx = indexMap.get(toCode);

  if (fromIdx === undefined || toIdx === undefined || fromIdx >= toIdx) {
    return { fromCode, toCode, totalStops: 0, direct: [], sameCoachSplit: [], partialBest: [] };
  }

  const totalStops = toIdx - fromIdx;
  const direct = [];
  const sameCoachSplit = [];
  const partialBest = [];

  for (const coach of coaches) {
    const overlappingSegments = [];

    for (const berth of coach.berths ?? []) {
      if (berth.status !== 'FULL' && berth.status !== 'PARTIAL') continue;
      const bFrom = indexMap.get(berth.from);
      const bTo = indexMap.get(berth.to);
      if (bFrom === undefined || bTo === undefined || bFrom >= bTo) continue;

      const clampedFrom = Math.max(fromIdx, bFrom);
      const clampedTo = Math.min(toIdx, bTo);
      if (clampedFrom >= clampedTo) continue;

      const covered = clampedTo - clampedFrom;
      const coveragePercent = Math.round((covered / totalStops) * 100);

      if (clampedFrom === fromIdx && clampedTo === toIdx) {
        direct.push({
          tier: 'DIRECT',
          coachName: coach.coachName,
          classCode: coach.classCode,
          berthNo: berth.berthNo,
          berthType: berth.type,
          from: route[clampedFrom].code,
          to: route[clampedTo].code,
          coveragePercent: 100,
          gapStops: 0,
          switches: 0,
        });
      } else {
        overlappingSegments.push({
          berthNo: berth.berthNo,
          berthType: berth.type,
          clampedFrom,
          clampedTo,
          fromCode: route[clampedFrom].code,
          toCode: route[clampedTo].code,
          covered,
          coveragePercent,
        });
      }
    }

    // Build Same-Coach 2-Berth Continuity pairs
    let bestSplitForCoach = null;
    for (let i = 0; i < overlappingSegments.length; i += 1) {
      const first = overlappingSegments[i];
      for (let j = 0; j < overlappingSegments.length; j += 1) {
        if (i === j) continue;
        const second = overlappingSegments[j];
        if (first.berthNo === second.berthNo) continue;
        if (first.clampedFrom >= second.clampedTo || second.clampedFrom < first.clampedFrom) {
          continue;
        }

        // Calculate union of covered stop intervals [clampedFrom, clampedTo]
        const coveredSet = new Set();
        for (let s = first.clampedFrom; s < first.clampedTo; s += 1) coveredSet.add(s);
        for (let s = second.clampedFrom; s < second.clampedTo; s += 1) coveredSet.add(s);

        const coveredStops = coveredSet.size;
        const gapStops = totalStops - coveredStops;
        const coveragePercent = Math.round((coveredStops / totalStops) * 100);

        if (coveredStops <= Math.max(first.covered, second.covered)) {
          continue; // second berth doesn't extend coverage
        }

        const candidate = {
          tier: 'SAME_COACH_CONTINUITY',
          coachName: coach.coachName,
          classCode: coach.classCode,
          firstBerth: first,
          secondBerth: second,
          switchStation: first.toCode,
          gapStops,
          coveragePercent,
          switches: 1,
        };

        if (
          !bestSplitForCoach ||
          candidate.coveragePercent > bestSplitForCoach.coveragePercent ||
          (candidate.coveragePercent === bestSplitForCoach.coveragePercent &&
            candidate.gapStops < bestSplitForCoach.gapStops)
        ) {
          bestSplitForCoach = candidate;
        }
      }
    }

    if (bestSplitForCoach) {
      sameCoachSplit.push(bestSplitForCoach);
    }

    for (const seg of overlappingSegments) {
      if (seg.coveragePercent >= 35) {
        partialBest.push({
          tier: 'PARTIAL_BEST',
          coachName: coach.coachName,
          classCode: coach.classCode,
          berthNo: seg.berthNo,
          berthType: seg.berthType,
          from: seg.fromCode,
          to: seg.toCode,
          coveragePercent: seg.coveragePercent,
          gapStops: totalStops - seg.covered,
        });
      }
    }
  }

  sameCoachSplit.sort(
    (a, b) => b.coveragePercent - a.coveragePercent || a.gapStops - b.gapStops
  );
  partialBest.sort(
    (a, b) => b.coveragePercent - a.coveragePercent || a.gapStops - b.gapStops
  );

  return {
    fromCode,
    toCode,
    totalStops,
    direct,
    sameCoachSplit,
    partialBest: partialBest.slice(0, 8),
  };
}
