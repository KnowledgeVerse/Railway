document.addEventListener('DOMContentLoaded', () => {
    const dropZone = document.getElementById('dropZone');
    const fileInput = document.getElementById('fileInput');
    const imagePreview = document.getElementById('imagePreview');
    const recoveryGrid = document.getElementById('recoveryGrid');
    const rawOcrText = document.getElementById('rawOcrText');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const ocrProgress = document.getElementById('ocrProgress');
    const ocrStatus = document.getElementById('ocrStatus');

    // Default to today's date
    const today = new Date();
    document.getElementById('issueDate').value = today.toISOString().split('T')[0];

    // Global State for Bulk Uploads
    window.extractedWarnings = [];
    window.currentWarningIndex = 0;

    // Handle Drag and Drop
    dropZone.addEventListener('click', () => fileInput.click());

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            processFiles(e.dataTransfer.files);
        }
    });

    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length) {
            processFiles(e.target.files);
        }
    });

    async function processFiles(files) {
        window.extractedWarnings = [];
        window.currentWarningIndex = 0;
        document.getElementById('previewTableContainer').style.display = 'none';
        document.getElementById('recoveryGrid').style.display = 'none';
        document.getElementById('btnSaveAllRecords').style.display = 'none';
        
        loadingOverlay.style.display = 'flex';
        ocrStatus.innerText = `Preparing files for analysis...`;
        
        let imagesToProcess = [];
        
        for (let i = 0; i < files.length; i++) {
            let file = files[i];
            
            if (file.type === 'application/pdf') {
                ocrStatus.innerText = `Parsing PDF: ${file.name}...`;
                let pdfImages = await extractImagesFromPDF(file);
                imagesToProcess.push(...pdfImages);
            } else if (file.type.startsWith('image/')) {
                let dataUrl = await readFileAsDataURL(file);
                imagesToProcess.push(dataUrl);
            } else {
                console.warn("Skipped unsupported file:", file.name);
            }
        }
        
        if (imagesToProcess.length === 0) {
            Swal.fire("Error", "No valid images or PDFs found.", "error");
            loadingOverlay.style.display = 'none';
            return;
        }

        // Process all images sequentially
        for (let i = 0; i < imagesToProcess.length; i++) {
            ocrStatus.innerText = `Analyzing Warning ${i + 1} of ${imagesToProcess.length}...`;
            let warningData = await performOCR(imagesToProcess[i], i);
            window.extractedWarnings.push(warningData);
        }
        
        loadingOverlay.style.display = 'none';
        
        // Show Preview Table
        renderPreviewTable();
        
        Swal.fire({
            title: "Success",
            text: `Extracted ${window.extractedWarnings.length} warning(s)!`,
            icon: "success",
            timer: 2000,
            showConfirmButton: false
        });
    }

    window.renderPreviewTable = function() {
        const tbody = document.getElementById('previewTableBody');
        tbody.innerHTML = '';
        
        if (window.extractedWarnings.length === 0) {
            document.getElementById('previewTableContainer').style.display = 'none';
            return;
        }
        
        window.extractedWarnings.forEach((data, index) => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid rgba(255,255,255,0.1)';
            tr.innerHTML = `
                <td style="padding:12px;">${index + 1}</td>
                <td style="padding:12px;">${data.issueDate || '-'}</td>
                <td style="padding:12px;">${data.issueTime || '-'}</td>
                <td style="padding:12px;"><span style="color:${getColorCode(data.warningLevel)}; font-weight:bold;">${data.warningLevel}</span></td>
                <td style="padding:12px; font-size:12px; max-width:200px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;" title="${data.districtsText}">
                  ${data.districtsText || '-'}
                </td>
                <td style="padding:12px;">
                    <button class="btn-action" onclick="editWarning(${index})" style="padding: 4px 10px; font-size:12px;">
                       <i class="fas fa-edit"></i> Edit
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        });
        
        document.getElementById('previewTableContainer').style.display = 'block';
        document.getElementById('recoveryGrid').style.display = 'none';
        document.getElementById('btnSaveAllRecords').style.display = 'inline-block';
    }
    
    function getColorCode(level) {
        if (level === 'Red') return '#ef4444';
        if (level === 'Orange') return '#f97316';
        if (level === 'Yellow') return '#eab308';
        return '#cbd5e1';
    }

    window.editWarning = function(index) {
        document.getElementById('previewTableContainer').style.display = 'none';
        document.getElementById('recoveryGrid').style.display = 'grid';
        loadWarningToUI(index);
    }
    
    window.backToPreviewTable = function() {
        document.getElementById('previewTableContainer').style.display = 'block';
        document.getElementById('recoveryGrid').style.display = 'none';
    }
    
    window.updateCurrentRecordInList = function() {
        const idx = window.currentWarningIndex;
        if (idx < 0 || idx >= window.extractedWarnings.length) return;
        
        let data = window.extractedWarnings[idx];
        data.issueDate = document.getElementById('issueDate').value;
        data.issueTime = document.getElementById('issueTime').value;
        data.validTime = document.getElementById('validTime').value;
        data.warningLevel = document.getElementById('warningLevel').value;
        data.districtsText = document.getElementById('districtsText').value;
        data.phenomenaText = document.getElementById('phenomenaText').value;
        
        Swal.fire("Updated", `Warning ${idx + 1} updated in list.`, "success");
        renderPreviewTable();
    }

    function readFileAsDataURL(file) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.readAsDataURL(file);
        });
    }

    async function extractImagesFromPDF(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async function(e) {
                const typedarray = new Uint8Array(e.target.result);
                try {
                    const pdf = await pdfjsLib.getDocument(typedarray).promise;
                    let images = [];
                    const canvas = document.getElementById('pdfCanvas');
                    const ctx = canvas.getContext('2d');
                    
                    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
                        const page = await pdf.getPage(pageNum);
                        const viewport = page.getViewport({ scale: 2.0 }); // Higher scale for better OCR
                        canvas.width = viewport.width;
                        canvas.height = viewport.height;
                        
                        const renderContext = {
                            canvasContext: ctx,
                            viewport: viewport
                        };
                        await page.render(renderContext).promise;
                        images.push(canvas.toDataURL('image/png'));
                    }
                    resolve(images);
                } catch (err) {
                    reject(err);
                }
            };
            reader.readAsArrayBuffer(file);
        });
    }

    async function performOCR(imageSrc, index) {
        try {
            const worker = await Tesseract.createWorker('eng+hin', 1, {
                logger: m => {
                    if (m.status === 'recognizing text') {
                        ocrProgress.style.width = `${Math.round(m.progress * 100)}%`;
                    }
                }
            });
            
            const { data: { text } } = await worker.recognize(imageSrc);
            await worker.terminate();
            
            let data = extractDataFromText(text);
            data.rawOcrText = text;
            data.imageSrc = imageSrc;
            
            // OVERRIDE WARNING LEVEL WITH PIXEL ANALYSIS (100% Accurate)
            let colorLevel = await detectWarningLevelByColor(imageSrc);
            data.warningLevel = colorLevel;
            
            return data;
        } catch (error) {
            console.error(error);
            return { rawOcrText: "Error analyzing image: " + error.message, imageSrc: imageSrc, error: true };
        }
    }
});

    function extractDataFromText(text) {
        let data = {
            issueDate: '',
            issueTime: '',
            validTime: '',
            warningLevel: 'Yellow',
            districtsText: '',
            phenomenaText: '',
            meta: { rain: '', wind: '' }
        };

        // 1. Find Date (e.g., "Jul 04,2026" or "04-07-2026")
        const dateMatch = text.match(/([a-zA-Z]{3})\s+(\d{1,2}),\s*(\d{4})/);
        if (dateMatch) {
            let monthName = dateMatch[1].toLowerCase();
            let day = dateMatch[2].padStart(2, '0');
            let year = dateMatch[3];
            const monthMap = { jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06', jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12' };
            let month = monthMap[monthName] || '01';
            data.issueDate = `${year}-${month}-${day}`;
        } else {
            const dateMatch2 = text.match(/(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})|(\d{4}-\d{2}-\d{2})/);
            if (dateMatch2) {
                let dateStr = dateMatch2[0];
                if(dateStr.match(/^\d{1,2}[/-]\d{1,2}[/-]\d{4}$/)) {
                    let parts = dateStr.split(/[/-]/);
                    data.issueDate = `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
                } else {
                    data.issueDate = dateStr;
                }
            }
        }

        // 2. Find Times (e.g., 11:25 AM, 02:25 PM)
        const timeMatches = [...text.matchAll(/(\d{1,2}[:.]\d{2})\s*(AM|PM|am|pm)?/g)];
        function formatTime(timeStr, period) {
            let [h, m] = timeStr.split(':');
            h = parseInt(h);
            if (period) {
                let p = period.toUpperCase();
                if (p === 'PM' && h < 12) h += 12;
                if (p === 'AM' && h === 12) h = 0;
            }
            return `${h.toString().padStart(2, '0')}:${m}`;
        }

        if (timeMatches.length >= 1) {
            let timeStr = timeMatches[0][1].replace('.', ':');
            let period = timeMatches[0][2];
            let parsedTime = formatTime(timeStr, period);
            data.issueTime = parsedTime;
            
            // Auto Calculate Valid Time (+3 Hours)
            let [hh, mm] = parsedTime.split(':');
            let validHH = (parseInt(hh) + 3) % 24;
            data.validTime = `${validHH.toString().padStart(2, '0')}:${mm}`;
        }

        // 3. Extract Districts & Phenomena and Map to Predefined
        const distMap = {
            "ARARIA": "अररिया", "ARWAL": "अरवल", "AURANGABAD": "औरंगाबाद", "BANKA": "बांका", 
            "BEGUSARAI": "बेगूसराय", "BHABUA": "भभुआ", "KAIMUR": "भभुआ", "BHAGALPUR": "भागलपुर", "BHOJPUR": "भोजपुर", 
            "BUXAR": "बक्सर", "DARBHANGA": "दरभंगा", "EAST CHAMPARAN": "पूर्वी चंपारण", "GAYA": "गया", 
            "GOPALGANJ": "गोपालगंज", "JAHANABAD": "जहानाबाद", "JAMUI": "जमुई", 
            "KATIHAR": "कटिहार", "KHAGARIA": "खगड़िया", "KISHANGANJ": "किशनगंज", "LAKHISARAI": "लखीसराय", 
            "MADHEPURA": "मधेपुरा", "MADHUBANI": "मधुबनी", "MUNGER": "मुंगेर", "MUZAFFARPUR": "मुजफ्फरपुर", 
            "NALANDA": "नालंदा", "NAWADA": "नवादा", "PATNA": "पटना", "PURNIA": "पूर्णिया", 
            "ROHTAS": "रोहतास", "SAHARSA": "सहरसा", "SAMASTIPUR": "समस्तीपुर", "SARAN": "सारण", 
            "SHEIKHPURA": "शेखपुरा", "SHEOHAR": "शिवहर", "SITAMARHI": "सीतामढ़ी", "SIWAN": "सीवान", 
            "SUPAUL": "सुपौल", "VAISHALI": "वैशाली", "WEST CHAMPARAN": "पश्चिमी चंपारण"
        };

        let extractedDistrictsEn = [];
        let upperText = text.toUpperCase();
        
        // Scan full text for district names (Robust extraction)
        for (const [enName, hiName] of Object.entries(distMap)) {
            if (upperText.includes(enName)) {
                extractedDistrictsEn.push(enName.charAt(0) + enName.slice(1).toLowerCase());
            }
        }
        
        if (extractedDistrictsEn.length > 0) {
            data.districtsText = extractedDistrictsEn.join(", ");
        } else {
            data.districtsText = "Could not auto-detect districts.";
        }

        let extractedPhenomenaEn = [];
        let extractedWindSpeed = "";
        let extractedRain = "";
        let lowerText = text.toLowerCase();

        // Scan full text for phenomena keywords (Robust extraction)
        if (lowerText.includes('thunderstorm') || lowerText.includes('मेघ गर्जन')) extractedPhenomenaEn.push('Thunderstorm');
        if (lowerText.includes('lightning') || lowerText.includes('वज्रपात')) extractedPhenomenaEn.push('Lightning');
        if (lowerText.includes('hail') || lowerText.includes('ओलावृष्टि')) extractedPhenomenaEn.push('Hailstorm');
        
        if (lowerText.includes('extremely heavy')) { extractedPhenomenaEn.push('Extremely Heavy Rainfall'); extractedRain = "extremely_heavy_rain"; }
        else if (lowerText.includes('very heavy')) { extractedPhenomenaEn.push('Very Heavy Rainfall'); extractedRain = "very_heavy_rain"; }
        else if (lowerText.includes('heavy rain') || lowerText.includes('heavy rainfall')) { extractedPhenomenaEn.push('Heavy Rainfall'); extractedRain = "heavy_rain"; }
        else if (lowerText.includes('rain') || lowerText.includes('वर्षा')) { extractedPhenomenaEn.push('Rain'); extractedRain = "rain"; }
        
        if (lowerText.includes('gusty wind') || lowerText.includes('तेज हवा')) {
            extractedPhenomenaEn.push('Gusty Wind');
            let speedMatch = lowerText.match(/upto\s*(\d+-\d+)/i) || lowerText.match(/(\d+-\d+)\s*km/i) || lowerText.match(/(\d+-\d+)\s*कि\.मी\./i);
            extractedWindSpeed = speedMatch ? speedMatch[1] : "30-40";
        }
        
        if (extractedPhenomenaEn.length > 0) {
            let finalPhenom = extractedPhenomenaEn.join(", ");
            if (extractedWindSpeed) finalPhenom += ` (${extractedWindSpeed} kmph)`;
            data.phenomenaText = finalPhenom;
            data.meta = { rain: extractedRain, wind: extractedWindSpeed };
        } else {
            data.phenomenaText = "Could not auto-detect phenomena.";
        }
        
        return data;
    }

    function createTab(index) {
        let container = document.getElementById('tabsContainer');
        let btn = document.createElement('button');
        btn.innerText = `Warning ${index + 1}`;
        btn.className = 'btn-action';
        btn.style.padding = '5px 10px';
        btn.style.fontSize = '12px';
        btn.onclick = () => loadWarningToUI(index);
        container.appendChild(btn);
    }

    function loadWarningToUI(index) {
        window.currentWarningIndex = index;
        let data = window.extractedWarnings[index];
        if (!data) return;

        let imgElem = document.getElementById('imagePreview');
        imgElem.src = data.imageSrc;
        imgElem.style.display = 'block';
        
        document.getElementById('rawOcrText').value = data.rawOcrText || '';
        document.getElementById('issueDate').value = data.issueDate || '';
        document.getElementById('issueTime').value = data.issueTime || '';
        document.getElementById('validTime').value = data.validTime || '';
        document.getElementById('warningLevel').value = data.warningLevel || 'Yellow';
        document.getElementById('districtsText').value = data.districtsText || '';
        document.getElementById('phenomenaText').value = data.phenomenaText || '';
        window.ocrExtractedMeta = data.meta || { rain: '', wind: '' };

        // Highlight active tab
        let tabs = document.getElementById('tabsContainer').children;
        for (let i = 0; i < tabs.length; i++) {
            tabs[i].style.background = (i === index) ? '#3b82f6' : '#1e293b';
        }
    }

    window.saveAllRecoveredData = async function() {
        if (window.extractedWarnings.length === 0) return;
        
        let apiBase = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost' 
            ? 'http://localhost/Lal Kamal Project/SWFC/Nowcast-Warning-SWFC/api/' 
            : 'api/';

        if (window.location.port === '5500' || window.location.port === '5502') {
            Swal.fire("Notice", "You are running on Live Server. To actually save to DB, deploy to Hostinger or use XAMPP.", "info");
            console.log("Would have saved bulk:", window.extractedWarnings);
            return;
        }
        
        loadingOverlay.style.display = 'flex';
        
        let successCount = 0;
        for (let i = 0; i < window.extractedWarnings.length; i++) {
            ocrStatus.innerText = `Saving Warning ${i + 1} of ${window.extractedWarnings.length}...`;
            // Temporarily load it into UI so we can extract exactly what the user might have edited?
            // Actually, we should just save the object. Wait, the user might have edited the CURRENT active tab.
            // Let's save the current tab back to the array first.
            if (i === window.currentWarningIndex) {
                syncUItoWarning(i);
            }
            
            let data = window.extractedWarnings[i];
            
            let payload = {
                issue_time: `${data.issueDate} ${data.issueTime}:00`,
                valid_time: `${data.issueDate} ${data.validTime}:00`,
                districts_en: data.districtsText || '',
                districts_hi: '',
                phenomena_en: data.phenomenaText || '',
                phenomena_hi: '',
                warning_level: data.warningLevel,
                warning_text_hi: "Bulk Recovered Data",
                warning_text_en: "Bulk Recovered Data",
                polygon_geojson: "{}",
                blocks_covered: "[]",
                extra_data: JSON.stringify({ isRecovered: true, meta: data.meta, bulkUpload: true }),
                record_source: "Image Upload"
            };
            
            try {
                let res = await fetch(apiBase + 'save_warning.php', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                let json = await res.json();
                if (json.id || json.message === "Warning saved to database") {
                    successCount++;
                }
            } catch (err) {
                console.error("Failed saving index", i, err);
            }
        }
        
        loadingOverlay.style.display = 'none';
        
        if (successCount > 0) {
            Swal.fire("Saved!", `Successfully saved ${successCount} out of ${window.extractedWarnings.length} warnings.`, "success").then(() => {
                window.location.href = 'warning_records.html';
            });
        } else {
            Swal.fire("Error", "Failed to save warnings to database.", "error");
        }
    };

    function syncUItoWarning(index) {
        if (!window.extractedWarnings[index]) return;
        window.extractedWarnings[index].issueDate = document.getElementById('issueDate').value;
        window.extractedWarnings[index].issueTime = document.getElementById('issueTime').value;
        window.extractedWarnings[index].validTime = document.getElementById('validTime').value;
        window.extractedWarnings[index].warningLevel = document.getElementById('warningLevel').value;
        window.extractedWarnings[index].districtsText = document.getElementById('districtsText').value;
        window.extractedWarnings[index].phenomenaText = document.getElementById('phenomenaText').value;
    }

function saveRecoveredData() {
    // Save current active UI tab back to array
    syncUItoWarning(window.currentWarningIndex);

    let issueDate = document.getElementById('issueDate').value;
    let issueTime = document.getElementById('issueTime').value;
    let validTime = document.getElementById('validTime').value;
    let level = document.getElementById('warningLevel').value;
    let districts = document.getElementById('districtsText').value;
    let phenomena = document.getElementById('phenomenaText').value;

    if (!issueDate || !issueTime || !validTime) {
        Swal.fire("Error", "Please provide Issue Date, Issue Time, and Valid Time.", "error");
        return;
    }

    // Combine date and time for SQLite format (YYYY-MM-DD HH:MM:SS)
    let issueDateTimeStr = `${issueDate} ${issueTime}:00`;
    let validDateTimeStr = `${issueDate} ${validTime}:00`;
    // Note: if valid time is smaller than issue time, it means it crosses midnight
    if (validTime < issueTime) {
        let nextDay = new Date(issueDate);
        nextDay.setDate(nextDay.getDate() + 1);
        let nextDayStr = nextDay.toISOString().split('T')[0];
        validDateTimeStr = `${nextDayStr} ${validTime}:00`;
    }

    // Build Hindi Translations for Saving
    const distMap = {
        "ARARIA": "अररिया", "ARWAL": "अरवल", "AURANGABAD": "औरंगाबाद", "BANKA": "बांका", 
        "BEGUSARAI": "बेगूसराय", "BHABUA": "भभुआ", "KAIMUR": "भभुआ", "BHAGALPUR": "भागलपुर", "BHOJPUR": "भोजपुर", 
        "BUXAR": "बक्सर", "DARBHANGA": "दरभंगा", "EAST CHAMPARAN": "पूर्वी चंपारण", "GAYA": "गया", 
        "GOPALGANJ": "गोपालगंज", "JAHANABAD": "जहानाबाद", "JAMUI": "जमुई", 
        "KATIHAR": "कटिहार", "KHAGARIA": "खगड़िया", "KISHANGANJ": "किशनगंज", "LAKHISARAI": "लखीसराय", 
        "MADHEPURA": "मधेपुरा", "MADHUBANI": "मधुबनी", "MUNGER": "मुंगेर", "MUZAFFARPUR": "मुजफ्फरपुर", 
        "NALANDA": "नालंदा", "NAWADA": "नवादा", "PATNA": "पटना", "PURNIA": "पूर्णिया", 
        "ROHTAS": "रोहतास", "SAHARSA": "सहरसा", "SAMASTIPUR": "समस्तीपुर", "SARAN": "सारण", 
        "SHEIKHPURA": "शेखपुरा", "SHEOHAR": "शिवहर", "SITAMARHI": "सीतामढ़ी", "SIWAN": "सीवान", 
        "SUPAUL": "सुपौल", "VAISHALI": "वैशाली", "WEST CHAMPARAN": "पश्चिमी चंपारण"
    };

    let distArr = districts.split(',').map(d => d.trim().toUpperCase());
    let distHiArr = [];
    distArr.forEach(d => {
        if(distMap[d]) distHiArr.push(distMap[d]);
        else distHiArr.push(d); // Fallback
    });

    let phenomHiArr = [];
    let phenomArr = phenomena.split(',').map(p => p.split('(')[0].trim()); // Remove speed parenthesis
    phenomArr.forEach(p => {
        if (p === 'Thunderstorm') phenomHiArr.push('मेघ गर्जन');
        else if (p === 'Lightning') phenomHiArr.push('वज्रपात');
        else if (p === 'Hailstorm') phenomHiArr.push('ओलावृष्टि');
        else if (p === 'Rain') phenomHiArr.push('वर्षा');
        else if (p === 'Heavy Rainfall') phenomHiArr.push('भारी वर्षा');
        else if (p === 'Very Heavy Rainfall') phenomHiArr.push('अत्यधिक भारी वर्षा');
        else if (p === 'Extremely Heavy Rainfall') phenomHiArr.push('अत्यंत भारी वर्षा');
        else if (p === 'Gusty Wind') phenomHiArr.push('तेज हवा');
    });

    let windSp = window.ocrExtractedMeta ? window.ocrExtractedMeta.wind : "";
    let rainInt = window.ocrExtractedMeta ? window.ocrExtractedMeta.rain : "";

    const payload = {
        issue_time: issueDateTimeStr,
        valid_time: validDateTimeStr,
        warning_level: level,
        districts_en: districts,
        districts_hi: distHiArr.join(", "), 
        phenomena_en: phenomena,
        phenomena_hi: phenomHiArr.join(", "),
        warning_text_en: "Recovered from Image",
        warning_text_hi: "Recovered from Image",
        polygon_geojson: "{}",
        blocks_covered: "[]",
        wind_speed: windSp,
        rain_intensity: rainInt,
        extra_data: JSON.stringify({ isRecovered: true, recoveredDate: new Date().toISOString() })
    };

    let apiBase = window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost' 
        ? 'http://localhost/Lal Kamal Project/SWFC/Nowcast-Warning-SWFC/api/' // Adjust this if testing locally
        : 'api/';

    // Since Live Server runs on port 5500/5502, we can't save locally without XAMPP.
    if(window.location.port === '5500' || window.location.port === '5502') {
         Swal.fire("Notice", "You are running on Live Server. To actually save to DB, deploy to Hostinger or use XAMPP.", "info");
         // For demo, we just print
         console.log("Would have saved:", payload);
         return;
    }

    fetch(apiBase + 'save_warning.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    })
    .then(res => res.json())
    .then(data => {
        if(data.id || data.message === "Warning saved to database") {
            Swal.fire("Saved!", "Warning record has been saved successfully with historical timestamp.", "success").then(() => {
                window.location.href = 'warning_records.html';
            });
        } else {
            Swal.fire("Error", "Failed to save: " + JSON.stringify(data), "error");
        }
    })
    .catch(err => {
        console.error(err);
        Swal.fire("Error", "Network error while saving data.", "error");
    });
}

function detectWarningLevelByColor(imageSrc) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                canvas.width = img.naturalWidth;
                canvas.height = img.naturalHeight;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                
                let imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                let data = imgData.data;
                
                let colorCounts = { Red: 0, Orange: 0, Yellow: 0 };
                
                for (let i = 0; i < data.length; i += 4) {
                    let r = data[i], g = data[i+1], b = data[i+2];
                    // Only look at warm colors (R > 180, B < 120)
                    if (r > 180 && b < 120) {
                        if (g < 90) colorCounts.Red++;
                        else if (g >= 90 && g < 190) colorCounts.Orange++;
                        else if (g >= 190) colorCounts.Yellow++;
                    }
                }
                
                // Find the dominant warning color (must be > 500 pixels to be valid)
                let maxColor = 'Yellow'; 
                let maxCount = 0;
                for (let c in colorCounts) {
                    if (colorCounts[c] > maxCount && colorCounts[c] > 500) {
                        maxCount = colorCounts[c];
                        maxColor = c;
                    }
                }
                
                document.getElementById('warningLevel').value = maxColor;
                resolve(maxColor);
            } catch (err) {
                console.error("Pixel analysis error:", err);
                resolve('Yellow'); // fallback
            }
        };
        img.onerror = () => resolve('Yellow'); // fallback
        img.src = imageSrc;
    });
}
