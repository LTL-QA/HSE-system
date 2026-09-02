const SafetyApp = (() => {
  const maps = {
    'near-miss': {
      'Mechanical / Machinery': ['Machine Guard Missing','Moving Part Exposure','Machine Malfunction','Unsafe Machine Operation','Unexpected Machine Movement','Damaged Equipment','Other'],
      'Chemical / Spillage': ['Leakage','Spill','Improper Storage','Unlabelled Chemical','Incorrect Handling','Exposure Risk','Other'],
      'Electrical': ['Exposed Cable','Damaged Plug','Loose Connection','Open Electrical Panel','Water Near Electrical Equipment','Improper Isolation','Other'],
      'Ergonomic': ['Awkward Posture','Repetitive Motion','Poor Workstation Setup','Excessive Force','Manual Handling','Other'],
      'Housekeeping / Slip & Trip': ['Wet Floor','Obstructed Walkway','Uneven Surface','Material on Walkway','Poor Lighting','Oil / Chemical Spill','Other'],
      'PPE': ['PPE Not Available','Incorrect PPE','Damaged PPE','PPE Not Used','Other'],
      'Material Handling': ['Improper Lifting','Unstable Load','Sharp Edge Exposure','Unsafe Stacking','Manual Handling Risk','Other'],
      'Fire / Heat': ['Hot Surface','Fire Load','Ignition Source','Blocked Fire Equipment','Poor Hot Work Control','Other'],
      'Working at Height': ['Missing Guardrail','Unsafe Ladder','No Fall Protection','Unstable Platform','Other'],
      'Vehicle / Forklift': ['Unsafe Speed','Poor Visibility','Pedestrian Conflict','Improper Parking','Unstable Load','Other'],
      'Other': ['Other']
    },
    'unsafe-act': {
      'PPE Non-compliance': ['Safety Shoes Not Worn','Gloves Not Worn','Safety Glasses Not Worn','Hearing Protection Not Worn','Respirator / Mask Not Worn','Incorrect PPE Used','Damaged PPE Used','Other'],
      'Improper Machine Operation': ['Reaching Into Moving Machinery','Machine Guard Bypassed','Machine Operated Without Authorization','Cleaning While Machine Running','Unsafe Adjustment','Other'],
      'Bypassing Safety Device': ['Guard Bypassed','Interlock Bypassed','Alarm Ignored','Sensor Blocked','Other'],
      'Improper Manual Handling': ['Incorrect Lifting Posture','Excessive Load','Twisting While Lifting','No Team Lift','Other'],
      'Unsafe Material Handling': ['Throwing Material','Unstable Load Handling','Standing Under Suspended Load','Improper Stacking','Other'],
      'Unsafe Forklift / Vehicle Operation': ['Excessive Speed','Carrying Passenger','Unsafe Reversing','Load Blocking Visibility','Unsafe Parking','Mobile Phone Use','Ignoring Pedestrian Route','Other'],
      'Working at Height Unsafely': ['No Fall Protection','Unsafe Ladder Use','Overreaching','Improper Platform Use','Other'],
      'Improper Tool Usage': ['Wrong Tool Used','Damaged Tool Used','Tool Used Without Guard','Improvised Tool','Other'],
      'Unauthorized Work': ['Unauthorized Machine Use','Unauthorized Electrical Work','Unauthorized Entry','Other'],
      'Improper Lockout / Tagout': ['No Isolation','Incomplete Isolation','Lock Removed Improperly','Stored Energy Not Released','Other'],
      'Running / Unsafe Movement': ['Running in Work Area','Jumping Across Obstruction','Unsafe Shortcut','Other'],
      'Unsafe Position / Posture': ['Standing in Line of Fire','Hands in Pinch Point','Unsafe Body Position','Other'],
      'Failure to Follow Procedure': ['SOP Not Followed','Permit Requirement Ignored','Inspection Skipped','Warning Ignored','Other'],
      'Other': ['Other']
    },
    'unsafe-condition': {
      'Mechanical / Machinery': ['Missing Guard','Damaged Guard','Exposed Moving Part','Damaged Machine','Loose Component','Oil Leakage','Abnormal Machine Condition','Other'],
      'Electrical': ['Exposed Wire','Damaged Cable','Open Electrical Panel','Loose Connection','Damaged Socket','Water Near Electrical Equipment','Improper Temporary Wiring','Other'],
      'Chemical': ['Leakage','Unlabelled Container','Improper Storage','Open Container','Incompatible Storage','Other'],
      'Fire / Explosion': ['Blocked Fire Equipment','Excessive Fire Load','Ignition Source','Damaged Extinguisher','Gas Leak','Other'],
      'Slip / Trip / Fall': ['Wet Floor','Oil Spill','Broken Floor','Obstructed Walkway','Loose Cable Across Walkway','Uneven Surface','Missing Handrail','Other'],
      'Housekeeping': ['Waste Accumulation','Blocked Access','Poor Cleaning','Material on Floor','Other'],
      'Material Storage': ['Unstable Stack','Excessive Stack Height','Material Blocking Walkway','Incorrect Storage','Damaged Rack','Material Near Emergency Exit','Other'],
      'Forklift / Traffic': ['Poor Route Separation','Blind Corner','Damaged Warning Sign','Blocked Traffic Route','Other'],
      'Working at Height': ['Missing Guardrail','Damaged Platform','Unsafe Ladder','Open Edge','Other'],
      'Structural': ['Crack / Damage','Loose Fixture','Damaged Roof / Wall','Unstable Structure','Other'],
      'Ergonomic': ['Poor Workstation Height','Restricted Movement','High Force Requirement','Other'],
      'Lighting': ['Insufficient Lighting','Damaged Light','Glare','Other'],
      'Ventilation': ['Poor Airflow','Fume Accumulation','Dust Accumulation','Other'],
      'Noise': ['Excessive Noise','Damaged Noise Control','Other'],
      'Temperature': ['Hot Surface','Excessive Heat','Cold Exposure','Other'],
      'Pressure / Compressed Air': ['Damaged Hose','Loose Coupling','Leak','Improper Pressure Control','Other'],
      'PPE Availability': ['PPE Missing','Wrong PPE Available','Damaged PPE Stock','Other'],
      'Emergency Equipment': ['Fire Extinguisher Blocked','Fire Extinguisher Missing','Emergency Exit Blocked','Emergency Light Not Working','Eyewash Not Accessible','First Aid Equipment Missing','Other'],
      'Other': ['Other']
    }
  };

  function apiUrl() {
    return String(window.SAFETY_APP_CONFIG?.API_URL || '').trim();
  }
  function backendConfigured() {
    const url = apiUrl();
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(url);
  }
  function setTimestamp() {
    document.querySelectorAll('[data-auto-timestamp]').forEach(el => {
      el.value = new Intl.DateTimeFormat('en-GB', {dateStyle:'medium', timeStyle:'short'}).format(new Date());
    });
  }
  function setupDynamicSelect(type) {
    const category = document.getElementById('hazardCategory');
    const cause = document.getElementById('specificCause');
    if (!category || !cause) return;
    const refresh = () => {
      cause.innerHTML = '<option value="">Select specific cause / factor</option>';
      (maps[type]?.[category.value] || []).forEach(v => cause.add(new Option(v, v)));
    };
    category.addEventListener('change', refresh); refresh();
  }
  function riskLevel(severity, likelihood) {
    const matrix = {
      'Low|Low':'Low','Low|Medium':'Low','Low|High':'Medium',
      'Moderate|Low':'Low','Moderate|Medium':'Medium','Moderate|High':'High',
      'High|Low':'Medium','High|Medium':'High','High|High':'Critical'
    };
    return matrix[`${severity}|${likelihood}`] || '';
  }
  function setupRisk() {
    const badge = document.getElementById('riskBadge');
    const hidden = document.querySelector('[name="riskLevel"]');
    if (!badge) return;
    const update = () => {
      const severity = document.querySelector('[name="severity"]:checked')?.value || '';
      const likelihood = document.querySelector('[name="likelihood"]:checked')?.value || '';
      const result = riskLevel(severity, likelihood);
      badge.textContent = result || 'Not assessed';
      badge.className = 'risk-badge' + (result ? ' ' + result.toLowerCase() : '');
      if (hidden) hidden.value = result;
    };
    document.querySelectorAll('[name="severity"],[name="likelihood"]').forEach(el => el.addEventListener('change', update)); update();
  }
  function setupConditional(name, id, showValue='Yes') {
    const target = document.getElementById(id);
    if (!target) return;
    const update = () => {
      const selected = document.querySelector(`[name="${name}"]:checked`)?.value;
      target.classList.toggle('hidden', selected !== showValue);
      target.querySelectorAll('input,select,textarea').forEach(el => {
        if (el.dataset.requiredWhenVisible === 'true') el.required = selected === showValue;
      });
    };
    document.querySelectorAll(`[name="${name}"]`).forEach(el => el.addEventListener('change', update)); update();
  }
  function fileToCompressedData(file) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = () => resolve({name:file.name,type:file.type || 'application/octet-stream',data:reader.result});
        reader.onerror = reject; reader.readAsDataURL(file); return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const max = 1600;
          const scale = Math.min(1, max / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve({name:file.name.replace(/\.[^.]+$/, '') + '.jpg',type:'image/jpeg',data:canvas.toDataURL('image/jpeg',0.82)});
        };
        img.onerror = reject; img.src = reader.result;
      };
      reader.onerror = reject; reader.readAsDataURL(file);
    });
  }
  async function prepareAttachments(input) {
    const files = Array.from(input?.files || []);
    if (files.length > 3) throw new Error('Please select a maximum of 3 attachments.');
    return Promise.all(files.map(fileToCompressedData));
  }
  function collect(form, reportType) {
    const data = Object.fromEntries(new FormData(form).entries());
    data.reportType = reportType;
    return data;
  }
  function setStatus(msg, kind='notice') {
    const box = document.getElementById('submitStatus');
    if (!box) return;
    box.className = kind === 'error' ? 'error-box' : kind === 'success' ? 'success-box' : 'notice';
    box.textContent = msg; box.classList.remove('hidden');
  }
  function init(type) {
    setTimestamp(); setupDynamicSelect(type); setupRisk();
    setupConditional('furtherAction', 'furtherActionFields');
    setupConditional('stoppedImmediately', 'immediateActionFields');
    const backend = document.getElementById('backendNotice');
    if (backend) backend.classList.toggle('hidden', backendConfigured());
  }
  function setupForm(reportType) {
    const form = document.querySelector('form[data-safety-form]');
    if (!form) return;
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!form.reportValidity()) return;
      if (!backendConfigured()) { setStatus('Backend is not connected yet. Add your Apps Script Web App URL to config.js.', 'error'); return; }
      const btn = form.querySelector('button[type="submit"]');
      const old = btn.textContent; btn.disabled = true; btn.textContent = 'Submitting…';
      try {
        const payload = collect(form, reportType);
        payload.attachments = await prepareAttachments(form.querySelector('[name="attachments"]'));
        const body = new URLSearchParams({payload: JSON.stringify(payload)});
        const res = await fetch(apiUrl(), {method:'POST', body, redirect:'follow'});
        const result = await res.json();
        if (!result.ok) throw new Error(result.error || 'Submission failed.');
        document.getElementById('referenceNo').textContent = result.referenceNo;
        document.getElementById('successBox').classList.remove('hidden');
        const status = document.getElementById('submitStatus'); if (status) status.classList.add('hidden');
        form.reset(); setTimestamp(); setupRisk(); setupDynamicSelect(reportType);
        window.scrollTo({top:0,behavior:'smooth'});
      } catch (err) {
        setStatus('Could not save the report: ' + err.message, 'error');
      } finally { btn.disabled = false; btn.textContent = old; }
    });
  }
  return {init, setupForm, backendConfigured, apiUrl};
})();
