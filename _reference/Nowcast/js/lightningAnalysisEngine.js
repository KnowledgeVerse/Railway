/**
 * lightningAnalysisEngine.js (v2.0)
 * Comprehensive Lightning Intelligence, Hierarchical State, District & Block Aggregation,
 * Convex Hull Storm Cell Clustering, and Movement Vector Tracking Engine.
 * SWFC Nowcast System - Patna IMD & All-India Weather Support
 */

(function (window) {
  'use strict';

  const LightningAnalysisEngine = {
    // Cached GeoJSON references
    biharSubdistrictsGeoJSON: null,
    indiaSubdistrictsGeoJSON: null,
    biharDistrictsGeoJSON: null,
    indiaDistrictsGeoJSON: null,
    indiaStatesGeoJSON: null,

    // Precomputed bounding boxes for ultra-fast point-in-polygon
    subdistrictSpatialIndex: [],
    districtSpatialIndex: [],

    // Layer groups references for Leaflet maps
    activeMap: null,
    clusterLayerGroup: null,
    vectorLayerGroup: null,
    hudElement: null,

    // Settings
    showClusters: true,
    showMovement: true,

    // Current active analysis state
    lastAnalysis: null,
    activeTab: 'states', // 'states', 'districts', 'blocks', 'strikes', 'movement'
    selectedStateFilter: 'ALL',

    /**
     * Initialize GeoJSON data for block/district/state resolution
     */
    async init(options = {}) {
      if (options.biharGeoJSON) {
        this.setSubdistrictsGeoJSON(options.biharGeoJSON, 'Bihar');
      }
      if (options.indiaGeoJSON) {
        this.setSubdistrictsGeoJSON(options.indiaGeoJSON, 'India');
      }
      await this.loadDefaultGeoJSON();
    },

    async loadDefaultGeoJSON() {
      // 1. Try loading Bihar Subdistricts (Blocks)
      try {
        let res = await fetch('geojson/BIHAR_SUBDISTRICTS.geojson');
        if (!res.ok) res = await fetch('data/bihar_subdistricts_wgs84.json');
        if (!res.ok) res = await fetch('Geojson/Bihar/BIHAR_SUBDISTRICTS.geojson');
        if (res.ok) {
          const geoData = await res.json();
          this.setSubdistrictsGeoJSON(geoData, 'Bihar');
        }
      } catch (err) {
        console.warn('[LightningEngine] Bihar subdistricts load notice:', err.message);
      }

      // 2. Try loading India Subdistricts (Lazy or if available)
      try {
        let res = await fetch('india/INDIAN_SUB_DISTRICTS.geojson');
        if (!res.ok) res = await fetch('Geojson/India/INDIAN_SUB_DISTRICTS.geojson');
        if (res.ok) {
          const geoData = await res.json();
          this.setSubdistrictsGeoJSON(geoData, 'India');
        }
      } catch (err) {
        console.warn('[LightningEngine] India subdistricts load notice:', err.message);
      }
    },

    setSubdistrictsGeoJSON(geoData, region = 'Bihar') {
      if (!geoData || !geoData.features) return;
      if (region.toLowerCase() === 'bihar') {
        this.biharSubdistrictsGeoJSON = geoData;
      } else {
        this.indiaSubdistrictsGeoJSON = geoData;
      }
      this.buildSpatialIndex(geoData, region);
    },

    /**
     * Precompute bounding boxes for ray-casting Point-In-Polygon optimization
     */
    buildSpatialIndex(geoData, region = 'Bihar') {
      if (!geoData || !geoData.features) return;
      const index = [];
      geoData.features.forEach((feat, idx) => {
        if (!feat.geometry || !feat.geometry.coordinates) return;
        const coords = feat.geometry.coordinates;

        let minLat = 90, maxLat = -90, minLng = 180, maxLng = -180;
        function scan(c) {
          if (typeof c[0] === 'number') {
            const lng = c[0], lat = c[1];
            if (lat < minLat) minLat = lat;
            if (lat > maxLat) maxLat = lat;
            if (lng < minLng) minLng = lng;
            if (lng > maxLng) maxLng = lng;
          } else {
            for (let i = 0; i < c.length; i++) scan(c[i]);
          }
        }
        scan(coords);

        const p = feat.properties || {};
        const stateName = (p.stname || p.STATE || p.State || p.s_name || (region === 'Bihar' ? 'Bihar' : '')).trim();
        const distName = (p.dtname || p.DISTRICT || p.District || p.D_NAME || '').trim();
        const blockName = (p.sdtname || p.SUB_DISTRICT || p.Sub_District || p.block || p.Block || p.TEHSIL || '').trim();

        index.push({
          featIdx: idx,
          minLat, maxLat, minLng, maxLng,
          stateName: stateName || (region === 'Bihar' ? 'Bihar' : 'India'),
          dtname: distName,
          sdtname: blockName,
          feature: feat
        });
      });

      if (region.toLowerCase() === 'bihar') {
        // Prepend Bihar index so local queries check it first
        this.subdistrictSpatialIndex = index.concat(this.subdistrictSpatialIndex);
      } else {
        this.subdistrictSpatialIndex = this.subdistrictSpatialIndex.concat(index);
      }
    },

    /**
     * Fast Ray-Casting Point In Polygon
     */
    pointInPolygon(point, polygon) {
      const x = point[0], y = point[1];
      let inside = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const xi = polygon[i][0], yi = polygon[i][1];
        const xj = polygon[j][0], yj = polygon[j][1];
        const intersect = ((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
        if (intersect) inside = !inside;
      }
      return inside;
    },

    resolveBlock(lat, lng) {
      if (!this.subdistrictSpatialIndex || this.subdistrictSpatialIndex.length === 0) {
        return null;
      }
      for (let i = 0; i < this.subdistrictSpatialIndex.length; i++) {
        const item = this.subdistrictSpatialIndex[i];
        if (lat >= item.minLat && lat <= item.maxLat && lng >= item.minLng && lng <= item.maxLng) {
          const geom = item.feature.geometry;
          if (geom.type === 'Polygon') {
            if (this.pointInPolygon([lng, lat], geom.coordinates[0])) {
              return { state: item.stateName, district: item.dtname, block: item.sdtname };
            }
          } else if (geom.type === 'MultiPolygon') {
            for (let k = 0; k < geom.coordinates.length; k++) {
              if (this.pointInPolygon([lng, lat], geom.coordinates[k][0])) {
                return { state: item.stateName, district: item.dtname, block: item.sdtname };
              }
            }
          }
        }
      }
      return null;
    },

    /**
     * Perform Deep Lightning Analysis on Strikes Array
     * Aggregates:
     * - State-wise (stateMap)
     * - District-wise (districtMap)
     * - Block-wise (blocksList)
     * - Storm Cell Clusters & Vectors
     */
    analyze(strikes) {
      if (!Array.isArray(strikes)) strikes = [];

      let totalStrikes = 0;
      let totalRed = 0, totalYellow = 0, totalGreen = 0, totalArchived = 0;
      const stateMap = {};
      const districtMap = {};
      const validPoints = [];

      const isIndiaContext = window.location.pathname.toLowerCase().includes('india');

      strikes.forEach(s => {
        const lat = Number(s.latitude !== undefined ? s.latitude : (s.lat !== undefined ? s.lat : (s.latitude_deg || 0)));
        const lng = Number(s.longitude !== undefined ? s.longitude : (s.lng !== undefined ? s.lng : (s.longitude_deg || 0)));
        if (isNaN(lat) || isNaN(lng) || lat === 0 || lng === 0) return;

        totalStrikes++;
        const tier = s.age_category || (s.tier || 'red');
        if (tier === 'red') totalRed++;
        else if (tier === 'yellow') totalYellow++;
        else if (tier === 'green') totalGreen++;
        else totalArchived++;

        // Auto-resolve State, District, Block if missing or generic
        let resolvedBlock = s.block;
        let resolvedDistrict = s.district;
        let resolvedState = s.state;

        if (!resolvedBlock || resolvedBlock === '-' || resolvedBlock.toLowerCase() === 'unknown') {
          const matched = this.resolveBlock(lat, lng);
          if (matched) {
            resolvedBlock = matched.block;
            if (!resolvedDistrict || resolvedDistrict === 'Other' || resolvedDistrict.includes('Region')) {
              resolvedDistrict = matched.district;
            }
            if (!resolvedState || resolvedState === 'Other') {
              resolvedState = matched.state;
            }
            s.block = resolvedBlock;
            s.district = resolvedDistrict;
            s.state = resolvedState;
          }
        }

        if (!resolvedState || resolvedState === 'Other') {
          resolvedState = isIndiaContext ? (s.state || 'General Region') : 'Bihar';
        }
        if (!resolvedDistrict || resolvedDistrict === 'Other') {
          resolvedDistrict = 'Active Weather Zone';
        }

        const stateKey = resolvedState.trim().toUpperCase();
        const distKey = `${stateKey}__${(resolvedDistrict || 'Unknown').trim().toUpperCase()}`;
        const blockKey = (resolvedBlock || 'Unclassified Block').trim();

        // 1. State Mapping
        if (!stateMap[stateKey]) {
          stateMap[stateKey] = {
            stateName: resolvedState,
            total: 0,
            red: 0,
            yellow: 0,
            green: 0,
            archived: 0,
            districts: {},
            blocksCount: 0,
            lats: [],
            lngs: []
          };
        }
        const stData = stateMap[stateKey];
        stData.total++;
        if (tier === 'red') stData.red++;
        else if (tier === 'yellow') stData.yellow++;
        else if (tier === 'green') stData.green++;
        else stData.archived++;
        stData.lats.push(lat);
        stData.lngs.push(lng);

        // 2. District Mapping
        if (!districtMap[distKey]) {
          districtMap[distKey] = {
            stateName: resolvedState,
            districtName: resolvedDistrict || 'Unknown',
            total: 0,
            red: 0,
            yellow: 0,
            green: 0,
            archived: 0,
            blocks: {},
            lats: [],
            lngs: []
          };
        }

        const dData = districtMap[distKey];
        dData.total++;
        if (tier === 'red') dData.red++;
        else if (tier === 'yellow') dData.yellow++;
        else if (tier === 'green') dData.green++;
        else dData.archived++;
        dData.lats.push(lat);
        dData.lngs.push(lng);

        // Link district to state
        if (!stData.districts[distKey]) {
          stData.districts[distKey] = dData;
        }

        // 3. Block Mapping
        if (!dData.blocks[blockKey]) {
          dData.blocks[blockKey] = {
            stateName: resolvedState,
            districtName: resolvedDistrict,
            blockName: blockKey,
            total: 0,
            red: 0,
            yellow: 0,
            green: 0,
            archived: 0,
            lats: [],
            lngs: []
          };
        }

        const bData = dData.blocks[blockKey];
        bData.total++;
        if (tier === 'red') bData.red++;
        else if (tier === 'yellow') bData.yellow++;
        else if (tier === 'green') bData.green++;
        else bData.archived++;
        bData.lats.push(lat);
        bData.lngs.push(lng);

        validPoints.push({
          id: s.id || `stk_${validPoints.length + 1}`,
          lat,
          lng,
          time: s.stroke_time || s.time || (s.timestamp ? new Date(s.timestamp).toLocaleTimeString('en-IN') : 'Live'),
          tier,
          state: resolvedState,
          district: resolvedDistrict,
          block: resolvedBlock,
          intensity: s.intensity_ka || 0,
          raw: s
        });
      });

      // Prepare sorted District list
      const districtList = Object.values(districtMap).map(d => {
        const blocksList = Object.values(d.blocks).sort((a, b) => b.total - a.total);
        const centerLat = d.lats.reduce((a, b) => a + b, 0) / (d.lats.length || 1);
        const centerLng = d.lngs.reduce((a, b) => a + b, 0) / (d.lngs.length || 1);
        const threatLevel = d.red >= 10 ? 'Severe' : (d.red > 0 ? 'High' : (d.yellow > 0 ? 'Moderate' : 'Low'));
        return {
          ...d,
          blocksCount: blocksList.length,
          blocksList,
          centerLat,
          centerLng,
          threatLevel
        };
      }).sort((a, b) => b.total - a.total);

      // Prepare sorted State list
      const stateList = Object.values(stateMap).map(st => {
        const dList = Object.values(st.districts).sort((a, b) => b.total - a.total);
        let blocksCount = 0;
        dList.forEach(d => { blocksCount += Object.keys(d.blocks || {}).length; });
        const centerLat = st.lats.reduce((a, b) => a + b, 0) / (st.lats.length || 1);
        const centerLng = st.lngs.reduce((a, b) => a + b, 0) / (st.lngs.length || 1);
        const threatLevel = st.red >= 15 ? 'Severe' : (st.red > 0 ? 'High' : (st.yellow > 0 ? 'Moderate' : 'Low'));
        return {
          ...st,
          districtsCount: dList.length,
          blocksCount,
          districtsList: dList,
          centerLat,
          centerLng,
          threatLevel
        };
      }).sort((a, b) => b.total - a.total);

      // Compute Total Affected Blocks Count across all districts & Flat Block list
      let totalBlocksCount = 0;
      const allBlocksList = [];
      districtList.forEach(d => {
        totalBlocksCount += d.blocksCount;
        d.blocksList.forEach(b => {
          const centerLat = b.lats.reduce((a, c) => a + c, 0) / (b.lats.length || 1);
          const centerLng = b.lngs.reduce((a, c) => a + c, 0) / (b.lngs.length || 1);
          allBlocksList.push({
            ...b,
            centerLat,
            centerLng,
            threatLevel: b.red >= 5 ? 'Severe' : (b.red > 0 ? 'High' : (b.yellow > 0 ? 'Moderate' : 'Low'))
          });
        });
      });
      allBlocksList.sort((a, b) => b.total - a.total);

      // Storm Movement & Spatial Clustering
      const clusterData = this.computeStormClustersAndMovement(validPoints);

      const result = {
        totalStrikes,
        totalRed,
        totalYellow,
        totalGreen,
        totalArchived,
        totalStatesCount: stateList.length,
        totalDistrictsCount: districtList.length,
        totalBlocksCount,
        stateList,
        districtList,
        allBlocksList,
        validPoints,
        movement: clusterData.movement,
        clusters: clusterData.clusters,
        dominantThreat: totalRed >= 20 ? 'Extreme Warning' : (totalRed >= 5 ? 'High Alert' : (totalYellow > 0 ? 'Moderate Alert' : 'Advisory')),
        analyzedAt: new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour12: false }) + ' IST'
      };

      this.lastAnalysis = result;
      return result;
    },

    /**
     * Compute Monotone Chain 2D Convex Hull
     */
    computeConvexHull(points) {
      if (points.length < 3) return points;
      const pts = points.slice().sort((a, b) => a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]);

      function cross(o, a, b) {
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
      }

      const lower = [];
      for (let i = 0; i < pts.length; i++) {
        while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pts[i]) <= 0) {
          lower.pop();
        }
        lower.push(pts[i]);
      }

      const upper = [];
      for (let i = pts.length - 1; i >= 0; i--) {
        while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pts[i]) <= 0) {
          upper.pop();
        }
        upper.push(pts[i]);
      }

      upper.pop();
      lower.pop();
      return lower.concat(upper);
    },

    /**
     * Buffer Convex Hull coordinates outwards slightly for smooth map presentation
     */
    bufferHull(hullCoords, bufferDeg = 0.05) {
      if (hullCoords.length === 0) return [];
      if (hullCoords.length < 3) {
        const lat = hullCoords[0][0], lng = hullCoords[0][1];
        return [
          [lat + bufferDeg, lng],
          [lat, lng + bufferDeg * 1.1],
          [lat - bufferDeg, lng],
          [lat, lng - bufferDeg * 1.1]
        ];
      }

      let cLat = 0, cLng = 0;
      hullCoords.forEach(pt => { cLat += pt[0]; cLng += pt[1]; });
      cLat /= hullCoords.length;
      cLng /= hullCoords.length;

      return hullCoords.map(pt => {
        const dLat = pt[0] - cLat;
        const dLng = pt[1] - cLng;
        const dist = Math.sqrt(dLat * dLat + dLng * dLng) || 1;
        return [
          Number((pt[0] + (dLat / dist) * bufferDeg).toFixed(5)),
          Number((pt[1] + (dLng / dist) * bufferDeg).toFixed(5))
        ];
      });
    },

    computeBearing(lat1, lng1, lat2, lng2) {
      const toRad = deg => deg * Math.PI / 180;
      const toDeg = rad => rad * 180 / Math.PI;

      const phi1 = toRad(lat1);
      const phi2 = toRad(lat2);
      const deltaLambda = toRad(lng2 - lng1);

      const y = Math.sin(deltaLambda) * Math.cos(phi2);
      const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
      let brng = toDeg(Math.atan2(y, x));
      return (brng + 360) % 360;
    },

    bearingToCardinal(bearing) {
      const cardinals = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
      const index = Math.round(bearing / 22.5) % 16;
      return cardinals[index];
    },

    haversineDistanceKm(lat1, lon1, lat2, lon2) {
      const R = 6371;
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLon = (lon2 - lon1) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                Math.sin(dLon / 2) * Math.sin(dLon / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    },

    projectPoint(lat, lng, bearingDeg, distanceKm) {
      const R = 6371;
      const d = distanceKm / R;
      const brng = bearingDeg * Math.PI / 180;
      const lat1 = lat * Math.PI / 180;
      const lon1 = lng * Math.PI / 180;

      const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(brng));
      const lon2 = lon1 + Math.atan2(Math.sin(brng) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));

      return [
        Number((lat2 * 180 / Math.PI).toFixed(5)),
        Number((lon2 * 180 / Math.PI).toFixed(5))
      ];
    },

    /**
     * Storm Cell Clustering via DBSCAN-like spatial grid + Movement Vector calculation
     */
    computeStormClustersAndMovement(validPoints) {
      if (!validPoints || validPoints.length === 0) {
        return { clusters: [], movement: { hasMovement: false, direction: 'None' } };
      }

      // 1. Grid-based spatial clustering (0.2° ~22km cluster diameter)
      const grid = {};
      validPoints.forEach(p => {
        const gx = Math.floor(p.lng / 0.22);
        const gy = Math.floor(p.lat / 0.22);
        const key = `${gx}_${gy}`;
        if (!grid[key]) grid[key] = [];
        grid[key].push(p);
      });

      const clusters = [];
      Object.keys(grid).forEach((k, cIdx) => {
        const pts = grid[k];
        if (pts.length >= 3) {
          clusters.push({
            id: cIdx + 1,
            points: pts
          });
        }
      });

      const processedClusters = clusters.map(c => {
        const latLngs = c.points.map(p => [p.lat, p.lng]);
        const hull = this.computeConvexHull(latLngs);
        const buffered = this.bufferHull(hull, 0.05);

        let centerLat = 0, centerLng = 0;
        let redCount = 0, yellowCount = 0, greenCount = 0;
        c.points.forEach(p => {
          centerLat += p.lat;
          centerLng += p.lng;
          if (p.tier === 'red') redCount++;
          else if (p.tier === 'yellow') yellowCount++;
          else greenCount++;
        });
        centerLat /= c.points.length;
        centerLng /= c.points.length;

        return {
          clusterId: c.id,
          strikeCount: c.points.length,
          redCount,
          yellowCount,
          greenCount,
          centerLat,
          centerLng,
          polygonCoords: buffered
        };
      });

      // 2. Compute Movement Vector from Temporal Centroid Shift (<30m vs >30m)
      const recentPoints = validPoints.filter(p => p.tier === 'red');
      const pastPoints = validPoints.filter(p => p.tier === 'yellow' || p.tier === 'green' || p.tier === 'archived');

      let movement = {
        hasMovement: false,
        direction: 'Stationary Convection',
        bearingDeg: 0,
        cardinal: 'STN',
        speedKmH: 0,
        distanceKm: 0,
        confidence: 'Moderate',
        trend: 'Stationary Thunderstorm Activity',
        pastCentroid: null,
        recentCentroid: null,
        projectedVector: null,
        forecastDistricts: []
      };

      if (pastPoints.length > 0 && recentPoints.length > 0) {
        let pLat = 0, pLng = 0;
        pastPoints.forEach(p => { pLat += p.lat; pLng += p.lng; });
        pLat /= pastPoints.length;
        pLng /= pastPoints.length;

        let rLat = 0, rLng = 0;
        recentPoints.forEach(p => { rLat += p.lat; rLng += p.lng; });
        rLat /= recentPoints.length;
        rLng /= recentPoints.length;

        const distKm = this.haversineDistanceKm(pLat, pLng, rLat, rLng);

        if (distKm >= 3) {
          const bearing = this.computeBearing(pLat, pLng, rLat, rLng);
          const cardinal = this.bearingToCardinal(bearing);

          let speed = Math.round(distKm * 2.2);
          if (speed < 15) speed = 18;
          if (speed > 65) speed = 55;

          const pt30 = this.projectPoint(rLat, rLng, bearing, speed * 0.5);
          const pt60 = this.projectPoint(rLat, rLng, bearing, speed * 1.0);

          const coneL = this.projectPoint(rLat, rLng, (bearing - 18 + 360) % 360, speed * 0.9);
          const coneR = this.projectPoint(rLat, rLng, (bearing + 18) % 360, speed * 0.9);

          const forecastDistricts = [];
          const testDist1 = this.resolveBlock(pt30[0], pt30[1]);
          if (testDist1 && testDist1.district) forecastDistricts.push(testDist1.district + (testDist1.block ? ` (${testDist1.block})` : ''));
          const testDist2 = this.resolveBlock(pt60[0], pt60[1]);
          if (testDist2 && testDist2.district && !forecastDistricts.includes(testDist2.district)) {
            forecastDistricts.push(testDist2.district + (testDist2.block ? ` (${testDist2.block})` : ''));
          }

          movement = {
            hasMovement: true,
            direction: `Moving ${cardinal} (${Math.round(bearing)}°)`,
            cardinal,
            bearingDeg: Math.round(bearing),
            speedKmH: speed,
            distanceKm: Number(distKm.toFixed(1)),
            confidence: 'High (Dynamic Centroid Vector)',
            trend: recentPoints.length > pastPoints.length ? 'Intensifying & Propagating' : 'Steady Propagation',
            pastCentroid: [pLat, pLng],
            recentCentroid: [rLat, rLng],
            projectedVector: {
              start: [rLat, rLng],
              next30m: pt30,
              next60m: pt60,
              cone: [
                [rLat, rLng],
                coneL,
                pt60,
                coneR,
                [rLat, rLng]
              ]
            },
            forecastDistricts
          };
        }
      }

      return {
        clusters: processedClusters,
        movement
      };
    },

    /**
     * Map Rendering: Render Convex Hull Polygons & Movement Vectors on Leaflet Map
     */
    renderOnMap(map, analysisData) {
      if (!map || typeof L === 'undefined') return;
      this.activeMap = map;

      if (!this.clusterLayerGroup) {
        this.clusterLayerGroup = L.layerGroup().addTo(map);
      } else {
        this.clusterLayerGroup.clearLayers();
        if (this.showClusters && !map.hasLayer(this.clusterLayerGroup)) map.addLayer(this.clusterLayerGroup);
      }

      if (!this.vectorLayerGroup) {
        this.vectorLayerGroup = L.layerGroup().addTo(map);
      } else {
        this.vectorLayerGroup.clearLayers();
        if (this.showMovement && !map.hasLayer(this.vectorLayerGroup)) map.addLayer(this.vectorLayerGroup);
      }

      const data = analysisData || this.lastAnalysis;
      if (!data) return;

      // 1. Render Storm Cluster Polygons
      if (this.showClusters && data.clusters && data.clusters.length > 0) {
        data.clusters.forEach(cl => {
          if (!cl.polygonCoords || cl.polygonCoords.length < 3) return;

          const isSevere = cl.redCount > 5;
          const polyColor = isSevere ? '#ef4444' : '#f59e0b';

          const poly = L.polygon(cl.polygonCoords, {
            color: polyColor,
            weight: 2.2,
            opacity: 0.9,
            fillColor: polyColor,
            fillOpacity: 0.16,
            dashArray: '5, 5',
            className: 'animated-storm-polygon'
          });

          const popupContent = `
            <div style="font-family:'Inter',sans-serif; padding:4px;">
              <div style="display:flex;align-items:center;gap:6px;font-weight:800;color:${polyColor};border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:5px;margin-bottom:6px;">
                <i class="fas fa-bolt"></i> Active Storm Cell #${cl.clusterId}
              </div>
              <div style="font-size:11.5px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:3px;">
                <span>Total Cell Strikes:</span> <b style="color:#f8fafc;">${cl.strikeCount} ⚡</b>
              </div>
              <div style="font-size:11.5px;color:#cbd5e1;display:flex;justify-content:space-between;margin-bottom:3px;">
                <span>High Alert (&lt;30m):</span> <b style="color:#ef4444;">${cl.redCount}</b>
              </div>
              <div style="font-size:11px;color:#94a3b8;margin-top:6px;">
                Centroid: ${cl.centerLat.toFixed(3)}°N, ${cl.centerLng.toFixed(3)}°E
              </div>
            </div>
          `;

          poly.bindPopup(popupContent);
          poly.bindTooltip(`⚡ Storm Cell #${cl.clusterId}: ${cl.strikeCount} Strikes`, { sticky: true, className: 'leaflet-data-pill' });
          this.clusterLayerGroup.addLayer(poly);
        });
      }

      // 2. Render Movement Vector & Trajectory Path
      if (this.showMovement && data.movement && data.movement.hasMovement) {
        const mov = data.movement;
        const p1 = mov.pastCentroid;
        const p2 = mov.recentCentroid;
        const proj = mov.projectedVector;

        if (p1 && p2) {
          const pastLine = L.polyline([p1, p2], {
            color: '#38bdf8',
            weight: 3.5,
            opacity: 0.85,
            dashArray: '6, 6'
          });
          pastLine.bindTooltip(`Storm Displacement: ${mov.distanceKm} km`, { sticky: true });
          this.vectorLayerGroup.addLayer(pastLine);

          const pastDot = L.circleMarker(p1, {
            radius: 5,
            color: '#38bdf8',
            fillColor: '#0284c7',
            fillOpacity: 0.9,
            weight: 2
          }).bindPopup(`<b>Prior Storm Centroid</b><br>Tracked from older strikes`);
          this.vectorLayerGroup.addLayer(pastDot);
        }

        if (p2) {
          const recentMarker = L.circleMarker(p2, {
            radius: 8,
            color: '#ffffff',
            fillColor: '#ef4444',
            fillOpacity: 1,
            weight: 3,
            className: 'active-centroid-marker'
          }).bindPopup(`<b>⚡ Active Convective Center</b><br>${mov.direction}<br>Speed: ~${mov.speedKmH} km/h`);
          this.vectorLayerGroup.addLayer(recentMarker);
        }

        if (proj && proj.cone) {
          const conePoly = L.polygon(proj.cone, {
            color: '#f97316',
            weight: 1.5,
            opacity: 0.8,
            fillColor: '#f59e0b',
            fillOpacity: 0.12,
            dashArray: '4, 4'
          }).bindTooltip(`Forecast Impact Corridor (Next 30–60 mins)`, { sticky: true });
          this.vectorLayerGroup.addLayer(conePoly);
        }

        if (proj && proj.start && proj.next60m) {
          const forwardLine = L.polyline([proj.start, proj.next60m], {
            color: '#f59e0b',
            weight: 4.5,
            opacity: 0.95,
            className: 'storm-vector-arrow-line'
          });
          this.vectorLayerGroup.addLayer(forwardLine);

          const arrowIcon = L.divIcon({
            className: 'storm-vector-arrow-icon',
            html: `
              <div style="transform: rotate(${mov.bearingDeg}deg); width:32px; height:32px; display:flex; align-items:center; justify-content:center; color:#f59e0b; font-size:24px; text-shadow: 0 0 10px #000, 0 0 15px #f59e0b;">
                <i class="fas fa-location-arrow"></i>
              </div>
            `,
            iconSize: [32, 32],
            iconAnchor: [16, 16]
          });

          const arrowMarker = L.marker(proj.next60m, { icon: arrowIcon })
            .bindPopup(`<b>Projected Storm Front (+60 min)</b><br>Direction: ${mov.cardinal} (${mov.bearingDeg}°)<br>Speed: ~${mov.speedKmH} km/h`);
          this.vectorLayerGroup.addLayer(arrowMarker);
        }
      }

      this.updateMapHUD(data);
    },

    updateMapHUD(data) {
      let hud = document.getElementById('stormMovementHUD');
      if (!hud) {
        hud = document.createElement('div');
        hud.id = 'stormMovementHUD';
        hud.className = 'storm-movement-hud';
        document.body.appendChild(hud);
      }

      const mov = data.movement;
      const isMoving = mov && mov.hasMovement;

      hud.innerHTML = `
        <div class="smh-header">
          <div class="smh-title"><i class="fas fa-radar fa-spin" style="--fa-animation-duration:4s; color:#f59e0b;"></i> NOWCAST STORM TRACKING</div>
          <span class="smh-badge ${isMoving ? 'active' : 'idle'}">${isMoving ? mov.cardinal : 'STATIONARY'}</span>
        </div>
        <div class="smh-body">
          <div class="smh-row">
            <span class="smh-label">Vector Heading:</span>
            <span class="smh-val" style="color:#38bdf8;">${isMoving ? `${mov.cardinal} (${mov.bearingDeg}°)` : 'No prevailing vector'}</span>
          </div>
          <div class="smh-row">
            <span class="smh-label">Estimated Speed:</span>
            <span class="smh-val" style="color:#f59e0b;">${isMoving ? `~${mov.speedKmH} km/h` : 'Developing In-Situ'}</span>
          </div>
          <div class="smh-row">
            <span class="smh-label">Active Convective Cells:</span>
            <span class="smh-val">${data.clusters ? data.clusters.length : 0} Cluster(s)</span>
          </div>
          ${mov.forecastDistricts && mov.forecastDistricts.length > 0 ? `
            <div class="smh-forecast">
              <span style="color:#f97316; font-weight:700;"><i class="fas fa-bullhorn"></i> Next 30-60m Path:</span>
              <div style="font-size:11px; color:#e2e8f0; margin-top:2px;">${mov.forecastDistricts.join(', ')}</div>
            </div>
          ` : ''}
        </div>
        <div class="smh-footer">
          <button type="button" class="smh-btn" onclick="LightningAnalysisEngine.openModal()"><i class="fas fa-chart-line"></i> Open Deep Analysis</button>
        </div>
      `;
      hud.style.display = 'block';
    },

    toggleClusters() {
      this.showClusters = !this.showClusters;
      if (this.activeMap && this.clusterLayerGroup) {
        if (this.showClusters) this.activeMap.addLayer(this.clusterLayerGroup);
        else this.activeMap.removeLayer(this.clusterLayerGroup);
      }
      return this.showClusters;
    },

    toggleMovement() {
      this.showMovement = !this.showMovement;
      if (this.activeMap && this.vectorLayerGroup) {
        if (this.showMovement) this.activeMap.addLayer(this.vectorLayerGroup);
        else this.activeMap.removeLayer(this.vectorLayerGroup);
      }
      const hud = document.getElementById('stormMovementHUD');
      if (hud) hud.style.display = this.showMovement ? 'block' : 'none';
      return this.showMovement;
    },

    /**
     * UI Modal: Open Comprehensive Deep Analysis Modal
     */
    openModal(dataOverride) {
      const data = dataOverride || this.lastAnalysis;
      if (!data) {
        alert('No lightning strikes data available for analysis currently.');
        return;
      }

      let modal = document.getElementById('deepAnalysisModal');
      if (!modal) {
        modal = document.createElement('div');
        modal.id = 'deepAnalysisModal';
        modal.className = 'dam-modal-overlay';
        document.body.appendChild(modal);
      }

      const mov = data.movement || {};
      const states = data.stateList || [];
      const hasMultipleStates = states.length > 1 || (states.length === 1 && states[0].stateName.toLowerCase() !== 'bihar');

      modal.innerHTML = `
        <div class="dam-box">
          <!-- Modal Header -->
          <div class="dam-header">
            <div class="dam-title-wrap">
              <div class="dam-title"><i class="fas fa-bolt" style="color:#f59e0b;"></i> Lightning Deep Analysis Report (लाइव विस्तृत विश्लेषण)</div>
              <div class="dam-subtitle">State, District & Block-Wise Breakdown • Storm Movement Vector • Detailed Incident Log • SWFC IMD</div>
            </div>
            <div class="dam-actions">
              <button type="button" class="dam-btn dam-btn-export" onclick="LightningAnalysisEngine.exportCSV()"><i class="fas fa-file-csv"></i> Export CSV</button>
              <button type="button" class="dam-close" onclick="LightningAnalysisEngine.closeModal()">✕</button>
            </div>
          </div>

          <!-- KPI Summary Cards -->
          <div class="dam-kpi-row">
            <div class="dam-kpi-card">
              <div class="dam-kpi-label">TOTAL STRIKES</div>
              <div class="dam-kpi-val" style="color:#f8fafc;">${data.totalStrikes} ⚡</div>
              <div class="dam-kpi-sub">Active period records</div>
            </div>
            <div class="dam-kpi-card red">
              <div class="dam-kpi-label">HIGH ALERT (&lt;30m)</div>
              <div class="dam-kpi-val" style="color:#ef4444;">${data.totalRed}</div>
              <div class="dam-kpi-sub">Active severe danger</div>
            </div>
            <div class="dam-kpi-card yellow">
              <div class="dam-kpi-label">STATES IMPACTED</div>
              <div class="dam-kpi-val" style="color:#f59e0b;">${data.totalStatesCount}</div>
              <div class="dam-kpi-sub">States / Regions</div>
            </div>
            <div class="dam-kpi-card blue">
              <div class="dam-kpi-label">DISTRICTS IMPACTED</div>
              <div class="dam-kpi-val" style="color:#38bdf8;">${data.totalDistrictsCount}</div>
              <div class="dam-kpi-sub">Counties affected</div>
            </div>
            <div class="dam-kpi-card purple">
              <div class="dam-kpi-label">BLOCKS IMPACTED</div>
              <div class="dam-kpi-val" style="color:#c084fc;">${data.totalBlocksCount}</div>
              <div class="dam-kpi-sub">Sub-districts / Tehsils</div>
            </div>
            <div class="dam-kpi-card green">
              <div class="dam-kpi-label">STORM MOVEMENT</div>
              <div class="dam-kpi-val" style="font-size:1.15rem; color:#10b981;">${mov.hasMovement ? `${mov.cardinal} (${mov.bearingDeg}°)` : 'Stationary'}</div>
              <div class="dam-kpi-sub">${mov.hasMovement ? `Speed: ~${mov.speedKmH} km/h` : 'In-situ convection'}</div>
            </div>
          </div>

          <!-- Navigation Tabs -->
          <div class="dam-tabs-bar">
            <button type="button" class="dam-tab-btn active" id="tabBtnStates" onclick="LightningAnalysisEngine.switchTab('states')">
              <i class="fas fa-flag"></i> State-Wise (राज्य वार) <span class="dam-tab-pill">${data.totalStatesCount}</span>
            </button>
            <button type="button" class="dam-tab-btn" id="tabBtnDistricts" onclick="LightningAnalysisEngine.switchTab('districts')">
              <i class="fas fa-sitemap"></i> District & Blocks (जिला एवं प्रखंड वार) <span class="dam-tab-pill">${data.totalDistrictsCount}</span>
            </button>
            <button type="button" class="dam-tab-btn" id="tabBtnBlocks" onclick="LightningAnalysisEngine.switchTab('blocks')">
              <i class="fas fa-th-large"></i> All Blocks List (प्रखंड वार विस्तृत) <span class="dam-tab-pill">${data.totalBlocksCount}</span>
            </button>
            <button type="button" class="dam-tab-btn" id="tabBtnStrikes" onclick="LightningAnalysisEngine.switchTab('strikes')">
              <i class="fas fa-list-ol"></i> Strikes Incident Log (स्ट्राइक सूची) <span class="dam-tab-pill">${data.validPoints.length}</span>
            </button>
            <button type="button" class="dam-tab-btn" id="tabBtnMovement" onclick="LightningAnalysisEngine.switchTab('movement')">
              <i class="fas fa-compass"></i> Storm Track & Vector (दिशा व गति)
            </button>
          </div>

          <!-- TAB 1: State-Wise Breakdown Table -->
          <div class="dam-tab-content active" id="tabContentStates">
            <div class="dam-table-filter-bar">
              <input type="text" id="damStateSearch" class="dam-search-input" placeholder="🔍 Search State name..." oninput="LightningAnalysisEngine.filterStateTable(this.value)">
              <div class="dam-table-stats-pill">
                Showing <b>${data.stateList.length}</b> States / Territories
              </div>
            </div>

            <div class="dam-table-scroll">
              <table class="dam-table" id="damStateTable">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>State Name (राज्य)</th>
                    <th>Total Strikes</th>
                    <th>🔴 &lt;30m</th>
                    <th>🟡 30-60m</th>
                    <th>🟢 60-90m</th>
                    <th>⚪ &gt;90m</th>
                    <th>Districts Impacted</th>
                    <th>Blocks Impacted</th>
                    <th>Threat Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="damStateTableBody">
                </tbody>
                <tfoot>
                  <tr class="dam-tfoot-row">
                    <td></td>
                    <td><b>ALL STATES TOTAL</b></td>
                    <td><b>${data.totalStrikes} ⚡</b></td>
                    <td><b style="color:#ef4444;">${data.totalRed}</b></td>
                    <td><b style="color:#f59e0b;">${data.totalYellow}</b></td>
                    <td><b style="color:#10b981;">${data.totalGreen}</b></td>
                    <td><b style="color:#94a3b8;">${data.totalArchived}</b></td>
                    <td><b>${data.totalDistrictsCount} Districts</b></td>
                    <td><b>${data.totalBlocksCount} Blocks</b></td>
                    <td><span class="dam-badge ${data.dominantThreat.toLowerCase().replace(/\s+/g,'-')}">${data.dominantThreat}</span></td>
                    <td>-</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <!-- TAB 2: District & Block Hierarchical Table -->
          <div class="dam-tab-content" id="tabContentDistricts">
            <div class="dam-table-filter-bar">
              <div style="display:flex; align-items:center; gap:8px; flex:1; flex-wrap:wrap;">
                <input type="text" id="damDistSearch" class="dam-search-input" style="min-width:240px; flex:1;" placeholder="🔍 Search District or Block..." oninput="LightningAnalysisEngine.filterDistrictTable()">
                <select id="damStateSelectFilter" class="dam-select-filter" onchange="LightningAnalysisEngine.onStateFilterChange(this.value)">
                  <option value="ALL">🏛️ All States (${data.stateList.length})</option>
                  ${data.stateList.map(st => `<option value="${st.stateName}">${st.stateName} (${st.total} ⚡)</option>`).join('')}
                </select>
              </div>
              <div class="dam-table-stats-pill" id="damDistCountPill">
                Showing <b>${data.districtList.length}</b> Districts with <b>${data.totalBlocksCount}</b> Affected Blocks
              </div>
            </div>

            <div class="dam-table-scroll">
              <table class="dam-table" id="damDistrictTable">
                <thead>
                  <tr>
                    <th style="width:38px;"></th>
                    <th>State</th>
                    <th>District Name</th>
                    <th>Total Strikes</th>
                    <th>🔴 &lt;30m</th>
                    <th>🟡 30-60m</th>
                    <th>🟢 60-90m</th>
                    <th>⚪ &gt;90m</th>
                    <th>Affected Blocks</th>
                    <th>Primary Affected Block</th>
                    <th>Threat Level</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="damDistrictTableBody">
                </tbody>
                <tfoot>
                  <tr class="dam-tfoot-row">
                    <td></td>
                    <td>-</td>
                    <td><b>DISTRICTS SUMMARY</b></td>
                    <td><b>${data.totalStrikes} ⚡</b></td>
                    <td><b style="color:#ef4444;">${data.totalRed}</b></td>
                    <td><b style="color:#f59e0b;">${data.totalYellow}</b></td>
                    <td><b style="color:#10b981;">${data.totalGreen}</b></td>
                    <td><b style="color:#94a3b8;">${data.totalArchived}</b></td>
                    <td><b>${data.totalBlocksCount} Blocks</b></td>
                    <td>-</td>
                    <td><span class="dam-badge ${data.dominantThreat.toLowerCase().replace(/\s+/g,'-')}">${data.dominantThreat}</span></td>
                    <td>-</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <!-- TAB 3: All Blocks Detailed List -->
          <div class="dam-tab-content" id="tabContentBlocks">
            <div class="dam-table-filter-bar">
              <input type="text" id="damBlockSearch" class="dam-search-input" placeholder="🔍 Search Block, District or State..." oninput="LightningAnalysisEngine.filterAllBlocksTable(this.value)">
              <div class="dam-table-stats-pill">
                Showing <b>${data.allBlocksList.length}</b> Impacted Blocks across territory
              </div>
            </div>

            <div class="dam-table-scroll">
              <table class="dam-table" id="damAllBlocksTable">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Block / Tehsil Name (प्रखंड)</th>
                    <th>District</th>
                    <th>State</th>
                    <th>Total Strikes</th>
                    <th>🔴 &lt;30m</th>
                    <th>🟡 30-60m</th>
                    <th>🟢 60-90m</th>
                    <th>⚪ &gt;90m</th>
                    <th>Threat Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="damAllBlocksTableBody">
                </tbody>
              </table>
            </div>
          </div>

          <!-- TAB 4: Detailed Individual Strikes Table -->
          <div class="dam-tab-content" id="tabContentStrikes">
            <div class="dam-table-filter-bar">
              <input type="text" id="damStrikeSearch" class="dam-search-input" placeholder="🔍 Search Strikes by ID, District, Block, State, Time..." oninput="LightningAnalysisEngine.filterStrikeLog(this.value)">
              <div class="dam-table-stats-pill">
                Total <b>${data.validPoints.length}</b> Recorded Incident Strikes
              </div>
            </div>

            <div class="dam-table-scroll">
              <table class="dam-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Timestamp (IST)</th>
                    <th>State</th>
                    <th>District</th>
                    <th>Block / Sub-District</th>
                    <th>Coordinates</th>
                    <th>Alert Tier</th>
                    <th>Intensity (kA)</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody id="damStrikeLogBody">
                </tbody>
              </table>
            </div>
          </div>

          <!-- TAB 5: Storm Movement & Trajectory Report -->
          <div class="dam-tab-content" id="tabContentMovement">
            <div class="dam-movement-view">
              <div class="dam-mv-card">
                <h3><i class="fas fa-location-arrow" style="color:#f59e0b;"></i> Storm Cell Movement & Nowcast Vector</h3>
                <div class="dam-mv-grid">
                  <div class="dam-mv-item">
                    <span class="dam-mv-lbl">Movement Direction:</span>
                    <span class="dam-mv-txt" style="color:#38bdf8; font-size:1.2rem; font-weight:800;">${mov.hasMovement ? `${mov.cardinal} (${mov.bearingDeg}° Azimuth)` : 'Stationary Thunderstorm'}</span>
                  </div>
                  <div class="dam-mv-item">
                    <span class="dam-mv-lbl">Estimated Storm Speed:</span>
                    <span class="dam-mv-txt" style="color:#f59e0b; font-size:1.2rem; font-weight:800;">${mov.hasMovement ? `~${mov.speedKmH} km/h` : '0 km/h (In-Situ)'}</span>
                  </div>
                  <div class="dam-mv-item">
                    <span class="dam-mv-lbl">Centroid Traversal Distance:</span>
                    <span class="dam-mv-txt">${mov.distanceKm || 0} km displacement</span>
                  </div>
                  <div class="dam-mv-item">
                    <span class="dam-mv-lbl">Convective Evolution Trend:</span>
                    <span class="dam-mv-txt" style="color:#10b981;">${mov.trend || 'Convective Monitoring Active'}</span>
                  </div>
                </div>

                ${mov.forecastDistricts && mov.forecastDistricts.length > 0 ? `
                  <div class="dam-alert-box">
                    <i class="fas fa-exclamation-triangle" style="color:#ef4444; font-size:1.4rem;"></i>
                    <div>
                      <b style="color:#f8fafc;">Nowcast Trajectory Warning (+30 to 60 Minutes):</b><br>
                      Storm cells are advancing towards: <span style="color:#f59e0b; font-weight:800;">${mov.forecastDistricts.join(', ')}</span>.
                      Immediate preparedness advised for local administrations.
                    </div>
                  </div>
                ` : ''}
              </div>

              <div class="dam-mv-card">
                <h3><i class="fas fa-draw-polygon" style="color:#ef4444;"></i> Identified Storm Cell Clusters (${data.clusters ? data.clusters.length : 0})</h3>
                <div class="dam-clusters-list">
                  ${(!data.clusters || data.clusters.length === 0) ? '<div style="color:#94a3b8; padding:15px;">No isolated convex hull clusters identified. Activity is dispersed.</div>' :
                    data.clusters.map(cl => `
                      <div class="dam-cl-item">
                        <div>
                          <b style="color:#f8fafc; font-size:13px;">⚡ Storm Cell #${cl.clusterId}</b>
                          <div style="font-size:11.5px; color:#cbd5e1;">
                            Strikes: <b style="color:#f59e0b;">${cl.strikeCount}</b> | &lt;30m High Alert: <b style="color:#ef4444;">${cl.redCount}</b>
                          </div>
                          <div style="font-size:11px; color:#94a3b8;">
                            Centroid: ${cl.centerLat.toFixed(3)}°N, ${cl.centerLng.toFixed(3)}°E
                          </div>
                        </div>
                        <button type="button" class="dam-btn dam-btn-sm" onclick="LightningAnalysisEngine.zoomToCoord(${cl.centerLat}, ${cl.centerLng}, 11, 'Storm Cell #${cl.clusterId}')">
                          <i class="fas fa-crosshairs"></i> Focus Cluster
                        </button>
                      </div>
                    `).join('')
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Modal Footer -->
          <div class="dam-footer">
            <div class="dam-footer-meta">
              <span><i class="fas fa-satellite-dish"></i> Analysis Generated at: <b>${data.analyzedAt}</b></span>
              <span style="margin: 0 8px;">•</span>
              <span>Source: <b>ILDN / IMD / State Weather Forecasting Centre (SWFC)</b></span>
            </div>
            <button type="button" class="dam-btn dam-btn-primary" onclick="LightningAnalysisEngine.closeModal()"><i class="fas fa-check"></i> Close & Back to Map</button>
          </div>
        </div>
      `;

      modal.classList.add('open');

      // Default tab: if in Bihar map and only Bihar exists, switch to districts tab. If multiple states or India, show states!
      if (!hasMultipleStates && states.length <= 1) {
        this.switchTab('districts');
      } else {
        this.switchTab('states');
      }

      this.renderStateRows(data.stateList);
      this.renderDistrictRows(data.districtList);
      this.renderAllBlocksRows(data.allBlocksList);
      this.renderStrikeLogRows(data.validPoints);
    },

    closeModal() {
      const m = document.getElementById('deepAnalysisModal');
      if (m) m.classList.remove('open');
    },

    switchTab(tabId) {
      this.activeTab = tabId;
      document.querySelectorAll('.dam-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.dam-tab-content').forEach(c => c.classList.remove('active'));

      if (tabId === 'states') {
        document.getElementById('tabBtnStates')?.classList.add('active');
        document.getElementById('tabContentStates')?.classList.add('active');
      } else if (tabId === 'districts') {
        document.getElementById('tabBtnDistricts')?.classList.add('active');
        document.getElementById('tabContentDistricts')?.classList.add('active');
      } else if (tabId === 'blocks') {
        document.getElementById('tabBtnBlocks')?.classList.add('active');
        document.getElementById('tabContentBlocks')?.classList.add('active');
      } else if (tabId === 'strikes') {
        document.getElementById('tabBtnStrikes')?.classList.add('active');
        document.getElementById('tabContentStrikes')?.classList.add('active');
      } else if (tabId === 'movement') {
        document.getElementById('tabBtnMovement')?.classList.add('active');
        document.getElementById('tabContentMovement')?.classList.add('active');
      }
    },

    renderStateRows(stateList) {
      const tbody = document.getElementById('damStateTableBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      if (!stateList || stateList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="11" style="text-align:center; padding:30px; color:#94a3b8;">No state data available</td></tr>`;
        return;
      }

      stateList.forEach((st, idx) => {
        const tr = document.createElement('tr');
        tr.className = 'dam-dist-row';

        tr.innerHTML = `
          <td style="text-align:center; color:#94a3b8;"><b>${idx + 1}</b></td>
          <td><b style="color:#f8fafc; font-size:13.5px;">${st.stateName}</b></td>
          <td><b style="color:#f59e0b; font-size:13.5px;">${st.total} ⚡</b></td>
          <td><span class="dam-count red">${st.red}</span></td>
          <td><span class="dam-count yellow">${st.yellow}</span></td>
          <td><span class="dam-count green">${st.green}</span></td>
          <td><span class="dam-count gray">${st.archived}</span></td>
          <td><span class="dam-blocks-pill" style="background:rgba(56,189,248,0.18); color:#38bdf8;">${st.districtsCount} Districts</span></td>
          <td><span class="dam-blocks-pill" style="background:rgba(192,132,252,0.18); color:#c084fc;">${st.blocksCount} Blocks</span></td>
          <td><span class="dam-badge ${st.threatLevel.toLowerCase()}">${st.threatLevel}</span></td>
          <td>
            <div style="display:flex; gap:6px;">
              <button type="button" class="dam-btn-focus" onclick="LightningAnalysisEngine.filterByState('${st.stateName}')" title="Filter Districts table for this state">
                <i class="fas fa-filter"></i> View Districts
              </button>
              <button type="button" class="dam-btn-focus-sm" onclick="LightningAnalysisEngine.zoomToCoord(${st.centerLat}, ${st.centerLng}, 7, '${st.stateName}')" title="Zoom map to this state">
                <i class="fas fa-crosshairs"></i> Map
              </button>
            </div>
          </td>
        `;
        tbody.appendChild(tr);
      });
    },

    filterByState(stateName) {
      this.selectedStateFilter = stateName;
      const sel = document.getElementById('damStateSelectFilter');
      if (sel) sel.value = stateName;
      this.switchTab('districts');
      this.filterDistrictTable();
    },

    onStateFilterChange(val) {
      this.selectedStateFilter = val;
      this.filterDistrictTable();
    },

    renderDistrictRows(districtList) {
      const tbody = document.getElementById('damDistrictTableBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      if (!districtList || districtList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="12" style="text-align:center; padding:30px; color:#94a3b8;">No districts match current criteria</td></tr>`;
        return;
      }

      districtList.forEach((d, idx) => {
        const tr = document.createElement('tr');
        tr.className = 'dam-dist-row';
        tr.id = `distRow_${idx}`;

        const primaryBlock = d.blocksList.length > 0 ? d.blocksList[0].blockName : '-';
        const primaryCount = d.blocksList.length > 0 ? d.blocksList[0].total : 0;

        tr.innerHTML = `
          <td style="text-align:center;">
            <button type="button" class="dam-expand-btn" id="expBtn_${idx}" onclick="LightningAnalysisEngine.toggleBlockRow(${idx})">
              <i class="fas fa-chevron-right"></i>
            </button>
          </td>
          <td><span style="color:#94a3b8; font-size:12px; font-weight:600;">${d.stateName}</span></td>
          <td><b style="color:#f8fafc; font-size:13px;">${d.districtName}</b></td>
          <td><b style="color:#f59e0b; font-size:13px;">${d.total} ⚡</b></td>
          <td><span class="dam-count red">${d.red}</span></td>
          <td><span class="dam-count yellow">${d.yellow}</span></td>
          <td><span class="dam-count green">${d.green}</span></td>
          <td><span class="dam-count gray">${d.archived}</span></td>
          <td><span class="dam-blocks-pill">${d.blocksCount} Blocks</span></td>
          <td><b style="color:#38bdf8;">${primaryBlock}</b> <small style="color:#94a3b8;">(${primaryCount} ⚡)</small></td>
          <td><span class="dam-badge ${d.threatLevel.toLowerCase()}">${d.threatLevel}</span></td>
          <td>
            <button type="button" class="dam-btn-focus" onclick="LightningAnalysisEngine.zoomToCoord(${d.centerLat}, ${d.centerLng}, 10, '${d.districtName} (${d.stateName})')">
              <i class="fas fa-crosshairs"></i> View Map
            </button>
          </td>
        `;
        tbody.appendChild(tr);

        // Nested Sub-district / Block rows
        const subTr = document.createElement('tr');
        subTr.className = 'dam-block-subrow';
        subTr.id = `blockSubRow_${idx}`;
        subTr.style.display = 'none';

        let blocksHtml = `
          <td colspan="12" class="dam-nested-td">
            <div class="dam-block-card">
              <div class="dam-block-card-title">
                <i class="fas fa-th-large" style="color:#38bdf8;"></i> Sub-Districts / Blocks Breakdown for <b>${d.districtName}</b> (${d.stateName}) — <b>${d.blocksCount} Blocks Affected</b>
              </div>
              <table class="dam-block-table">
                <thead>
                  <tr>
                    <th>Block / Tehsil Name (प्रखंड)</th>
                    <th>Total Strikes</th>
                    <th>🔴 &lt;30m</th>
                    <th>🟡 30-60m</th>
                    <th>🟢 60-90m</th>
                    <th>⚪ &gt;90m</th>
                    <th>% Share in District</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
        `;

        d.blocksList.forEach(b => {
          const share = Math.round((b.total / (d.total || 1)) * 100);
          const bLat = b.lats.reduce((x, y) => x + y, 0) / (b.lats.length || 1);
          const bLng = b.lngs.reduce((x, y) => x + y, 0) / (b.lngs.length || 1);

          blocksHtml += `
            <tr>
              <td><b style="color:#e2e8f0; font-size:12.5px;">${b.blockName}</b></td>
              <td><b style="color:#f59e0b;">${b.total} ⚡</b></td>
              <td><span class="dam-count red">${b.red}</span></td>
              <td><span class="dam-count yellow">${b.yellow}</span></td>
              <td><span class="dam-count green">${b.green}</span></td>
              <td><span class="dam-count gray">${b.archived}</span></td>
              <td>
                <div style="display:flex; align-items:center; gap:6px;">
                  <div class="dam-share-bar"><div class="dam-share-fill" style="width:${share}%;"></div></div>
                  <span style="font-size:11px; font-weight:700;">${share}%</span>
                </div>
              </td>
              <td>
                <button type="button" class="dam-btn-focus-sm" onclick="LightningAnalysisEngine.zoomToCoord(${bLat}, ${bLng}, 12, '${b.blockName} (${d.districtName})')">
                  <i class="fas fa-crosshairs"></i> Focus Block
                </button>
              </td>
            </tr>
          `;
        });

        blocksHtml += `
                </tbody>
              </table>
            </div>
          </td>
        `;

        subTr.innerHTML = blocksHtml;
        tbody.appendChild(subTr);
      });
    },

    toggleBlockRow(idx) {
      const subRow = document.getElementById(`blockSubRow_${idx}`);
      const btn = document.getElementById(`expBtn_${idx}`);
      if (!subRow || !btn) return;

      const isHidden = subRow.style.display === 'none';
      subRow.style.display = isHidden ? 'table-row' : 'none';
      btn.innerHTML = isHidden ? '<i class="fas fa-chevron-down"></i>' : '<i class="fas fa-chevron-right"></i>';
      btn.classList.toggle('expanded', isHidden);
    },

    renderAllBlocksRows(allBlocksList) {
      const tbody = document.getElementById('damAllBlocksTableBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      if (!allBlocksList || allBlocksList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="11" style="text-align:center; padding:30px; color:#94a3b8;">No blocks data available</td></tr>`;
        return;
      }

      allBlocksList.slice(0, 300).forEach((b, idx) => {
        const tr = document.createElement('tr');
        tr.className = 'dam-dist-row';

        tr.innerHTML = `
          <td style="color:#94a3b8; font-weight:700; text-align:center;">${idx + 1}</td>
          <td><b style="color:#f8fafc; font-size:13px;">${b.blockName}</b></td>
          <td><b style="color:#38bdf8;">${b.districtName}</b></td>
          <td><span style="color:#94a3b8; font-size:12px;">${b.stateName}</span></td>
          <td><b style="color:#f59e0b; font-size:13px;">${b.total} ⚡</b></td>
          <td><span class="dam-count red">${b.red}</span></td>
          <td><span class="dam-count yellow">${b.yellow}</span></td>
          <td><span class="dam-count green">${b.green}</span></td>
          <td><span class="dam-count gray">${b.archived}</span></td>
          <td><span class="dam-badge ${b.threatLevel.toLowerCase()}">${b.threatLevel}</span></td>
          <td>
            <button type="button" class="dam-btn-focus-sm" onclick="LightningAnalysisEngine.zoomToCoord(${b.centerLat}, ${b.centerLng}, 12, '${b.blockName} (${b.districtName})')">
              <i class="fas fa-crosshairs"></i> Focus Block
            </button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    },

    renderStrikeLogRows(validPoints) {
      const tbody = document.getElementById('damStrikeLogBody');
      if (!tbody) return;
      tbody.innerHTML = '';

      if (!validPoints || validPoints.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align:center; padding:30px; color:#94a3b8;">No strike incident log available</td></tr>`;
        return;
      }

      validPoints.slice(0, 250).forEach(p => {
        const tr = document.createElement('tr');
        const tierBadge = {
          red: '<span class="dam-badge severe">🔴 &lt;30m (High)</span>',
          yellow: '<span class="dam-badge high">🟡 30-60m</span>',
          green: '<span class="dam-badge moderate">🟢 60-90m</span>',
          archived: '<span class="dam-badge low">⚪ &gt;90m</span>'
        }[p.tier] || `<span class="dam-badge low">${p.tier}</span>`;

        tr.innerHTML = `
          <td style="color:#94a3b8; font-weight:700;">#${p.id}</td>
          <td style="white-space:nowrap; font-weight:600;">${p.time}</td>
          <td><span style="color:#94a3b8; font-size:12px;">${p.state || '-'}</span></td>
          <td><b style="color:#f59e0b;">${p.district || '-'}</b></td>
          <td><span class="dam-block-tag">${p.block || 'Regional'}</span></td>
          <td style="font-family:monospace; font-size:11px;">${p.lat.toFixed(4)}°N, ${p.lng.toFixed(4)}°E</td>
          <td>${tierBadge}</td>
          <td><b style="color:#f8fafc;">${p.intensity ? p.intensity + ' kA' : 'ILDN'}</b></td>
          <td>
            <button type="button" class="dam-btn-focus-sm" onclick="LightningAnalysisEngine.zoomToCoord(${p.lat}, ${p.lng}, 13, 'Strike #${p.id} (${p.district})')">
              <i class="fas fa-crosshairs"></i> Locate
            </button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    },

    filterStateTable(query) {
      const q = (query || '').toLowerCase().trim();
      const states = (this.lastAnalysis ? this.lastAnalysis.stateList : []);
      if (!q) {
        this.renderStateRows(states);
        return;
      }
      const filtered = states.filter(st => st.stateName.toLowerCase().includes(q));
      this.renderStateRows(filtered);
    },

    filterDistrictTable() {
      const q = (document.getElementById('damDistSearch')?.value || '').toLowerCase().trim();
      const stFilter = this.selectedStateFilter;
      let dists = (this.lastAnalysis ? this.lastAnalysis.districtList : []);

      if (stFilter && stFilter !== 'ALL') {
        dists = dists.filter(d => d.stateName.toUpperCase() === stFilter.toUpperCase());
      }

      if (q) {
        dists = dists.filter(d => {
          if (d.districtName.toLowerCase().includes(q)) return true;
          if (d.stateName.toLowerCase().includes(q)) return true;
          return d.blocksList.some(b => b.blockName.toLowerCase().includes(q));
        });
      }

      const countPill = document.getElementById('damDistCountPill');
      if (countPill) {
        let bCount = 0;
        dists.forEach(d => bCount += d.blocksCount);
        countPill.innerHTML = `Showing <b>${dists.length}</b> Districts with <b>${bCount}</b> Affected Blocks`;
      }

      this.renderDistrictRows(dists);
    },

    filterAllBlocksTable(query) {
      const q = (query || '').toLowerCase().trim();
      const blocks = (this.lastAnalysis ? this.lastAnalysis.allBlocksList : []);
      if (!q) {
        this.renderAllBlocksRows(blocks);
        return;
      }
      const filtered = blocks.filter(b =>
        b.blockName.toLowerCase().includes(q) ||
        b.districtName.toLowerCase().includes(q) ||
        b.stateName.toLowerCase().includes(q)
      );
      this.renderAllBlocksRows(filtered);
    },

    filterStrikeLog(query) {
      const q = (query || '').toLowerCase().trim();
      const points = (this.lastAnalysis ? this.lastAnalysis.validPoints : []);
      if (!q) {
        this.renderStrikeLogRows(points);
        return;
      }
      const filtered = points.filter(p => {
        return (
          String(p.id).includes(q) ||
          (p.state && p.state.toLowerCase().includes(q)) ||
          (p.district && p.district.toLowerCase().includes(q)) ||
          (p.block && p.block.toLowerCase().includes(q)) ||
          (p.time && p.time.toLowerCase().includes(q))
        );
      });
      this.renderStrikeLogRows(filtered);
    },

    zoomToCoord(lat, lng, zoom = 11, label = '') {
      this.closeModal();
      if (this.activeMap) {
        this.activeMap.setView([lat, lng], zoom);

        const highlightCircle = L.circleMarker([lat, lng], {
          radius: 20,
          color: '#ef4444',
          weight: 3,
          fillColor: '#f59e0b',
          fillOpacity: 0.4
        }).addTo(this.activeMap);

        if (label) {
          highlightCircle.bindPopup(`<b>${label}</b><br>Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`).openPopup();
        }

        setTimeout(() => {
          this.activeMap.removeLayer(highlightCircle);
        }, 8000);
      }
    },

    exportCSV() {
      if (!this.lastAnalysis || !this.lastAnalysis.districtList) return;
      let csv = 'State,District,Block,Total_Strikes,Red_Under_30m,Yellow_30_60m,Green_60_90m,Archived_Over_90m,Threat_Level\n';

      this.lastAnalysis.districtList.forEach(d => {
        d.blocksList.forEach(b => {
          csv += `"${d.stateName}","${d.districtName}","${b.blockName}",${b.total},${b.red},${b.yellow},${b.green},${b.archived},"${d.threatLevel}"\n`;
        });
      });

      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `SWFC_Lightning_Deep_Analysis_${new Date().toISOString().slice(0,10)}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  // Inject Styles for Modal, HUD, and Animations
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    /* ─── LIGHTNING ANALYSIS MODAL & HUD CSS ─── */
    .animated-storm-polygon {
      filter: drop-shadow(0 0 8px rgba(239, 68, 68, 0.6));
      animation: stormPolyGlow 2.5s infinite alternate ease-in-out;
    }
    @keyframes stormPolyGlow {
      from { stroke-width: 2px; fill-opacity: 0.12; }
      to { stroke-width: 3.5px; fill-opacity: 0.24; }
    }

    .storm-vector-arrow-line {
      filter: drop-shadow(0 0 6px rgba(245, 158, 11, 0.8));
    }

    .active-centroid-marker {
      animation: centroidPulse 1.6s infinite ease-out;
    }
    @keyframes centroidPulse {
      0% { transform: scale(0.9); }
      50% { transform: scale(1.25); }
      100% { transform: scale(0.9); }
    }

    /* On-Map Movement HUD */
    .storm-movement-hud {
      position: fixed;
      top: 96px;
      left: 14px;
      z-index: 850;
      background: rgba(10, 18, 35, 0.94);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(245, 158, 11, 0.45);
      border-radius: 12px;
      padding: 10px 14px;
      width: 270px;
      color: #f8fafc;
      font-size: 11.5px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.6);
      transition: all 0.25s ease;
      font-family: 'Inter', system-ui, sans-serif;
      display: none;
    }
    .smh-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      padding-bottom: 6px;
      margin-bottom: 8px;
    }
    .smh-title {
      font-weight: 800;
      font-size: 11px;
      letter-spacing: 0.5px;
      color: #f59e0b;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .smh-badge {
      font-size: 10px;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 9999px;
      text-transform: uppercase;
    }
    .smh-badge.active { background: rgba(239, 68, 68, 0.25); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.5); }
    .smh-badge.idle { background: rgba(148, 163, 184, 0.2); color: #94a3b8; }
    .smh-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 4px;
    }
    .smh-label { color: #94a3b8; font-size: 11px; }
    .smh-val { font-weight: 700; }
    .smh-forecast {
      margin-top: 8px;
      padding: 6px 8px;
      background: rgba(245, 158, 11, 0.12);
      border-left: 3px solid #f59e0b;
      border-radius: 4px;
    }
    .smh-footer {
      margin-top: 10px;
      padding-top: 6px;
      border-top: 1px solid rgba(255,255,255,0.08);
    }
    .smh-btn {
      width: 100%;
      background: linear-gradient(135deg, #f59e0b, #d97706);
      color: #000;
      border: none;
      font-size: 11px;
      font-weight: 700;
      padding: 6px 10px;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
    }

    /* Modal Overlay & Container */
    .dam-modal-overlay {
      display: none;
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      z-index: 10000;
      background: rgba(4, 9, 20, 0.82);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      align-items: center;
      justify-content: center;
      padding: 18px;
      font-family: 'Inter', system-ui, sans-serif;
    }
    .dam-modal-overlay.open {
      display: flex !important;
      animation: damFadeIn 0.2s ease-out;
    }
    @keyframes damFadeIn {
      from { opacity: 0; transform: scale(0.98); }
      to { opacity: 1; transform: scale(1); }
    }

    .dam-box {
      background: #0f172a;
      border: 1px solid rgba(245, 158, 11, 0.35);
      border-radius: 16px;
      width: 100%;
      max-width: 1200px;
      height: 90vh;
      max-height: 840px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.8), 0 0 35px rgba(245, 158, 11, 0.15);
      color: #f8fafc;
    }

    /* Header */
    .dam-header {
      padding: 16px 22px;
      background: #1e293b;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .dam-title {
      font-size: 1.15rem;
      font-weight: 800;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 9px;
    }
    .dam-subtitle {
      font-size: 12px;
      color: #94a3b8;
      margin-top: 3px;
    }
    .dam-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .dam-close {
      background: rgba(255, 255, 255, 0.08);
      border: none;
      color: #cbd5e1;
      width: 32px;
      height: 32px;
      border-radius: 8px;
      font-size: 15px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      transition: all 0.15s;
    }
    .dam-close:hover { background: #ef4444; color: #fff; }

    /* KPI Row */
    .dam-kpi-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
      gap: 10px;
      padding: 12px 20px;
      background: rgba(15, 23, 42, 0.8);
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    }
    .dam-kpi-card {
      background: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 10px;
      padding: 9px 12px;
    }
    .dam-kpi-card.red { border-left: 4px solid #ef4444; }
    .dam-kpi-card.yellow { border-left: 4px solid #f59e0b; }
    .dam-kpi-card.blue { border-left: 4px solid #38bdf8; }
    .dam-kpi-card.purple { border-left: 4px solid #c084fc; }
    .dam-kpi-card.green { border-left: 4px solid #10b981; }

    .dam-kpi-label { font-size: 10px; font-weight: 800; color: #94a3b8; letter-spacing: 0.5px; }
    .dam-kpi-val { font-size: 1.3rem; font-weight: 800; margin: 3px 0 1px 0; }
    .dam-kpi-sub { font-size: 10.5px; color: #64748b; }

    /* Navigation Tabs */
    .dam-tabs-bar {
      display: flex;
      background: #0b1329;
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      padding: 0 14px;
      gap: 4px;
      overflow-x: auto;
    }
    .dam-tab-btn {
      background: transparent;
      border: none;
      color: #94a3b8;
      font-size: 12px;
      font-weight: 700;
      padding: 12px 14px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      border-bottom: 2px solid transparent;
      white-space: nowrap;
      transition: all 0.15s;
    }
    .dam-tab-btn:hover { color: #f8fafc; }
    .dam-tab-btn.active {
      color: #f59e0b;
      border-bottom-color: #f59e0b;
      background: rgba(245, 158, 11, 0.05);
    }
    .dam-tab-pill {
      background: rgba(255, 255, 255, 0.1);
      padding: 2px 7px;
      border-radius: 9999px;
      font-size: 10.5px;
    }
    .dam-tab-btn.active .dam-tab-pill {
      background: rgba(245, 158, 11, 0.2);
      color: #f59e0b;
    }

    /* Content Area */
    .dam-tab-content {
      display: none;
      flex: 1;
      flex-direction: column;
      overflow: hidden;
    }
    .dam-tab-content.active { display: flex; }

    .dam-table-filter-bar {
      padding: 10px 18px;
      background: #111e38;
      border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .dam-search-input {
      background: #0f172a;
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #f8fafc;
      font-size: 12px;
      padding: 7px 12px;
      border-radius: 8px;
      min-width: 250px;
      outline: none;
    }
    .dam-search-input:focus { border-color: #f59e0b; }

    .dam-select-filter {
      background: #0f172a;
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #f8fafc;
      font-size: 12px;
      padding: 7px 12px;
      border-radius: 8px;
      outline: none;
      cursor: pointer;
    }
    .dam-select-filter:focus { border-color: #f59e0b; }

    .dam-table-stats-pill {
      font-size: 11.5px;
      color: #94a3b8;
    }

    .dam-table-scroll {
      flex: 1;
      overflow-y: auto;
      overflow-x: auto;
    }

    /* Tables */
    .dam-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
      text-align: left;
    }
    .dam-table th {
      background: #13223f;
      color: #94a3b8;
      font-weight: 700;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      padding: 10px 12px;
      position: sticky;
      top: 0;
      z-index: 10;
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
    }
    .dam-table td {
      padding: 9px 12px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
      color: #cbd5e1;
    }
    .dam-dist-row:hover {
      background: rgba(245, 158, 11, 0.04);
    }
    .dam-tfoot-row td {
      background: #1e293b;
      font-weight: 800;
      color: #f8fafc;
      border-top: 2px solid rgba(255, 255, 255, 0.12);
    }

    .dam-count {
      display: inline-block;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 11px;
    }
    .dam-count.red { background: rgba(239, 68, 68, 0.18); color: #ef4444; }
    .dam-count.yellow { background: rgba(245, 158, 11, 0.18); color: #f59e0b; }
    .dam-count.green { background: rgba(16, 185, 129, 0.18); color: #10b981; }
    .dam-count.gray { background: rgba(148, 163, 184, 0.15); color: #94a3b8; }

    .dam-blocks-pill {
      background: rgba(56, 189, 248, 0.12);
      color: #38bdf8;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 9999px;
    }

    .dam-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 9999px;
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .dam-badge.severe, .dam-badge.extreme-warning { background: rgba(239, 68, 68, 0.25); color: #ef4444; border: 1px solid rgba(239, 68, 68, 0.5); }
    .dam-badge.high, .dam-badge.high-alert { background: rgba(249, 115, 22, 0.25); color: #f97316; border: 1px solid rgba(249, 115, 22, 0.5); }
    .dam-badge.moderate, .dam-badge.moderate-alert { background: rgba(245, 158, 11, 0.25); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.5); }
    .dam-badge.low, .dam-badge.advisory { background: rgba(16, 185, 129, 0.2); color: #10b981; }

    .dam-expand-btn {
      background: rgba(255, 255, 255, 0.08);
      border: none;
      color: #94a3b8;
      width: 24px;
      height: 24px;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 11px;
      transition: all 0.15s;
    }
    .dam-expand-btn:hover { background: #f59e0b; color: #000; }
    .dam-expand-btn.expanded { background: #f59e0b; color: #000; }

    .dam-btn-focus {
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid rgba(56, 189, 248, 0.4);
      color: #38bdf8;
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      transition: all 0.15s;
    }
    .dam-btn-focus:hover { background: #38bdf8; color: #000; }

    .dam-btn-focus-sm {
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #f8fafc;
      border-radius: 4px;
      padding: 3px 7px;
      font-size: 10.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .dam-btn-focus-sm:hover { background: #f59e0b; color: #000; border-color: #f59e0b; }

    /* Nested Block Table */
    .dam-nested-td {
      background: #091122 !important;
      padding: 10px 14px 14px 38px !important;
    }
    .dam-block-card {
      background: #111d33;
      border: 1px solid rgba(56, 189, 248, 0.25);
      border-radius: 10px;
      padding: 10px 14px;
    }
    .dam-block-card-title {
      font-size: 12px;
      font-weight: 700;
      color: #f8fafc;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .dam-block-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 11.5px;
    }
    .dam-block-table th {
      background: #182845;
      color: #94a3b8;
      padding: 6px 8px;
      font-size: 10px;
    }
    .dam-block-table td {
      padding: 6px 8px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.04);
    }
    .dam-share-bar {
      width: 60px;
      height: 6px;
      background: rgba(255, 255, 255, 0.1);
      border-radius: 9999px;
      overflow: hidden;
    }
    .dam-share-fill {
      height: 100%;
      background: linear-gradient(90deg, #f59e0b, #ef4444);
    }
    .dam-block-tag {
      background: rgba(255, 255, 255, 0.06);
      padding: 2px 6px;
      border-radius: 4px;
      font-size: 11px;
      color: #e2e8f0;
    }

    /* Movement Tab View */
    .dam-movement-view {
      padding: 18px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .dam-mv-card {
      background: #1e293b;
      border: 1px solid rgba(255, 255, 255, 0.08);
      border-radius: 12px;
      padding: 16px;
    }
    .dam-mv-card h3 {
      font-size: 13.5px;
      font-weight: 800;
      color: #f8fafc;
      margin: 0 0 12px 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .dam-mv-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .dam-mv-item {
      background: #0f172a;
      padding: 10px 12px;
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .dam-mv-lbl { font-size: 11px; color: #94a3b8; }
    .dam-mv-txt { font-weight: 700; }

    .dam-alert-box {
      margin-top: 14px;
      background: rgba(239, 68, 68, 0.12);
      border: 1px solid rgba(239, 68, 68, 0.4);
      border-radius: 8px;
      padding: 12px;
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 12px;
      line-height: 1.5;
    }

    .dam-clusters-list {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 10px;
      margin-top: 6px;
    }
    .dam-cl-item {
      background: #0f172a;
      border: 1px solid rgba(255, 255, 255, 0.06);
      border-radius: 8px;
      padding: 10px 12px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }

    /* Footer */
    .dam-footer {
      padding: 12px 20px;
      background: #1e293b;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .dam-footer-meta { font-size: 11.5px; color: #94a3b8; }

    .dam-btn {
      border: none;
      font-size: 12px;
      font-weight: 700;
      padding: 7px 14px;
      border-radius: 8px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: all 0.15s;
    }
    .dam-btn-primary { background: linear-gradient(135deg, #f59e0b, #d97706); color: #000; }
    .dam-btn-primary:hover { filter: brightness(1.1); }
    .dam-btn-export { background: #0284c7; color: #fff; }
    .dam-btn-export:hover { background: #0369a1; }
    .dam-btn-sm { font-size: 11px; padding: 5px 10px; background: rgba(56, 189, 248, 0.2); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.4); }
  `;
  document.head.appendChild(styleEl);

  // Initialize engine automatically on script load
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => LightningAnalysisEngine.init());
  } else {
    LightningAnalysisEngine.init();
  }

  // Export to window
  window.LightningAnalysisEngine = LightningAnalysisEngine;

})(window);
