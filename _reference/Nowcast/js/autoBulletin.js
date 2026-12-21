// js/autoBulletin.js
// 1️⃣7️⃣ & 1️⃣8️⃣ NOWCAST BULLETIN AUTO GENERATOR (HINDI + ENGLISH)

function generateAutoBulletin() {
  let warningPolys =
    typeof drawnItems !== "undefined" ? drawnItems.getLayers() : [];

  if (warningPolys.length === 0) {
    alert(
      "No Warning Polygons drawn on the map. Please draw a polygon first or use standard district selection.",
    );
    return;
  }

  let allPhenomena = new Set();
  let highestLevel = "Yellow";

  // Read attributes from drawn Polygons
  warningPolys.forEach((layer) => {
    if (layer.feature && layer.feature.properties) {
      const props = layer.feature.properties;

      // Collect phenomena
      if (props.phenomena) {
        props.phenomena.forEach((p) => allPhenomena.add(p));
      }

      // Detect highest warning
      if (props.warningColor === "#f44336") highestLevel = "Red";
      else if (props.warningColor === "#ff9800" && highestLevel !== "Red")
        highestLevel = "Orange";
    }
  });

  const phenomArr = Array.from(allPhenomena);
  const hasThunder =
    phenomArr.includes("thunderstorm") || phenomArr.includes("lightning");

  // Hindi Construct
  let phenomHi = [];
  if (hasThunder) phenomHi.push("मेघ गर्जन तथा वज्रपात");
  if (phenomArr.includes("rain")) phenomHi.push("भारी वर्षा");
  if (phenomArr.includes("hail")) phenomHi.push("ओलावृष्टि");
  if (phenomArr.includes("gusty_wind"))
    phenomHi.push("तेज हवा (40-50 किमी/घंटा)");

  // English Construct
  let phenomEn = [];
  if (hasThunder) phenomEn.push("Thunderstorm with lightning");
  if (phenomArr.includes("rain")) phenomEn.push("Heavy Rain");
  if (phenomArr.includes("hail")) phenomEn.push("Hailstorm");
  if (phenomArr.includes("gusty_wind"))
    phenomEn.push("Gusty Winds (40-50 Kmph)");

  // Target District text logic (We bridge drawn logic by grabbing globally selected districts or a standard text if none selected)
  let distEnStr = "the selected map regions";
  let distHiStr = "मानचित्र पर चयनित क्षेत्रों";

  if (
    typeof selectedDistricts !== "undefined" &&
    selectedDistricts.length > 0 &&
    typeof districtsData !== "undefined"
  ) {
    let selEn = [];
    let selHi = [];
    selectedDistricts.forEach((id) => {
      const dist = districtsData.find((d) => d.id === id);
      if (dist) {
        selEn.push(dist.en || dist.name);
        selHi.push(dist.hi || dist.hindi);
      }
    });
    distEnStr = selEn.join(", ") + " districts";
    distHiStr = selHi.join(", ") + " जिलों";
  }

  const hiText = `अगले 1-3 घंटों के दौरान ${distHiStr} में ${phenomHi.join(" और ")} की संभावना है।`;
  const enText = `${phenomEn.join(" and ")} likely over ${distEnStr} during next 1-3 hours.`;

  // Inject directly into the standard Warning Panels output
  const hiEl = document.getElementById("warningTextHindi");
  const enEl = document.getElementById("warningTextEnglish");

  if (hiEl) hiEl.innerText = hiText;
  if (enEl) enEl.innerText = enText;

  // Open Output
  const outputDiv = document.getElementById("nowcastOutput");
  if (outputDiv) {
    outputDiv.style.display = "block";
    outputDiv.classList.add("active");
    outputDiv.scrollIntoView({ behavior: "smooth" });
  }

  // Set standard warning level box
  if (typeof selectWarningLevel === "function") {
    selectWarningLevel(highestLevel.toLowerCase());
  }
}

// Feature 7: Official Meteorological Bulletin PDF Builder
function generatePremiumBulletinPDF() {
  if (typeof html2pdf === "undefined" || typeof html2canvas === "undefined") {
    alert("PDF libraries are still loading. Please try again.");
    return;
  }
  
  if (typeof showLoading === "function") showLoading();
  
  const issueTime = new Date().toLocaleString("en-IN");
  const validUntil = new Date(Date.now() + 3*3600*1000).toLocaleString("en-IN");
  const warningLevel = (typeof selectedWarningLevel !== 'undefined') ? selectedWarningLevel.toUpperCase() : "YELLOW";
  
  const textEn = document.getElementById("warningTextEnglish")?.value || document.getElementById("warningTextEnglish")?.innerText || "";
  const textHi = document.getElementById("warningTextHindi")?.value || document.getElementById("warningTextHindi")?.innerText || "";
  
  const rainIntensity = document.getElementById("rainIntensitySelect")?.value || "—";
  
  let windSpeed = "—";
  const windRadio = document.querySelector('.wind-option input[type="radio"]:checked');
  if (windRadio) windSpeed = windRadio.value + " km/h";
  
  let districts = "—";
  if (typeof selectedDistricts !== 'undefined' && window.districtsData) {
    districts = selectedDistricts.map(id => {
      const d = window.districtsData.find(x => x.id === id);
      return d ? d.name : id;
    }).join(", ");
  }

  const mapElement = document.getElementById("map");
  if (!mapElement) {
    alert("Map element not found.");
    if (typeof hideLoading === "function") hideLoading();
    return;
  }
  
  html2canvas(mapElement, { useCORS: true, logging: false }).then(canvas => {
    const mapImgData = canvas.toDataURL("image/png");
    
    const container = document.createElement("div");
    container.style.position = "absolute";
    container.style.left = "-9999px";
    container.style.top = "-9999px";
    container.style.width = "750px";
    container.style.padding = "30px";
    container.style.background = "#fff";
    container.style.color = "#333";
    container.style.fontFamily = "'Inter', 'Noto Sans Devanagari', sans-serif";
    
    const warningColor = warningLevel === "RED" ? "#c0392b" : warningLevel === "ORANGE" ? "#d35400" : "#f39c12";
    
    container.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 3px double #2c3e50; padding-bottom: 12px; margin-bottom: 20px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <div style="font-weight: 900; font-size: 28px; color: #2c3e50; line-height: 1;">IMD</div>
          <div style="border-left: 2px solid #ccc; padding-left: 10px;">
            <div style="font-size: 11px; font-weight: 700; color: #555; text-transform: uppercase;">India Meteorological Department</div>
            <div style="font-size: 14px; font-weight: 800; color: #2c3e50;">State Meteorological Centre, Patna</div>
            <div style="font-size: 10px; color: #777;">Government of India</div>
          </div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 14px; font-weight: 800; color: #c0392b; letter-spacing: 0.5px;">NOWCAST WARNING BULLETIN</div>
          <div style="font-size: 11px; font-weight: 700; color: #555; margin-top: 4px;">Ref No: SMC/PAT/NW/\${Date.now().toString().slice(-6)}</div>
        </div>
      </div>
      
      <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px;">
        <tr style="background: #f8fafc; border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 8px; font-weight: 700; width: 120px; color: #475569;">Issue Time:</td>
          <td style="padding: 8px; color: #1e293b;">\${issueTime}</td>
          <td style="padding: 8px; font-weight: 700; width: 120px; color: #475569;">Valid Until:</td>
          <td style="padding: 8px; color: #1e293b;">\${validUntil} (Next 3 Hours)</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 8px; font-weight: 700; color: #475569;">Warning Level:</td>
          <td style="padding: 8px;"><span style="background: \${warningColor}; color: white; padding: 2px 8px; border-radius: 4px; font-weight: 800; font-size: 11px; text-transform: uppercase;">\${warningLevel}</span></td>
          <td style="padding: 8px; font-weight: 700; color: #475569;">Rain / Wind:</td>
          <td style="padding: 8px; color: #1e293b;">Rain: \${rainIntensity} | Wind: \${windSpeed}</td>
        </tr>
      </table>

      <div style="background: #f1f5f9; border-radius: 8px; padding: 12px; margin-bottom: 20px;">
        <div style="font-size: 12px; font-weight: 700; color: #475569; margin-bottom: 4px; text-transform: uppercase;"><i class="fas fa-map-marker-alt" style="color: #6366f1;"></i> Districts Under Warning (प्रभावित जिले)</div>
        <div style="font-size: 14px; font-weight: 700; color: #1e293b;">\${districts}</div>
      </div>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 20px;">
        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #fff;">
          <div style="font-size: 11px; font-weight: 700; color: #64748b; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; margin-bottom: 8px; text-transform: uppercase;">Warning Message (English)</div>
          <div style="font-size: 12px; line-height: 1.6; color: #1e293b; font-weight: 500;">\${textEn || "No English text generated."}</div>
        </div>
        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #fff;">
          <div style="font-size: 11px; font-weight: 700; color: #64748b; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; margin-bottom: 8px; text-transform: uppercase;">चेतावनी संदेश (हिन्दी)</div>
          <div style="font-size: 12px; line-height: 1.6; color: #1e293b; font-weight: 500;">\${textHi || "कोई हिन्दी संदेश जनरेट नहीं हुआ।"}</div>
        </div>
      </div>

      <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 8px; text-align: center; margin-bottom: 20px; background: #fafafa;">
        <div style="font-size: 11px; font-weight: 700; color: #64748b; margin-bottom: 6px; text-align: left; text-transform: uppercase;">Bihar Warning Map (मानचित्र)</div>
        <img src="\${mapImgData}" style="width: 100%; max-height: 380px; object-fit: contain; border-radius: 6px; border: 1px solid #e2e8f0;" alt="Warning Map" />
      </div>

      <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; font-size: 11px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 15px;">
        <div>
          <div>* Nowcast weather warnings are valid for 3 hours from issue time.</div>
          <div>* Contact: smcpatna@imd.gov.in | website: mausam.imd.gov.in/patna</div>
        </div>
        <div style="text-align: center; min-width: 150px;">
          <div style="height: 40px;"></div>
          <div style="border-top: 1px solid #94a3b8; padding-top: 4px; font-weight: 700; color: #334155;">Duty Officer</div>
          <div>SWFC Patna</div>
        </div>
      </div>
    `;
    
    document.body.appendChild(container);
    
    const opt = {
      margin:       0.3,
      filename:     `IMD_Bihar_Nowcast_Bulletin_\${Date.now()}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true, logging: false },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    
    html2pdf().set(opt).from(container).save().then(() => {
      document.body.removeChild(container);
      if (typeof hideLoading === "function") hideLoading();
    }).catch(err => {
      console.error("PDF generation failed:", err);
      if (typeof hideLoading === "function") hideLoading();
    });
  }).catch(err => {
    console.error("Map capture failed:", err);
    if (typeof hideLoading === "function") hideLoading();
  });
}
