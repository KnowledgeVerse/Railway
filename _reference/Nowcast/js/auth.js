// Global Authentication & Navigation System

const VALID_USERS = {
  'lalkamal': { password: 'Kamal@007', role: 'admin', name: 'Admin 1' },
  'Kamal': { password: 'Kamal@007', role: 'admin', name: 'Admin 2' },
  '42492': { password: '42492', role: 'operator', name: 'Operator' }
};

// Force login popup on new session
let sessionStarted = sessionStorage.getItem('swfc_session_started');
if (!sessionStarted) {
  sessionStorage.setItem('swfc_session_started', 'true');
  localStorage.removeItem('swfc_currentUser');
  sessionStorage.removeItem('swfc_isGuest');
  sessionStorage.removeItem('kamalChatHistory');
}

let swfc_currentUser = JSON.parse(localStorage.getItem('swfc_currentUser')) || null;
let swfc_isGuest = JSON.parse(sessionStorage.getItem('swfc_isGuest')) || false;
let swfc_loginHistory = JSON.parse(localStorage.getItem('swfc_loginHistory')) || [];
let swfc_cachedLocation = null;

function saveAuthState() {
  localStorage.setItem('swfc_currentUser', JSON.stringify(swfc_currentUser));
  sessionStorage.setItem('swfc_isGuest', JSON.stringify(swfc_isGuest));
  localStorage.setItem('swfc_loginHistory', JSON.stringify(swfc_loginHistory));
}

async function fetchLocationData() {
  // Primary API
  try {
    const res = await fetch('https://ipapi.co/json/');
    if (!res.ok) throw new Error('Primary API failed');
    const data = await res.json();
    if (data.error) throw new Error(data.reason || 'Primary API rate limited');
    return {
      ip: data.ip || 'Unknown',
      city: data.city || 'Unknown',
      region: data.region || 'Unknown',
      isp: data.org || 'Unknown'
    };
  } catch (e) {
    console.warn('ipapi.co failed, trying fallback 1...', e);
    
    // Fallback 1: ip-api.com (No HTTPS on free tier, using http or relying on local IP if mixed content blocks it, but it works on localhost)
    try {
      const res = await fetch('http://ip-api.com/json/');
      if (!res.ok) throw new Error('Fallback 1 failed');
      const data = await res.json();
      return {
        ip: data.query || 'Unknown',
        city: data.city || 'Unknown',
        region: data.regionName || 'Unknown',
        isp: data.isp || 'Unknown'
      };
    } catch (e2) {
      console.warn('ip-api.com failed, trying fallback 2...', e2);
      
      // Fallback 2: ipinfo.io
      try {
        const res = await fetch('https://ipinfo.io/json');
        if (!res.ok) throw new Error('Fallback 2 failed');
        const data = await res.json();
        return {
          ip: data.ip || 'Unknown',
          city: data.city || 'Unknown',
          region: data.region || 'Unknown',
          isp: data.org || 'Unknown'
        };
      } catch (e3) {
        console.error('All location APIs failed.', e3);
        
        // Final fallback: local timezone guessing
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const cityGuess = tz.split('/').pop().replace('_', ' ');
        return { ip: 'Local/Blocked', city: cityGuess || 'Unknown', region: 'Timezone based', isp: 'Unknown' };
      }
    }
  }
}

async function addLoginHistory(userRole, userName) {
  // Use cached location if available to avoid blocking login, fallback if not ready
  const loc = swfc_cachedLocation || { ip: 'Pending', city: 'Unknown', region: 'Unknown', isp: 'Unknown' };
  const entry = {
    id: Date.now(),
    name: userName,
    role: userRole,
    timestamp: new Date().toLocaleString('en-IN'),
    location: loc.city + ', ' + loc.region,
    ip: loc.ip,
    isp: loc.isp
  };
  
  // Save to local storage
  swfc_loginHistory.unshift(entry);
  if (swfc_loginHistory.length > 500) swfc_loginHistory.pop();
  saveAuthState();
  
  // Save to backend database
  fetch('api/save_login_history.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(entry),
    keepalive: true
  }).catch(e => {
    console.error('Failed to save login history to DB:', e);
  });
}

async function handleGlobalLogin(e) {
  e.preventDefault();
  const user = document.getElementById('globalLoginUser').value.trim();
  const pass = document.getElementById('globalLoginPass').value.trim();
  const err = document.getElementById('globalLoginError');

  if (VALID_USERS[user] && VALID_USERS[user].password === pass) {
    // Save credentials in cache as requested by user
    localStorage.setItem('swfc_savedUser', user);
    localStorage.setItem('swfc_savedPass', pass);

    swfc_currentUser = { id: user, role: VALID_USERS[user].role, name: VALID_USERS[user].name };
    swfc_isGuest = false;
    saveAuthState();
    
    // Show loading on button or somehow prevent multiple clicks while waiting
    const btn = e.target.querySelector('button[type="submit"]');
    if(btn) { btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...'; btn.disabled = true; }
    
    await addLoginHistory(swfc_currentUser.role, swfc_currentUser.name);
    closeGlobalLogin();
    sessionStorage.removeItem('kamalChatHistory');
    window.location.reload(); // Reload to apply RBAC UI
  } else {
    err.style.display = 'block';
    err.textContent = 'Invalid credentials';
    // Log failed attempt
    const failedName = user ? 'Failed: ' + user : 'Failed Attempt';
    await addLoginHistory('failed', failedName);
  }
}

async function setGuestMode() {
  const btn = document.querySelector('.guest-btn');
  if(btn) { btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Loading...'; btn.disabled = true; }
  
  swfc_currentUser = null;
  swfc_isGuest = true;
  saveAuthState();
  await addLoginHistory('guest', 'Guest User');
  closeGlobalLogin();
  sessionStorage.removeItem('kamalChatHistory');
  window.location.reload();
}

function handleGlobalLogout() {
  swfc_currentUser = null;
  swfc_isGuest = false;
  localStorage.removeItem('swfc_currentUser');
  sessionStorage.removeItem('swfc_isGuest');
  sessionStorage.removeItem('kamalChatHistory');
  window.location.reload();
}

function closeGlobalLogin() {
  const modal = document.getElementById('globalLoginModal');
  if (modal) modal.style.display = 'none';
}

function showGlobalLogin() {
  const modal = document.getElementById('globalLoginModal');
  if (modal) modal.style.display = 'flex';
}

function injectGlobalUI() {
  const savedUser = localStorage.getItem('swfc_savedUser') || '';
  const savedPass = localStorage.getItem('swfc_savedPass') || '';

  // Inject Sidebar
  const sidebarHTML = `
    `;
  
  // Inject Login Modal
  
  const loginHTML = `
    <div id="globalLoginModal" style="display:none; position:fixed; top:0; left:0; width:100%; height:100%; background:rgba(0,0,0,0.8); backdrop-filter:blur(8px); z-index:10000; justify-content:center; align-items:center;">
      <div style="background:#0B1120; border:1px solid rgba(255,255,255,0.05); box-shadow:0 20px 50px rgba(0,0,0,0.8); border-radius:12px; padding:40px; width:100%; max-width:420px; text-align:center; position:relative;">
        
        <div style="background:rgba(255,255,255,0.03); width:64px; height:64px; border-radius:16px; display:flex; align-items:center; justify-content:center; margin:0 auto 20px auto; box-shadow:inset 0 0 20px rgba(56, 189, 248, 0.1); border:1px solid rgba(56, 189, 248, 0.2);">
          <i class="fas fa-cloud" style="color:#38bdf8; font-size:28px;"></i>
        </div>

        <h2 style="color:white; margin:0 0 5px 0; font-size:22px; font-weight:700; letter-spacing:0.5px;">Welcome Back</h2>
        <p style="color:#94a3b8; font-size:12px; margin-bottom:30px; font-weight:500;">Bihar Weather Nowcast Warning</p>
        
        <div id="globalLoginError" style="display:none; background:#fee2e2; color:#ef4444; padding:10px; border-radius:8px; font-size:13px; margin-bottom:20px; font-weight:600;"></div>
        
        <form onsubmit="handleGlobalLogin(event)" style="text-align:left;">
          
          <label style="color:#64748b; font-size:10px; font-weight:700; letter-spacing:1px; margin-bottom:6px; display:block;">USERNAME</label>
          <input type="text" id="globalLoginUser" value="${savedUser}" placeholder="Enter username" required style="width:100%; padding:14px; margin-bottom:20px; border-radius:8px; border:1px solid rgba(255,255,255,0.05); background:#0f172a; color:white; font-size:14px; outline:none; transition:border 0.3s;" onfocus="this.style.border='1px solid #4f46e5'" onblur="this.style.border='1px solid rgba(255,255,255,0.05)'">
          
          <label style="color:#64748b; font-size:10px; font-weight:700; letter-spacing:1px; margin-bottom:6px; display:block;">PASSWORD</label>
          <div style="position:relative; margin-bottom:30px;">
            <input type="password" id="globalLoginPass" value="${savedPass}" placeholder="Enter password" required style="width:100%; padding:14px; border-radius:8px; border:1px solid rgba(255,255,255,0.05); background:#0f172a; color:white; font-size:14px; outline:none; transition:border 0.3s;" onfocus="this.style.border='1px solid #4f46e5'" onblur="this.style.border='1px solid rgba(255,255,255,0.05)'">
            <i class="fas fa-eye" style="position:absolute; right:15px; top:15px; color:#64748b; cursor:pointer;" onclick="const p=document.getElementById('globalLoginPass'); p.type=p.type==='password'?'text':'password'; this.classList.toggle('fa-eye-slash');"></i>
          </div>

          <button type="submit" style="width:100%; padding:14px; border-radius:8px; border:none; background:linear-gradient(90deg, #4f46e5, #3b82f6); color:white; font-size:14px; font-weight:700; cursor:pointer; margin-bottom:25px; transition:opacity 0.2s; display:flex; justify-content:center; align-items:center; gap:8px;" onmouseover="this.style.opacity='0.9'" onmouseout="this.style.opacity='1'"><i class="fas fa-sign-in-alt"></i> Secure Login</button>
        </form>
        
        <!--
        <div style="position:relative; text-align:center; margin-bottom:25px;">
          <hr style="border-color:rgba(255,255,255,0.05); margin:0;">
          <span style="position:absolute; top:-9px; left:50%; transform:translateX(-50%); background:#0B1120; color:#64748b; font-size:11px; padding:0 15px; font-weight:600;">OR</span>
        </div>
        
        <button type="button" onclick="setGuestMode()" style="width:100%; padding:14px; border-radius:8px; border:none; background:linear-gradient(90deg, #10b981, #059669); color:white; font-size:13px; font-weight:700; cursor:pointer; transition:opacity 0.2s; display:flex; justify-content:center; align-items:center; gap:8px; margin-bottom:30px;" onmouseover="this.style.opacity='0.9'" onmouseout="this.style.opacity='1'"><i class="fas fa-globe"></i> Continue without login (Guest Mode)</button>
        -->

        <div style="border-top:1px solid rgba(255,255,255,0.05); padding-top:20px; font-size:11px; color:#64748b; display:flex; justify-content:center; align-items:center; gap:6px;">
          <i class="fas fa-map-marker-alt"></i> Login from: <span id="loginLocationSpan">Fetching...</span>
        </div>
      </div>
    </div>
  `;


  document.body.insertAdjacentHTML('beforeend', loginHTML);
}

document.addEventListener("DOMContentLoaded", () => {
  injectGlobalUI();
  if (!swfc_currentUser && !swfc_isGuest) {
    showGlobalLogin();
  }
  
  // Preload location data so it doesn't delay login
  fetchLocationData().then(loc => {
    swfc_cachedLocation = loc;
    const locSpan = document.getElementById('loginLocationSpan');
    if (locSpan) {
      locSpan.textContent = loc.city + ', ' + loc.region;
    }
  }).catch(e => console.error("Location fetch failed:", e));
});

window.openLoginModal = showGlobalLogin;
window.closeLoginModal = closeGlobalLogin;
