/**
 * Logic Reasoning Simulator - Logika Antarmuka Pengguna (app.js)
 * -----------------------------------------------------------------
 * Menghubungkan mesin logika (LogicEngine) dengan antarmuka web:
 *   - Input & keypad simbol cepat
 *   - Preset contoh kasus bertema pendidikan (> 2 operan)
 *   - Toggle nilai kebenaran operan
 *   - Langkah penalaran bertahap & catatan edukatif otomatis
 *   - Visualisasi pohon ekspresi (SVG)
 *   - Tabel kebenaran interaktif + perbandingan asosiatif + ekspor CSV
 */

(function () {
  'use strict';

  // Kredensial demo sisi klien (untuk keperluan simulasi & laporan akademik)
  const AUTH_CONFIG = {
    username: 'admin',
    password: 'admin 123',
    storageKey: 'lrs_session_user',
  };

  const PRESETS = [
    {
      id: 'imp-chain-3',
      label: 'Rantai Kehadiran → Kelulusan (3)',
      expr: 'P → Q → R',
      desc: 'Uji apakah pengelompokan kiri vs kanan menghasilkan kesimpulan kelulusan yang berbeda.',
      meanings: {
        P: 'Kehadiran mahasiswa memenuhi syarat (≥ 75%)',
        Q: 'Mahasiswa diizinkan mengikuti ujian akhir',
        R: 'Mahasiswa dinyatakan lulus mata kuliah',
      },
      defaultVals: { P: false, Q: false, R: false },
    },
    {
      id: 'imp-left-3',
      label: 'Implikasi Kiri (3)',
      expr: '(P → Q) → R',
      desc: 'Jika aturan "P → Q" terpenuhi, maka mahasiswa lulus mata kuliah (R).',
      meanings: {
        P: 'Kehadiran mahasiswa ≥ 75%',
        Q: 'Nilai tugas & kuis tuntas',
        R: 'Mahasiswa dinyatakan lulus mata kuliah',
      },
      defaultVals: { P: false, Q: false, R: false },
    },
    {
      id: 'imp-right-3',
      label: 'Implikasi Kanan (3)',
      expr: 'P → (Q → R)',
      desc: 'Bentuk standar logika: syarat kehadiran (P) terhadap ujian (Q) dan kelulusan (R).',
      meanings: {
        P: 'Kehadiran mahasiswa memenuhi batas minimal',
        Q: 'Mahasiswa lulus ujian akhir semester',
        R: 'Mahasiswa dinyatakan lulus mata kuliah',
      },
      defaultVals: { P: false, Q: false, R: false },
    },
    {
      id: 'iff-chain-3',
      label: 'Bi-Implikasi Presensi (3)',
      expr: 'P ↔ Q ↔ R',
      desc: 'Bi-implikasi bersifat asosiatif: bernilai BENAR bila jumlah operan Salah genap.',
      meanings: {
        P: 'Kehadiran tatap muka ≥ 75%',
        Q: 'Presensi tercatat valid di portal akademik',
        R: 'Mahasiswa memenuhi syarat kelulusan',
      },
      defaultVals: { P: true, Q: false, R: false },
    },
    {
      id: 'mixed-3',
      label: 'Campuran → dan ↔ (3)',
      expr: 'P → Q ↔ R',
      desc: 'Prioritas → lebih tinggi dari ↔, dibaca (P → Q) ↔ R.',
      meanings: {
        P: 'Kehadiran mahasiswa ≥ 75%',
        Q: 'Nilai akhir melewati batas lulus',
        R: 'Status kelulusan mahasiswa lulus',
      },
      defaultVals: { P: true, Q: true, R: true },
    },
    {
      id: 'imp-chain-4',
      label: 'Alur 4 Tahap Kelulusan (4)',
      expr: 'P → Q → R → S',
      desc: 'Pengujian 4 operan dari kehadiran hingga kelulusan (16 baris tabel kebenaran).',
      meanings: {
        P: 'Kehadiran mahasiswa memenuhi syarat (≥ 75%)',
        Q: 'Mahasiswa menuntaskan seluruh tugas & praktikum',
        R: 'Mahasiswa lulus ujian tengah & akhir semester',
        S: 'Mahasiswa dinyatakan lulus mata kuliah',
      },
      defaultVals: { P: true, Q: true, R: false, S: false },
    },
    {
      id: 'iff-4',
      label: 'Validasi Presensi & Lulus (4)',
      expr: '(P ↔ Q) ↔ (R ↔ S)',
      desc: 'Menguji kesetaraan validasi kehadiran dan kelulusan pada 4 operan.',
      meanings: {
        P: 'Kehadiran tatap muka ≥ 75%',
        Q: 'Presensi digital di SIAKAD sesuai',
        R: 'Nilai akhir memenuhi standar KKM',
        S: 'Status akhir mahasiswa lulus',
      },
      defaultVals: { P: true, Q: true, R: false, S: false },
    },
    {
      id: 'tautology-3',
      label: 'Silogisme Kelulusan (Tautologi)',
      expr: '(P → Q) → ((Q → R) → (P → R))',
      desc: 'Hukum silogisme hipotetis: selalu BENAR untuk semua kasus kehadiran & kelulusan.',
      meanings: {
        P: 'Kehadiran mahasiswa ≥ 75%',
        Q: 'Mahasiswa berhak mengikuti UAS',
        R: 'Mahasiswa dinyatakan lulus mata kuliah',
      },
      defaultVals: { P: true, Q: false, R: true },
    },
  ];

  // State aplikasi
  const state = {
    expr: 'P → Q → R',
    associativity: 'right',
    values: { P: false, Q: false, R: false },
    activePresetId: 'imp-chain-3',
    showCompare: false,
    parsed: null,
    truthTable: null,
    compareResult: null,
  };

  // Konstanta aturan akademik & penyimpanan rekap mahasiswa
  const MIN_PASSING_SCORE = 80; // Nilai di bawah 80 dinyatakan TIDAK LULUS
  const STUDENT_STORAGE_KEY = 'lrs_student_records_v1';

  const LOGIC_METHODS = {
    'imp-right': {
      expr: 'P → (Q → R)',
      rawExpr: 'P → Q → R',
      assoc: 'right',
      label: 'Implikasi Kanan',
    },
    'imp-left': {
      expr: '(P → Q) → R',
      rawExpr: 'P → Q → R',
      assoc: 'left',
      label: 'Implikasi Kiri',
    },
    iff: {
      expr: 'P ↔ Q ↔ R',
      rawExpr: 'P ↔ Q ↔ R',
      assoc: 'right',
      label: 'Bi-Implikasi',
    },
    mixed: {
      expr: '(P → Q) ↔ R',
      rawExpr: 'P → Q ↔ R',
      assoc: 'right',
      label: 'Campuran (→ dan ↔)',
    },
  };

  const DEFAULT_STUDENTS = [
    { id: 1, name: 'Alya Rahma', nim: '2310114001', attendance: 92, score: 88 },
    { id: 2, name: 'Budi Santoso', nim: '2310114002', attendance: 85, score: 74 },
    { id: 3, name: 'Citra Lestari', nim: '2310114003', attendance: 65, score: 84 },
    { id: 4, name: 'Dimas Pratama', nim: '2310114004', attendance: 60, score: 68 },
    { id: 5, name: 'Eka Putri', nim: '2310114005', attendance: 80, score: 80 },
  ];

  // Referensi elemen DOM
  const els = {
    loginScreen: document.getElementById('login-screen'),
    appShell: document.getElementById('app-shell'),
    loginForm: document.getElementById('login-form'),
    loginUsername: document.getElementById('login-username'),
    loginPassword: document.getElementById('login-password'),
    loginRemember: document.getElementById('login-remember'),
    loginError: document.getElementById('login-error'),
    btnTogglePw: document.getElementById('btn-toggle-pw'),
    btnLogout: document.getElementById('btn-logout'),
    activeUsername: document.getElementById('active-username'),

    tabStudents: document.getElementById('tab-students'),
    tabSimulator: document.getElementById('tab-simulator'),
    tabGuide: document.getElementById('tab-guide'),
    viewStudents: document.getElementById('view-students'),
    viewSimulator: document.getElementById('view-simulator'),
    viewGuide: document.getElementById('view-guide'),

    // Elemen Evaluasi Mahasiswa
    statTotal: document.getElementById('stat-total'),
    statPassed: document.getElementById('stat-passed'),
    statFailed: document.getElementById('stat-failed'),
    statAvg: document.getElementById('stat-avg'),
    studentForm: document.getElementById('student-form'),
    stuName: document.getElementById('stu-name'),
    stuNim: document.getElementById('stu-nim'),
    stuAttendance: document.getElementById('stu-attendance'),
    stuScore: document.getElementById('stu-score'),
    stuMinAtt: document.getElementById('stu-min-att'),
    stuMethod: document.getElementById('stu-method'),
    stuClaim: document.getElementById('stu-claim'),
    stuError: document.getElementById('stu-error'),
    btnOpenInSim: document.getElementById('btn-open-in-sim'),
    stuStatusBadge: document.getElementById('stu-status-badge'),
    stuStatusText: document.getElementById('stu-status-text'),
    stuStatusReason: document.getElementById('stu-status-reason'),
    stuLogicBadge: document.getElementById('stu-logic-badge'),
    stuLogicText: document.getElementById('stu-logic-text'),
    stuLogicExpr: document.getElementById('stu-logic-expr'),
    stuProps: document.getElementById('stu-props'),
    stuSteps: document.getElementById('stu-steps'),
    stuThMethod: document.getElementById('stu-th-method'),
    stuTbody: document.getElementById('stu-tbody'),
    btnStuCsv: document.getElementById('btn-stu-csv'),
    btnStuReset: document.getElementById('btn-stu-reset'),

    exprInput: document.getElementById('expr-input'),
    btnEval: document.getElementById('btn-eval'),
    btnBackspace: document.getElementById('btn-backspace'),
    btnClear: document.getElementById('btn-clear'),
    btnCompare: document.getElementById('btn-compare'),
    btnCloseCompare: document.getElementById('btn-close-compare'),
    btnAllTrue: document.getElementById('btn-all-true'),
    btnAllFalse: document.getElementById('btn-all-false'),
    btnExportCsv: document.getElementById('btn-export-csv'),
    btnPrint: document.getElementById('btn-print'),
    btnCopyReport: document.getElementById('btn-copy-report'),

    errorBox: document.getElementById('error-box'),
    resultsWrap: document.getElementById('simulator-results'),
    presetList: document.getElementById('preset-list'),
    presetContext: document.getElementById('preset-context'),

    varControls: document.getElementById('var-controls'),
    finalBadge: document.getElementById('final-badge'),
    finalValueText: document.getElementById('final-value-text'),
    metaInput: document.getElementById('meta-input'),
    metaGrouped: document.getElementById('meta-grouped'),
    metaClassification: document.getElementById('meta-classification'),
    eduNotes: document.getElementById('edu-notes'),

    comparePanel: document.getElementById('compare-panel'),
    compareSummary: document.getElementById('compare-summary'),

    stepsList: document.getElementById('steps-list'),
    treeSvg: document.getElementById('expr-tree-svg'),

    tableStats: document.getElementById('table-stats'),
    truthThead: document.getElementById('truth-thead'),
    truthTbody: document.getElementById('truth-tbody'),

    reportDraft: document.getElementById('report-draft'),
    copyToast: document.getElementById('copy-toast'),
  };

  /* ==================== Helper Umum ==================== */

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function insertAtCursor(inputEl, text) {
    const start = inputEl.selectionStart ?? inputEl.value.length;
    const end = inputEl.selectionEnd ?? inputEl.value.length;
    const before = inputEl.value.slice(0, start);
    const after = inputEl.value.slice(end);
    inputEl.value = before + text + after;
    const newPos = start + text.length;
    inputEl.focus();
    inputEl.setSelectionRange(newPos, newPos);
  }

  function getActivePreset() {
    return PRESETS.find((p) => p.id === state.activePresetId) || null;
  }

  /* ==================== Navigasi Tab ==================== */

  function switchTab(target) {
    const isStu = target === 'students';
    const isSim = target === 'simulator';
    const isGuide = target === 'guide';

    els.tabStudents.classList.toggle('active', isStu);
    els.tabStudents.setAttribute('aria-selected', String(isStu));
    els.tabSimulator.classList.toggle('active', isSim);
    els.tabSimulator.setAttribute('aria-selected', String(isSim));
    els.tabGuide.classList.toggle('active', isGuide);
    els.tabGuide.setAttribute('aria-selected', String(isGuide));

    els.viewStudents.classList.toggle('active', isStu);
    els.viewStudents.hidden = !isStu;
    els.viewSimulator.classList.toggle('active', isSim);
    els.viewSimulator.hidden = !isSim;
    els.viewGuide.classList.toggle('active', isGuide);
    els.viewGuide.hidden = !isGuide;
  }

  /* ==================== Modul Evaluasi Mahasiswa ==================== */

  let students = loadStudents();

  function loadStudents() {
    try {
      const raw = localStorage.getItem(STUDENT_STORAGE_KEY);
      if (!raw) return DEFAULT_STUDENTS.map((s) => ({ ...s }));
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch (_) {
      // Abaikan error penyimpanan
    }
    return DEFAULT_STUDENTS.map((s) => ({ ...s }));
  }

  function saveStudents() {
    try {
      localStorage.setItem(STUDENT_STORAGE_KEY, JSON.stringify(students));
    } catch (_) {
      // Abaikan error penyimpanan
    }
  }

  function getMinAttendance() {
    const val = Number(els.stuMinAtt.value);
    if (!Number.isFinite(val) || val < 1) return 75;
    return Math.min(100, Math.round(val));
  }

  function evaluateStudentRecord(attendance, score, minAtt, methodKey, claimMode) {
    const att = Number(attendance);
    const scr = Number(score);
    const P = att >= minAtt;
    const Q = scr >= MIN_PASSING_SCORE; // Nilai < 80 = Salah (Tidak Lulus)
    const academicPass = P && Q;

    let reason = 'Kehadiran dan nilai memenuhi syarat';
    if (!P && !Q) {
      reason = `Kehadiran < ${minAtt}% & nilai < ${MIN_PASSING_SCORE}`;
    } else if (!Q) {
      reason = `Nilai di bawah ${MIN_PASSING_SCORE} (${scr})`;
    } else if (!P) {
      reason = `Kehadiran di bawah ${minAtt}% (${att}%)`;
    }

    const R = claimMode === 'true' ? true : claimMode === 'false' ? false : academicPass;
    const method = LOGIC_METHODS[methodKey] || LOGIC_METHODS['imp-right'];
    const parsed = window.LogicEngine.parseExpression(method.expr, method.assoc);
    const evalRes = window.LogicEngine.evaluateAST(parsed.ast, { P, Q, R });

    return {
      P,
      Q,
      R,
      academicPass,
      reason,
      method,
      parsed,
      evalRes,
    };
  }

  function renderStudentPreview() {
    const attRaw = els.stuAttendance.value;
    const scrRaw = els.stuScore.value;
    const minAtt = getMinAttendance();
    const att = Math.max(0, Math.min(100, Number(attRaw) || 0));
    const scr = Math.max(0, Math.min(100, Number(scrRaw) || 0));
    const methodKey = els.stuMethod.value;
    const claimMode = els.stuClaim.value;

    const info = evaluateStudentRecord(att, scr, minAtt, methodKey, claimMode);

    // Badge status kelulusan akademik
    els.stuStatusBadge.classList.toggle('is-true', info.academicPass);
    els.stuStatusBadge.classList.toggle('is-false', !info.academicPass);
    els.stuStatusText.textContent = info.academicPass ? 'LULUS' : 'TIDAK LULUS';
    els.stuStatusReason.textContent = info.reason;

    // Badge hasil evaluasi logika (Implikasi / Bi-Implikasi)
    const logicTrue = info.evalRes.result;
    els.stuLogicBadge.classList.toggle('is-true', logicTrue);
    els.stuLogicBadge.classList.toggle('is-false', !logicTrue);
    els.stuLogicText.textContent = logicTrue ? 'BENAR (T)' : 'SALAH (F)';
    els.stuLogicExpr.textContent = info.method.expr;

    // Pemetaan proposisi P, Q, R
    const claimLabel =
      claimMode === 'auto'
        ? `Status kelulusan akademik: <strong>${info.academicPass ? 'Lulus' : 'Tidak Lulus'}</strong>`
        : `Klaim uji manual: <strong>${info.R ? 'Lulus' : 'Tidak Lulus'}</strong>`;

    els.stuProps.innerHTML = `
      <div class="prop-row">
        <div class="prop-left">
          <span class="prop-sym">P</span>
          <span class="prop-text">Kehadiran <strong>${att}%</strong> ≥ ${minAtt}%</span>
        </div>
        <span class="val-pill ${info.P ? 't' : 'f'}">${info.P ? 'T' : 'F'}</span>
      </div>
      <div class="prop-row">
        <div class="prop-left">
          <span class="prop-sym">Q</span>
          <span class="prop-text">Nilai akhir <strong>${scr}</strong> ≥ ${MIN_PASSING_SCORE} ${!info.Q ? '<em>(di bawah 80)</em>' : ''}</span>
        </div>
        <span class="val-pill ${info.Q ? 't' : 'f'}">${info.Q ? 'T' : 'F'}</span>
      </div>
      <div class="prop-row">
        <div class="prop-left">
          <span class="prop-sym">R</span>
          <span class="prop-text">${claimLabel}</span>
        </div>
        <span class="val-pill ${info.R ? 't' : 'f'}">${info.R ? 'T' : 'F'}</span>
      </div>
    `;

    // Ringkasan langkah logika
    const stepsHtml = info.evalRes.steps
      .map(
        (st) => `
        <div class="stu-step-item">
          <span><strong>Langkah ${st.step}:</strong> <code>${escapeHtml(st.expr)}</code> — ${escapeHtml(st.rule)}</span>
          <span class="val-pill ${st.result ? 't' : 'f'}">${st.result ? 'T' : 'F'}</span>
        </div>
      `
      )
      .join('');
    els.stuSteps.innerHTML = `<div class="stu-steps-title">Tahapan Evaluasi (${escapeHtml(info.method.label)})</div>${stepsHtml}`;

    return info;
  }

  function renderStudentTable() {
    const minAtt = getMinAttendance();
    const methodKey = els.stuMethod.value;
    const method = LOGIC_METHODS[methodKey] || LOGIC_METHODS['imp-right'];
    els.stuThMethod.textContent = method.expr;

    let passedCount = 0;
    let failedCount = 0;
    let sumScore = 0;

    els.stuTbody.innerHTML = '';
    if (students.length === 0) {
      els.stuTbody.innerHTML = `<tr class="empty-row"><td colspan="10">Belum ada data mahasiswa. Tambahkan melalui form di atas atau klik "Reset Contoh".</td></tr>`;
    } else {
      students.forEach((stu, idx) => {
        const res = evaluateStudentRecord(stu.attendance, stu.score, minAtt, methodKey, 'auto');
        if (res.academicPass) passedCount++;
        else failedCount++;
        sumScore += Number(stu.score) || 0;

        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td class="idx-col">${idx + 1}</td>
          <td class="text-left">
            <span class="stu-cell-name">${escapeHtml(stu.name)}</span>
            <span class="stu-cell-nim">${escapeHtml(stu.nim || '—')}</span>
          </td>
          <td>${stu.attendance}%</td>
          <td class="${stu.score >= MIN_PASSING_SCORE ? 'cell-t' : 'cell-f'}">${stu.score}</td>
          <td class="${res.P ? 'cell-t' : 'cell-f'}">${res.P ? 'T' : 'F'}</td>
          <td class="${res.Q ? 'cell-t' : 'cell-f'}">${res.Q ? 'T' : 'F'}</td>
          <td class="${res.R ? 'cell-t' : 'cell-f'}">${res.R ? 'T' : 'F'}</td>
          <td>
            <span class="status-pill ${res.academicPass ? 'pass' : 'fail'}">${res.academicPass ? 'LULUS' : 'TIDAK LULUS'}</span>
            <span class="status-reason">${escapeHtml(res.reason)}</span>
          </td>
          <td class="col-result ${res.evalRes.result ? 'cell-t' : 'cell-f'}">${res.evalRes.result ? 'T' : 'F'}</td>
          <td>
            <div class="row-actions">
              <button type="button" class="btn-row" data-action="inspect" data-id="${stu.id}" title="Lihat pohon ekspresi &amp; tabel kebenaran">Uji</button>
              <button type="button" class="btn-row danger" data-action="delete" data-id="${stu.id}" title="Hapus data">Hapus</button>
            </div>
          </td>
        `;

        tr.querySelector('[data-action="inspect"]').addEventListener('click', (e) => {
          e.stopPropagation();
          openInSimulator(res.method.rawExpr, res.method.assoc, { P: res.P, Q: res.Q, R: res.R });
        });

        tr.querySelector('[data-action="delete"]').addEventListener('click', (e) => {
          e.stopPropagation();
          students = students.filter((s) => s.id !== stu.id);
          saveStudents();
          renderStudentTable();
        });

        els.stuTbody.appendChild(tr);
      });
    }

    const total = students.length;
    const avg = total > 0 ? (sumScore / total).toFixed(1) : '0';
    els.statTotal.textContent = String(total);
    els.statPassed.textContent = String(passedCount);
    els.statFailed.textContent = String(failedCount);
    els.statAvg.textContent = String(avg);
  }

  function openInSimulator(expr, assoc, vals) {
    state.expr = expr;
    els.exprInput.value = expr;
    state.associativity = assoc;
    document.querySelectorAll('input[name="assoc"]').forEach((radio) => {
      radio.checked = radio.value === assoc;
    });
    state.values = { ...state.values, ...vals };
    state.activePresetId = null;
    updateAndRender();
    switchTab('simulator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleStudentSubmit(e) {
    e.preventDefault();
    const name = (els.stuName.value || '').trim();
    const nim = (els.stuNim.value || '').trim();
    const att = Number(els.stuAttendance.value);
    const scr = Number(els.stuScore.value);

    if (!name) {
      els.stuError.textContent = '⚠ Nama mahasiswa wajib diisi.';
      els.stuError.classList.remove('hidden');
      els.stuName.focus();
      return;
    }
    if (!Number.isFinite(att) || att < 0 || att > 100) {
      els.stuError.textContent = '⚠ Persentase kehadiran harus di antara 0 sampai 100.';
      els.stuError.classList.remove('hidden');
      els.stuAttendance.focus();
      return;
    }
    if (!Number.isFinite(scr) || scr < 0 || scr > 100) {
      els.stuError.textContent = '⚠ Nilai akhir harus di antara 0 sampai 100.';
      els.stuError.classList.remove('hidden');
      els.stuScore.focus();
      return;
    }

    els.stuError.classList.add('hidden');
    els.stuError.textContent = '';

    students.push({
      id: Date.now() + Math.floor(Math.random() * 1000),
      name,
      nim,
      attendance: Math.round(att),
      score: Math.round(scr),
    });
    saveStudents();
    renderStudentTable();

    els.stuName.value = '';
    els.stuNim.value = '';
    els.stuName.focus();
  }

  function exportStudentsCsv() {
    const minAtt = getMinAttendance();
    const methodKey = els.stuMethod.value;
    const method = LOGIC_METHODS[methodKey] || LOGIC_METHODS['imp-right'];
    const headers = ['No', 'Nama Mahasiswa', 'NIM', 'Kehadiran (%)', 'Nilai Akhir', 'P (Hadir)', 'Q (Nilai>=80)', 'R (Lulus)', 'Status Kelulusan', 'Keterangan', `Logika (${method.expr})`];
    const csvCell = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const lines = [headers.map(csvCell).join(',')];

    students.forEach((stu, idx) => {
      const res = evaluateStudentRecord(stu.attendance, stu.score, minAtt, methodKey, 'auto');
      lines.push(
        [
          idx + 1,
          stu.name,
          stu.nim || '',
          stu.attendance,
          stu.score,
          res.P ? 'T' : 'F',
          res.Q ? 'T' : 'F',
          res.R ? 'T' : 'F',
          res.academicPass ? 'LULUS' : 'TIDAK LULUS',
          res.reason,
          res.evalRes.result ? 'T' : 'F',
        ]
          .map(csvCell)
          .join(',')
      );
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'rekap-kehadiran-kelulusan-mahasiswa.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* ==================== Render Presets ==================== */

  function renderPresets() {
    els.presetList.innerHTML = '';
    PRESETS.forEach((preset) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-chip' + (state.activePresetId === preset.id ? ' active' : '');
      btn.innerHTML = `<span>${escapeHtml(preset.label)}:</span> <code>${escapeHtml(preset.expr)}</code>`;
      btn.addEventListener('click', () => {
        state.activePresetId = preset.id;
        state.expr = preset.expr;
        els.exprInput.value = preset.expr;
        state.values = { ...state.values, ...preset.defaultVals };
        updateAndRender();
      });
      els.presetList.appendChild(btn);
    });
  }

  function renderPresetContext() {
    const preset = getActivePreset();
    if (!preset) {
      els.presetContext.classList.add('hidden');
      return;
    }
    const items = Object.entries(preset.meanings)
      .map(([v, m]) => `<strong>${escapeHtml(v)}</strong> = ${escapeHtml(m)}`)
      .join(' &nbsp;|&nbsp; ');
    els.presetContext.innerHTML = `<div><strong>Konteks contoh:</strong> ${escapeHtml(preset.desc)}</div><div style="margin-top:3px;">${items}</div>`;
    els.presetContext.classList.remove('hidden');
  }

  /* ==================== Evaluasi & Update Utama ==================== */

  function updateAndRender() {
    state.expr = els.exprInput.value;

    // Lepas penanda preset jika teks diubah manual
    const currentPreset = getActivePreset();
    if (currentPreset && currentPreset.expr.replace(/\s+/g, '') !== state.expr.replace(/\s+/g, '')) {
      state.activePresetId = null;
    }
    renderPresets();
    renderPresetContext();

    try {
      const parsed = window.LogicEngine.parseExpression(state.expr, state.associativity);
      state.parsed = parsed;

      // Pastikan seluruh variabel memiliki nilai default (true)
      parsed.variables.forEach((v) => {
        if (typeof state.values[v] !== 'boolean') {
          state.values[v] = true;
        }
      });

      state.truthTable = window.LogicEngine.buildTruthTable(parsed);
      state.compareResult = state.showCompare
        ? window.LogicEngine.compareAssociativity(state.expr)
        : null;

      els.errorBox.classList.add('hidden');
      els.errorBox.textContent = '';
      els.resultsWrap.classList.remove('hidden');

      renderVariableControls(parsed);
      renderEvaluationAndSteps(parsed);
      renderComparePanel();
      renderTruthTable(parsed, state.truthTable, state.compareResult);
    } catch (err) {
      state.parsed = null;
      state.truthTable = null;
      state.compareResult = null;
      els.errorBox.textContent = '⚠ ' + err.message;
      els.errorBox.classList.remove('hidden');
      els.resultsWrap.classList.add('hidden');
    }
  }

  function renderVariableControls(parsed) {
    const preset = getActivePreset();
    els.varControls.innerHTML = '';

    parsed.variables.forEach((varName) => {
      const isTrue = Boolean(state.values[varName]);
      const meaning = preset && preset.meanings[varName] ? preset.meanings[varName] : `Proposisi ${varName}`;

      const row = document.createElement('div');
      row.className = 'var-item';
      row.innerHTML = `
        <div class="var-info">
          <div class="var-symbol">${escapeHtml(varName)}</div>
          <div class="var-meaning" title="${escapeHtml(meaning)}">${escapeHtml(meaning)}</div>
        </div>
        <div class="tf-switch" role="group" aria-label="Nilai kebenaran ${escapeHtml(varName)}">
          <button type="button" class="tf-btn ${isTrue ? 'active-true' : ''}" data-var="${escapeHtml(varName)}" data-val="true">Benar (T)</button>
          <button type="button" class="tf-btn ${!isTrue ? 'active-false' : ''}" data-var="${escapeHtml(varName)}" data-val="false">Salah (F)</button>
        </div>
      `;

      row.querySelectorAll('.tf-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.values[varName] = btn.dataset.val === 'true';
          renderVariableControls(state.parsed);
          renderEvaluationAndSteps(state.parsed);
          renderTruthTable(state.parsed, state.truthTable, state.compareResult);
        });
      });

      els.varControls.appendChild(row);
    });
  }

  function renderEvaluationAndSteps(parsed) {
    const evalResult = window.LogicEngine.evaluateAST(parsed.ast, state.values);
    const isTrue = evalResult.result;

    // Badge hasil akhir
    els.finalBadge.classList.toggle('is-true', isTrue);
    els.finalBadge.classList.toggle('is-false', !isTrue);
    els.finalValueText.textContent = isTrue ? 'BENAR (T)' : 'SALAH (F)';

    els.metaInput.textContent = parsed.normalized;
    els.metaGrouped.textContent = parsed.fullyParenthesized;

    const cls = state.truthTable.classification;
    els.metaClassification.textContent = cls;
    els.metaClassification.className = 'class-chip ' + cls.toLowerCase();

    // Catatan edukatif kontekstual
    const notes = [];
    if (parsed.variables.length === 1) {
      notes.push({
        type: 'blue',
        html: 'Tips: Ekspresi saat ini hanya memiliki 1 operan. Coba masukkan 3 operan atau lebih seperti <code>P → Q → R</code> untuk mengeksplorasi simulasi utama.',
      });
    }
    if (parsed.stats.ungroupedImpChain) {
      notes.push({
        type: 'amber',
        html: `<strong>Perhatian (Implikasi tidak asosiatif):</strong> Ekspresi memiliki rantai <code>→</code> tanpa tanda kurung. Saat ini dievaluasi sebagai <strong>asosiatif ${parsed.associativity === 'right' ? 'kanan' : 'kiri'}</strong>. Klik <em>"Bandingkan Kiri vs Kanan"</em> untuk melihat perbedaannya.`,
      });
    }
    if (parsed.stats.ungroupedIffChain && parsed.stats.maxSameIffChain >= 2) {
      notes.push({
        type: 'teal',
        html: '<strong>Fakta Bi-Implikasi:</strong> Rantai <code>↔</code> bersifat asosiatif (hasil kiri dan kanan selalu sama) dan bernilai <strong>BENAR</strong> bila jumlah operan Salah genap. Ini berbeda dari arti kalimat "semua operan sama".',
      });
    }
    if (parsed.stats.mixedPrecedenceNote) {
      notes.push({
        type: 'blue',
        html: '<strong>Prioritas Operator:</strong> Ekspresi menggabungkan <code>→</code> dan <code>↔</code> tanpa kurung. Karena prioritas <code>→</code> lebih tinggi daripada <code>↔</code>, implikasi dievaluasi lebih dahulu.',
      });
    }
    if (notes.length === 0) {
      notes.push({
        type: 'blue',
        html: `<strong>${escapeHtml(cls)}:</strong> ${escapeHtml(state.truthTable.classificationDesc)}`,
      });
    }

    els.eduNotes.innerHTML = notes
      .map((n) => `<div class="note-item note-${n.type}">${n.html}</div>`)
      .join('');

    // Render daftar langkah penalaran bertahap
    els.stepsList.innerHTML = '';
    if (evalResult.steps.length === 0) {
      const varName = parsed.variables[0];
      const li = document.createElement('li');
      li.className = `step-card is-final ${isTrue ? 'res-true' : 'res-false'}`;
      li.setAttribute('data-step', '1');
      li.innerHTML = `
        <div class="step-top">
          <span class="step-num">Hasil Langsung</span>
          <span class="step-expr">${escapeHtml(varName)}</span>
          <span class="val-pill ${isTrue ? 't' : 'f'}">${isTrue ? 'BENAR (T)' : 'SALAH (F)'}</span>
        </div>
        <p class="step-reason">Tidak ada operator logika untuk dihitung; nilai akhir sama dengan nilai operan ${escapeHtml(varName)}.</p>
      `;
      els.stepsList.appendChild(li);
    } else {
      evalResult.steps.forEach((step) => {
        const li = document.createElement('li');
        li.className = `step-card ${step.isFinal ? 'is-final' : ''} ${step.result ? 'res-true' : 'res-false'}`;
        li.setAttribute('data-step', String(step.step));
        const pillCls = step.result ? 't' : 'f';
        const pillText = step.result ? 'BENAR (T)' : 'SALAH (F)';
        const label = step.isFinal ? `Langkah ${step.step} · Kesimpulan Akhir` : `Langkah ${step.step}`;

        li.innerHTML = `
          <div class="step-top">
            <span class="step-num">${escapeHtml(label)}</span>
            <span class="step-expr">${escapeHtml(step.expr)}</span>
            <span class="val-pill ${pillCls}">${pillText}</span>
          </div>
          <p class="step-reason">${escapeHtml(step.reason)}</p>
          <div class="step-rule">${escapeHtml(step.rule)}</div>
        `;
        els.stepsList.appendChild(li);
      });
    }

    // Gambar pohon ekspresi SVG
    renderExpressionTree(evalResult.evaluatedTree);
  }

  /* ==================== Panel Perbandingan Asosiatif ==================== */

  function renderComparePanel() {
    els.btnCompare.classList.toggle('active', state.showCompare);
    if (!state.showCompare || !state.compareResult) {
      els.comparePanel.classList.add('hidden');
      return;
    }

    const cmp = state.compareResult;
    const rightStr = cmp.rightParsed.fullyParenthesized;
    const leftStr = cmp.leftParsed.fullyParenthesized;

    let verdictHtml = '';
    if (cmp.equivalent) {
      verdictHtml = `
        <div class="compare-verdict same">
          ✓ Kedua pengelompokan <strong>EKUIVALEN</strong> — menghasilkan nilai yang sama persis pada seluruh ${cmp.totalRows} baris tabel kebenaran.
        </div>
      `;
    } else {
      const sample = cmp.differences[0];
      const assignText = cmp.variables
        .map((v) => `${v}=${sample.assignment[v] ? 'T' : 'F'}`)
        .join(', ');
      verdictHtml = `
        <div class="compare-verdict diff">
          ⚠ Kedua pengelompokan <strong>TIDAK EKUIVALEN</strong> — ditemukan <strong>${cmp.diffCount} dari ${cmp.totalRows} baris berbeda</strong> (ditandai kuning pada tabel kebenaran di bawah).<br />
          Contoh pembeda (Baris #${sample.index}: <code>${escapeHtml(assignText)}</code>):
          Kiri menghasilkan <strong>${sample.leftVal ? 'T' : 'F'}</strong>, sedangkan Kanan menghasilkan <strong>${sample.rightVal ? 'T' : 'F'}</strong>.
          <button type="button" id="btn-jump-diff" class="btn btn-outline btn-sm" style="margin-left:8px; margin-top:4px;">Uji Contoh Ini</button>
        </div>
      `;
    }

    els.compareSummary.innerHTML = `
      <div class="compare-grid">
        <div class="compare-box">
          <strong>Asosiatif Kiri</strong>
          <code>${escapeHtml(leftStr)}</code>
        </div>
        <div class="compare-box">
          <strong>Asosiatif Kanan (Standar Logika)</strong>
          <code>${escapeHtml(rightStr)}</code>
        </div>
      </div>
      ${verdictHtml}
    `;

    const jumpBtn = document.getElementById('btn-jump-diff');
    if (jumpBtn && cmp.differences.length > 0) {
      jumpBtn.addEventListener('click', () => {
        state.values = { ...cmp.differences[0].assignment };
        renderVariableControls(state.parsed);
        renderEvaluationAndSteps(state.parsed);
        renderTruthTable(state.parsed, state.truthTable, state.compareResult);
      });
    }

    els.comparePanel.classList.remove('hidden');
  }

  /* ==================== Visualisasi Pohon Ekspresi SVG ==================== */

  function renderExpressionTree(tree) {
    const svg = els.treeSvg;
    const SVG_NS = 'http://www.w3.org/2000/svg';

    // Hitung layout berdasarkan jumlah daun agar simpul tidak bertumpuk
    let leafCounter = 0;
    let maxDepth = 0;
    const nodes = [];
    const edges = [];

    function layout(node, depth) {
      if (depth > maxDepth) maxDepth = depth;
      const children = [];
      if (node.type === 'NOT') children.push(node.operand);
      else if (node.type === 'IMP' || node.type === 'IFF') {
        children.push(node.left, node.right);
      }

      let xUnit = 0;
      if (children.length === 0) {
        xUnit = leafCounter++;
      } else {
        const childPositions = children.map((ch) => layout(ch, depth + 1));
        xUnit = childPositions.reduce((acc, p) => acc + p.xUnit, 0) / childPositions.length;
        childPositions.forEach((cp) => {
          edges.push({ x1: xUnit, y1: depth, x2: cp.xUnit, y2: depth + 1, childTrue: cp.value });
        });
      }

      const info = {
        xUnit,
        yUnit: depth,
        label: node.type === 'VAR' ? node.name : node.op,
        isVar: node.type === 'VAR',
        value: Boolean(node.value),
        expr: node.expr,
      };
      nodes.push(info);
      return info;
    }

    layout(tree, 0);

    const hGap = Math.max(72, Math.min(98, 440 / Math.max(leafCounter, 1)));
    const vGap = 76;
    const padX = 52;
    const padY = 48;
    const width = Math.max(300, Math.round(Math.max(leafCounter - 1, 0) * hGap + padX * 2));
    const height = Math.round(maxDepth * vGap + padY * 2 + 10);

    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    svg.setAttribute('width', String(width));
    svg.setAttribute('height', String(height));
    svg.innerHTML = '';

    // Filter bayangan halus untuk simpul
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.innerHTML = `
      <filter id="node-shadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="#161e2e" flood-opacity="0.10" />
      </filter>
    `;
    svg.appendChild(defs);

    function toX(u) {
      return leafCounter <= 1 ? width / 2 : padX + u * hGap;
    }
    function toY(d) {
      return padY + d * vGap;
    }

    // Garis penghubung kurva Bézier yang lembut
    edges.forEach((e) => {
      const x1 = toX(e.x1);
      const y1 = toY(e.y1);
      const x2 = toX(e.x2);
      const y2 = toY(e.y2);
      const midY = (y1 + y2) / 2;

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', e.childTrue ? 'rgba(15, 123, 86, 0.52)' : 'rgba(184, 59, 59, 0.52)');
      path.setAttribute('stroke-width', '2.2');
      path.setAttribute('stroke-linecap', 'round');
      svg.appendChild(path);
    });

    // Simpul (Node)
    nodes.forEach((n) => {
      const g = document.createElementNS(SVG_NS, 'g');
      const cx = toX(n.xUnit);
      const cy = toY(n.yUnit);

      const title = document.createElementNS(SVG_NS, 'title');
      title.textContent = `${n.expr} = ${n.value ? 'BENAR (T)' : 'SALAH (F)'}`;
      g.appendChild(title);

      const fill = n.isVar ? (n.value ? '#eef8f3' : '#fdf0f0') : '#ffffff';
      const stroke = n.value ? '#0f7b56' : '#b83b3b';
      const textColor = n.value ? '#0b6647' : '#992c2c';

      const radius = n.isVar ? 20 : 23;
      const circle = document.createElementNS(SVG_NS, 'circle');
      circle.setAttribute('cx', cx);
      circle.setAttribute('cy', cy);
      circle.setAttribute('r', radius);
      circle.setAttribute('fill', fill);
      circle.setAttribute('stroke', stroke);
      circle.setAttribute('stroke-width', n.yUnit === 0 ? '2.6' : '1.9');
      circle.setAttribute('filter', 'url(#node-shadow)');
      g.appendChild(circle);

      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', cx);
      text.setAttribute('y', cy + (n.isVar ? 5.5 : 5));
      text.setAttribute('text-anchor', 'middle');
      if (n.isVar) {
        text.setAttribute('font-family', 'Newsreader, Georgia, serif');
        text.setAttribute('font-style', 'italic');
        text.setAttribute('font-size', '18');
        text.setAttribute('font-weight', '600');
      } else {
        text.setAttribute('font-family', 'JetBrains Mono, Consolas, monospace');
        text.setAttribute('font-size', '16');
        text.setAttribute('font-weight', '700');
      }
      text.setAttribute('fill', '#161e2e');
      text.textContent = n.label;
      g.appendChild(text);

      // Lencana kecil T/F di sudut kanan bawah simpul
      const badge = document.createElementNS(SVG_NS, 'circle');
      badge.setAttribute('cx', cx + 17);
      badge.setAttribute('cy', cy + 16);
      badge.setAttribute('r', '9.5');
      badge.setAttribute('fill', stroke);
      badge.setAttribute('stroke', '#ffffff');
      badge.setAttribute('stroke-width', '2');
      g.appendChild(badge);

      const bText = document.createElementNS(SVG_NS, 'text');
      bText.setAttribute('x', cx + 17);
      bText.setAttribute('y', cy + 19.5);
      bText.setAttribute('text-anchor', 'middle');
      bText.setAttribute('font-family', 'JetBrains Mono, Consolas, monospace');
      bText.setAttribute('font-size', '9.5');
      bText.setAttribute('font-weight', '700');
      bText.setAttribute('fill', '#ffffff');
      bText.textContent = n.value ? 'T' : 'F';
      g.appendChild(bText);

      // Label pil di atas simpul akar
      if (n.yUnit === 0) {
        const pillW = 86;
        const pillH = 19;
        const rect = document.createElementNS(SVG_NS, 'rect');
        rect.setAttribute('x', cx - pillW / 2);
        rect.setAttribute('y', cy - 46);
        rect.setAttribute('width', pillW);
        rect.setAttribute('height', pillH);
        rect.setAttribute('rx', '9.5');
        rect.setAttribute('fill', n.value ? '#e6f5ee' : '#fae8e8');
        rect.setAttribute('stroke', n.value ? 'rgba(15, 123, 86, 0.25)' : 'rgba(184, 59, 59, 0.25)');
        rect.setAttribute('stroke-width', '1');
        g.appendChild(rect);

        const rootTag = document.createElementNS(SVG_NS, 'text');
        rootTag.setAttribute('x', cx);
        rootTag.setAttribute('y', cy - 33);
        rootTag.setAttribute('text-anchor', 'middle');
        rootTag.setAttribute('font-family', 'Plus Jakarta Sans, Segoe UI, sans-serif');
        rootTag.setAttribute('font-size', '9.2');
        rootTag.setAttribute('font-weight', '700');
        rootTag.setAttribute('letter-spacing', '0.07em');
        rootTag.setAttribute('fill', textColor);
        rootTag.textContent = 'HASIL AKHIR';
        g.appendChild(rootTag);
      }

      svg.appendChild(g);
    });
  }

  /* ==================== Render Tabel Kebenaran ==================== */

  function renderTruthTable(parsed, table, compareResult) {
    const vars = table.variables;
    const subCols = table.subColumns;
    const showCmp = Boolean(compareResult);

    els.tableStats.innerHTML =
      `Total <strong>${table.totalRows}</strong> kombinasi (2<sup>${vars.length}</sup>) &nbsp;·&nbsp; ` +
      `Benar (T): <strong>${table.trueCount}</strong> &nbsp;·&nbsp; ` +
      `Salah (F): <strong>${table.falseCount}</strong> &nbsp;·&nbsp; ` +
      `Sifat: <strong>${escapeHtml(table.classification)}</strong>`;

    // Header
    const theadRow = document.createElement('tr');
    theadRow.innerHTML =
      `<th>#</th>` +
      vars.map((v) => `<th>${escapeHtml(v)}</th>`).join('') +
      subCols
        .map((col, idx) => {
          const isFinal = idx === subCols.length - 1;
          const classes = [idx === 0 ? 'col-group-sep' : '', isFinal ? 'col-result' : '']
            .filter(Boolean)
            .join(' ');
          return `<th class="${classes}">${escapeHtml(col)}</th>`;
        })
        .join('') +
      (showCmp
        ? `<th class="col-compare">Kiri</th><th class="col-compare">Kanan</th><th class="col-compare">Beda?</th>`
        : '');

    els.truthThead.innerHTML = '';
    els.truthThead.appendChild(theadRow);

    // Body
    els.truthTbody.innerHTML = '';
    table.rows.forEach((row, rIdx) => {
      const tr = document.createElement('tr');
      const isCurrent = vars.every((v) => Boolean(row.assignment[v]) === Boolean(state.values[v]));
      const cmpRow = showCmp ? compareResult.rowResults[rIdx] : null;

      if (isCurrent) tr.classList.add('active-row');
      if (cmpRow && cmpRow.isDiff) tr.classList.add('diff-row');

      let html = `<td class="idx-col">${row.index}</td>`;
      vars.forEach((v) => {
        const val = row.assignment[v];
        html += `<td class="${val ? 'cell-t' : 'cell-f'}">${val ? 'T' : 'F'}</td>`;
      });

      row.intermediates.forEach((val, idx) => {
        const isFinal = idx === row.intermediates.length - 1;
        const classes = [idx === 0 ? 'col-group-sep' : '', isFinal ? 'col-result' : '', val ? 'cell-t' : 'cell-f']
          .filter(Boolean)
          .join(' ');
        html += `<td class="${classes}">${val ? 'T' : 'F'}</td>`;
      });

      if (cmpRow) {
        html += `<td class="${cmpRow.leftVal ? 'cell-t' : 'cell-f'}">${cmpRow.leftVal ? 'T' : 'F'}</td>`;
        html += `<td class="${cmpRow.rightVal ? 'cell-t' : 'cell-f'}">${cmpRow.rightVal ? 'T' : 'F'}</td>`;
        html += `<td>${cmpRow.isDiff ? '<strong>YA</strong>' : 'Tidak'}</td>`;
      }

      tr.innerHTML = html;
      tr.title = 'Klik untuk menguji kombinasi nilai ini';
      tr.addEventListener('click', () => {
        state.values = { ...row.assignment };
        renderVariableControls(state.parsed);
        renderEvaluationAndSteps(state.parsed);
        renderTruthTable(state.parsed, state.truthTable, state.compareResult);
      });

      els.truthTbody.appendChild(tr);
    });
  }

  /* ==================== Ekspor CSV ==================== */

  function exportTruthTableCsv() {
    if (!state.truthTable || !state.parsed) return;

    const table = state.truthTable;
    const headers = ['No', ...table.variables, ...table.subColumns];
    if (state.compareResult) {
      headers.push('Asosiatif Kiri', 'Asosiatif Kanan', 'Berbeda');
    }

    const csvCell = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const lines = [headers.map(csvCell).join(',')];

    table.rows.forEach((row, idx) => {
      const cells = [
        row.index,
        ...table.variables.map((v) => (row.assignment[v] ? 'T' : 'F')),
        ...row.intermediates.map((val) => (val ? 'T' : 'F')),
      ];
      if (state.compareResult) {
        const cmpRow = state.compareResult.rowResults[idx];
        cells.push(cmpRow.leftVal ? 'T' : 'F', cmpRow.rightVal ? 'T' : 'F', cmpRow.isDiff ? 'Ya' : 'Tidak');
      }
      lines.push(cells.map(csvCell).join(','));
    });

    // BOM UTF-8 agar Microsoft Excel membaca simbol → dan ↔ dengan benar
    const csvContent = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'tabel-kebenaran-logic-simulator.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /* ==================== Salin Draf Laporan ==================== */

  function copyReportDraft() {
    const blocks = els.reportDraft.querySelectorAll('.report-block');
    const textParts = ['DRAF KERANGKA LAPORAN — LOGIC REASONING SIMULATOR', ''];
    blocks.forEach((block) => {
      const title = block.querySelector('h3')?.textContent.trim() || '';
      textParts.push(title);
      block.querySelectorAll('li').forEach((li) => {
        textParts.push(`- ${li.textContent.replace(/\s+/g, ' ').trim()}`);
      });
      textParts.push('');
    });
    const fullText = textParts.join('\n');

    const showToast = () => {
      els.copyToast.classList.remove('hidden');
      setTimeout(() => els.copyToast.classList.add('hidden'), 2600);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(fullText).then(showToast).catch(() => fallbackCopy(fullText, showToast));
    } else {
      fallbackCopy(fullText, showToast);
    }
  }

  function fallbackCopy(text, onDone) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      onDone();
    } catch (_) {
      // Abaikan jika browser menolak salin otomatis
    }
    document.body.removeChild(ta);
  }

  /* ==================== Autentikasi Sesi (Client-Side) ==================== */

  function getSavedUser() {
    try {
      return (
        sessionStorage.getItem(AUTH_CONFIG.storageKey) ||
        localStorage.getItem(AUTH_CONFIG.storageKey) ||
        null
      );
    } catch (_) {
      return null;
    }
  }

  function showApp(username) {
    els.activeUsername.textContent = username;
    els.loginScreen.classList.add('hidden');
    els.appShell.classList.remove('hidden');
    els.loginError.classList.add('hidden');
    els.loginError.textContent = '';
    renderStudentPreview();
    renderStudentTable();
    updateAndRender();
  }

  function showLogin() {
    els.appShell.classList.add('hidden');
    els.loginScreen.classList.remove('hidden');
    els.loginPassword.value = '';
    els.loginPassword.type = 'password';
    els.btnTogglePw.textContent = 'Lihat';
    setTimeout(() => els.loginUsername.focus(), 50);
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    const user = (els.loginUsername.value || '').trim();
    const pass = els.loginPassword.value || ''; // Jangan trim agar spasi pada "admin 123" tetap akurat

    if (user === AUTH_CONFIG.username && pass === AUTH_CONFIG.password) {
      try {
        sessionStorage.removeItem(AUTH_CONFIG.storageKey);
        localStorage.removeItem(AUTH_CONFIG.storageKey);
        if (els.loginRemember.checked) {
          localStorage.setItem(AUTH_CONFIG.storageKey, user);
        } else {
          sessionStorage.setItem(AUTH_CONFIG.storageKey, user);
        }
      } catch (_) {
        // Abaikan jika penyimpanan browser dinonaktifkan
      }
      showApp(user);
      return;
    }

    els.loginError.textContent = '⚠ Username atau password salah. Periksa kembali lalu coba lagi.';
    els.loginError.classList.remove('hidden');
    els.loginPassword.focus();
    els.loginPassword.select();
  }

  function handleLogout() {
    try {
      sessionStorage.removeItem(AUTH_CONFIG.storageKey);
      localStorage.removeItem(AUTH_CONFIG.storageKey);
    } catch (_) {
      // Abaikan jika penyimpanan browser dinonaktifkan
    }
    showLogin();
  }

  /* ==================== Binding Event ==================== */

  function bindEvents() {
    els.loginForm.addEventListener('submit', handleLoginSubmit);
    els.btnLogout.addEventListener('click', handleLogout);
    els.btnTogglePw.addEventListener('click', () => {
      const hidden = els.loginPassword.type === 'password';
      els.loginPassword.type = hidden ? 'text' : 'password';
      els.btnTogglePw.textContent = hidden ? 'Tutup' : 'Lihat';
      els.loginPassword.focus();
    });

    els.tabStudents.addEventListener('click', () => switchTab('students'));
    els.tabSimulator.addEventListener('click', () => switchTab('simulator'));
    els.tabGuide.addEventListener('click', () => switchTab('guide'));

    // Event Evaluasi Mahasiswa
    els.studentForm.addEventListener('submit', handleStudentSubmit);
    [els.stuAttendance, els.stuScore, els.stuMinAtt, els.stuMethod, els.stuClaim].forEach((el) => {
      el.addEventListener('input', () => {
        renderStudentPreview();
        renderStudentTable();
      });
      el.addEventListener('change', () => {
        renderStudentPreview();
        renderStudentTable();
      });
    });
    els.btnOpenInSim.addEventListener('click', () => {
      const info = renderStudentPreview();
      openInSimulator(info.method.rawExpr, info.method.assoc, {
        P: info.P,
        Q: info.Q,
        R: info.R,
      });
    });
    els.btnStuCsv.addEventListener('click', exportStudentsCsv);
    els.btnStuReset.addEventListener('click', () => {
      students = DEFAULT_STUDENTS.map((s) => ({ ...s }));
      saveStudents();
      renderStudentTable();
    });

    els.btnEval.addEventListener('click', updateAndRender);
    els.exprInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        updateAndRender();
      }
    });

    // Evaluasi langsung dengan sedikit jeda agar responsif saat mengetik
    let debounceTimer = null;
    els.exprInput.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(updateAndRender, 180);
    });

    // Tombol keypad simbol
    document.querySelectorAll('.key-btn[data-insert]').forEach((btn) => {
      btn.addEventListener('click', () => {
        insertAtCursor(els.exprInput, btn.dataset.insert);
        updateAndRender();
      });
    });

    els.btnBackspace.addEventListener('click', () => {
      const val = els.exprInput.value;
      if (!val) return;
      els.exprInput.value = val.replace(/\s+$/, '').slice(0, -1).replace(/\s+$/, '');
      els.exprInput.focus();
      updateAndRender();
    });

    els.btnClear.addEventListener('click', () => {
      els.exprInput.value = '';
      state.activePresetId = null;
      els.exprInput.focus();
      updateAndRender();
    });

    // Pilihan asosiatif
    document.querySelectorAll('input[name="assoc"]').forEach((radio) => {
      radio.addEventListener('change', (e) => {
        state.associativity = e.target.value;
        updateAndRender();
      });
    });

    // Tombol bandingkan kiri vs kanan
    els.btnCompare.addEventListener('click', () => {
      state.showCompare = !state.showCompare;
      updateAndRender();
      if (state.showCompare && !els.comparePanel.classList.contains('hidden')) {
        els.comparePanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });

    els.btnCloseCompare.addEventListener('click', () => {
      state.showCompare = false;
      updateAndRender();
    });

    // Semua benar / semua salah
    els.btnAllTrue.addEventListener('click', () => {
      if (!state.parsed) return;
      state.parsed.variables.forEach((v) => {
        state.values[v] = true;
      });
      renderVariableControls(state.parsed);
      renderEvaluationAndSteps(state.parsed);
      renderTruthTable(state.parsed, state.truthTable, state.compareResult);
    });

    els.btnAllFalse.addEventListener('click', () => {
      if (!state.parsed) return;
      state.parsed.variables.forEach((v) => {
        state.values[v] = false;
      });
      renderVariableControls(state.parsed);
      renderEvaluationAndSteps(state.parsed);
      renderTruthTable(state.parsed, state.truthTable, state.compareResult);
    });

    els.btnExportCsv.addEventListener('click', exportTruthTableCsv);
    els.btnPrint.addEventListener('click', () => window.print());
    els.btnCopyReport.addEventListener('click', copyReportDraft);
  }

  // Inisialisasi awal
  bindEvents();
  const savedUser = getSavedUser();
  if (savedUser) {
    showApp(savedUser);
  } else {
    showLogin();
  }
})();
