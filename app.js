(function () {
  'use strict';

  const STORAGE_KEY = 'messledger_v1_students';
  const AUTH_KEY = 'messledger_v1_admin_auth';
  const ADMIN_CREDENTIALS = {
    username: 'mess_manager',
    password: 'mess_srider.p@2026'
  };

  const { BILLING_MONTHS, generateInitialStudents } = window.MessData;

  const state = {
    students: [],
    activeMonth: BILLING_MONTHS[BILLING_MONTHS.length - 1].key,
    activeTab: 'overview',
    searchQuery: '',
    branchFilter: 'ALL',
    yearFilter: 'ALL',
    statusFilter: 'ALL',
    currentPage: 1,
    pageSize: 25,
    selectedIds: new Set(),
    activeLedgerStudentId: null
  };

  // DOM References
  const el = {
    loginView: document.getElementById('loginView'),
    dashboardView: document.getElementById('dashboardView'),
    loginForm: document.getElementById('loginForm'),
    adminUsername: document.getElementById('adminUsername'),
    adminPassword: document.getElementById('adminPassword'),
    loginError: document.getElementById('loginError'),
    fillDemoBtn: document.getElementById('fillDemoBtn'),
    logoutBtn: document.getElementById('logoutBtn'),

    sidebar: document.getElementById('sidebar'),
    menuToggleBtn: document.getElementById('menuToggleBtn'),
    navItems: document.querySelectorAll('.nav-item'),
    sidebarPendingCount: document.getElementById('sidebarPendingCount'),
    pageTitle: document.getElementById('pageTitle'),

    monthSelect: document.getElementById('monthSelect'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    addStudentBtn: document.getElementById('addStudentBtn'),
    resetDemoBtn: document.getElementById('resetDemoBtn'),

    kpiTotalStudents: document.getElementById('kpiTotalStudents'),
    kpiActiveMonthLabel: document.getElementById('kpiActiveMonthLabel'),
    kpiPaidCount: document.getElementById('kpiPaidCount'),
    kpiPaidAmount: document.getElementById('kpiPaidAmount'),
    kpiPendingCount: document.getElementById('kpiPendingCount'),
    kpiPendingAmount: document.getElementById('kpiPendingAmount'),
    kpiCollectionRate: document.getElementById('kpiCollectionRate'),
    kpiProgressFill: document.getElementById('kpiProgressFill'),

    recordsPanel: document.getElementById('recordsPanel'),
    monthlyPanel: document.getElementById('monthlyPanel'),
    monthlySummaryBody: document.getElementById('monthlySummaryBody'),

    searchInput: document.getElementById('searchInput'),
    branchFilter: document.getElementById('branchFilter'),
    yearFilter: document.getElementById('yearFilter'),
    statusFilter: document.getElementById('statusFilter'),
    clearFiltersBtn: document.getElementById('clearFiltersBtn'),
    emptyResetBtn: document.getElementById('emptyResetBtn'),

    bulkBar: document.getElementById('bulkBar'),
    selectedCountLabel: document.getElementById('selectedCountLabel'),
    bulkMarkPaidBtn: document.getElementById('bulkMarkPaidBtn'),
    bulkMarkPendingBtn: document.getElementById('bulkMarkPendingBtn'),
    clearSelectionBtn: document.getElementById('clearSelectionBtn'),

    selectAllPage: document.getElementById('selectAllPage'),
    studentTableBody: document.getElementById('studentTableBody'),
    emptyState: document.getElementById('emptyState'),
    paginationInfo: document.getElementById('paginationInfo'),
    pageSizeSelect: document.getElementById('pageSizeSelect'),
    prevPageBtn: document.getElementById('prevPageBtn'),
    nextPageBtn: document.getElementById('nextPageBtn'),
    pageNumberLabel: document.getElementById('pageNumberLabel'),

    studentModal: document.getElementById('studentModal'),
    studentModalTitle: document.getElementById('studentModalTitle'),
    studentForm: document.getElementById('studentForm'),
    editStudentId: document.getElementById('editStudentId'),
    fieldName: document.getElementById('fieldName'),
    fieldRoll: document.getElementById('fieldRoll'),
    fieldBranch: document.getElementById('fieldBranch'),
    fieldYear: document.getElementById('fieldYear'),
    fieldRoom: document.getElementById('fieldRoom'),
    fieldFee: document.getElementById('fieldFee'),
    studentFormError: document.getElementById('studentFormError'),

    ledgerModal: document.getElementById('ledgerModal'),
    ledgerSubtitle: document.getElementById('ledgerSubtitle'),
    ledgerMetaStrip: document.getElementById('ledgerMetaStrip'),
    ledgerTableBody: document.getElementById('ledgerTableBody'),

    toast: document.getElementById('toast')
  };

  let toastTimer = null;

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN');
  }

  function getMonthMeta(monthKey) {
    return BILLING_MONTHS.find((m) => m.key === monthKey) || BILLING_MONTHS[BILLING_MONTHS.length - 1];
  }

  function getTodayIsoDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2800);
  }

  function loadStudents() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (_) {
      // Fall back to fresh 500-student seed if localStorage is unavailable or corrupt
    }
    const seeded = generateInitialStudents(500);
    saveStudents(seeded);
    return seeded;
  }

  function saveStudents(studentsList = state.students) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(studentsList));
    } catch (_) {
      // Ignore quota errors cleanly
    }
  }

  function ensureRecord(student, monthKey) {
    if (!student.records[monthKey]) {
      const meta = getMonthMeta(monthKey);
      student.records[monthKey] = {
        amount: student.monthlyFee || meta.standardFee,
        status: 'Pending',
        paidDate: null,
        receiptNo: null
      };
    }
    return student.records[monthKey];
  }

  function generateReceiptNumber(monthKey, student) {
    const suffix = student.rollNumber.slice(-4);
    const rand = String(Math.floor(100 + Math.random() * 900));
    return `MR-${monthKey.replace('-', '')}-${suffix}-${rand}`;
  }

  function setPaymentStatus(student, monthKey, nextStatus) {
    const record = ensureRecord(student, monthKey);
    record.status = nextStatus;
    if (nextStatus === 'Paid') {
      record.paidDate = getTodayIsoDate();
      record.receiptNo = record.receiptNo || generateReceiptNumber(monthKey, student);
    } else {
      record.paidDate = null;
      record.receiptNo = null;
    }
  }

  // ---------- Authentication ----------
  function isAuthenticated() {
    try {
      return sessionStorage.getItem(AUTH_KEY) === 'true';
    } catch (_) {
      return false;
    }
  }

  function renderAuthGate() {
    const authed = isAuthenticated();
    el.loginView.hidden = authed;
    el.dashboardView.hidden = !authed;
    if (authed) {
      renderAll();
    }
  }

  function handleLoginSubmit(event) {
    event.preventDefault();
    const user = el.adminUsername.value.trim();
    const pass = el.adminPassword.value;

    if (user === ADMIN_CREDENTIALS.username && pass === ADMIN_CREDENTIALS.password) {
      el.loginError.hidden = true;
      try {
        sessionStorage.setItem(AUTH_KEY, 'true');
      } catch (_) {}
      renderAuthGate();
      showToast('Signed in as Mess Administrator');
    } else {
      el.loginError.textContent = 'Invalid Admin ID or password. Use demo credentials below.';
      el.loginError.hidden = false;
    }
  }

  function handleLogout() {
    try {
      sessionStorage.removeItem(AUTH_KEY);
    } catch (_) {}
    el.loginForm.reset();
    el.loginError.hidden = true;
    renderAuthGate();
  }

  // ---------- Filtering & Metrics ----------
  function getFilteredStudents() {
    const query = state.searchQuery.trim().toLowerCase();
    return state.students.filter((student) => {
      if (query) {
        const matchesName = student.name.toLowerCase().includes(query);
        const matchesRoll = student.rollNumber.toLowerCase().includes(query);
        if (!matchesName && !matchesRoll) return false;
      }
      if (state.branchFilter !== 'ALL' && student.branch !== state.branchFilter) {
        return false;
      }
      if (state.yearFilter !== 'ALL' && student.year !== state.yearFilter) {
        return false;
      }
      const record = ensureRecord(student, state.activeMonth);
      const effectiveStatus = state.activeTab === 'pending' ? 'Pending' : state.statusFilter;
      if (effectiveStatus !== 'ALL' && record.status !== effectiveStatus) {
        return false;
      }
      return true;
    });
  }

  function computeMonthStats(monthKey) {
    let paidCount = 0;
    let pendingCount = 0;
    let paidAmount = 0;
    let pendingAmount = 0;

    for (const student of state.students) {
      const rec = ensureRecord(student, monthKey);
      if (rec.status === 'Paid') {
        paidCount++;
        paidAmount += rec.amount;
      } else {
        pendingCount++;
        pendingAmount += rec.amount;
      }
    }

    const total = state.students.length;
    const rate = total > 0 ? Math.round((paidCount / total) * 100) : 0;
    return { total, paidCount, pendingCount, paidAmount, pendingAmount, rate };
  }

  // ---------- Rendering ----------
  function populateMonthSelect() {
    el.monthSelect.innerHTML = BILLING_MONTHS.map(
      (m) => `<option value="${escapeHtml(m.key)}">${escapeHtml(m.label)}</option>`
    ).join('');
    el.monthSelect.value = state.activeMonth;
  }

  function renderKpis() {
    const stats = computeMonthStats(state.activeMonth);
    const monthMeta = getMonthMeta(state.activeMonth);

    el.kpiTotalStudents.textContent = stats.total.toLocaleString('en-IN');
    el.kpiActiveMonthLabel.textContent = monthMeta.label;
    el.kpiPaidCount.textContent = stats.paidCount.toLocaleString('en-IN');
    el.kpiPaidAmount.textContent = `${formatCurrency(stats.paidAmount)} collected`;
    el.kpiPendingCount.textContent = stats.pendingCount.toLocaleString('en-IN');
    el.kpiPendingAmount.textContent = `${formatCurrency(stats.pendingAmount)} outstanding`;
    el.kpiCollectionRate.textContent = `${stats.rate}%`;
    el.kpiProgressFill.style.width = `${stats.rate}%`;
    el.sidebarPendingCount.textContent = stats.pendingCount;
  }

  function renderRecordsTable() {
    const filtered = getFilteredStudents();
    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / state.pageSize));
    if (state.currentPage > totalPages) {
      state.currentPage = totalPages;
    }

    const startIdx = (state.currentPage - 1) * state.pageSize;
    const endIdx = Math.min(startIdx + state.pageSize, totalFiltered);
    const pageRows = filtered.slice(startIdx, endIdx);

    if (pageRows.length === 0) {
      el.studentTableBody.innerHTML = '';
      el.emptyState.hidden = false;
    } else {
      el.emptyState.hidden = true;
      el.studentTableBody.innerHTML = pageRows
        .map((student) => {
          const rec = ensureRecord(student, state.activeMonth);
          const isPaid = rec.status === 'Paid';
          const isSelected = state.selectedIds.has(student.id);
          return `
            <tr data-id="${escapeHtml(student.id)}">
              <td class="col-check">
                <input
                  type="checkbox"
                  class="row-checkbox"
                  data-id="${escapeHtml(student.id)}"
                  ${isSelected ? 'checked' : ''}
                  aria-label="Select ${escapeHtml(student.name)}"
                />
              </td>
              <td class="mono">${escapeHtml(student.rollNumber)}</td>
              <td class="student-name-cell">${escapeHtml(student.name)}</td>
              <td>${escapeHtml(student.branch)}</td>
              <td>${escapeHtml(student.year)}</td>
              <td class="mono">${escapeHtml(student.roomNumber)}</td>
              <td>${formatCurrency(rec.amount)}</td>
              <td>
                <span class="status-badge ${isPaid ? 'status-paid' : 'status-pending'}">
                  ${escapeHtml(rec.status)}
                </span>
              </td>
              <td class="mono">${rec.paidDate ? escapeHtml(rec.paidDate) : '—'}</td>
              <td class="col-actions">
                <div class="row-actions">
                  <button
                    type="button"
                    class="btn btn-sm ${isPaid ? 'btn-secondary' : 'btn-success'}"
                    data-action="toggle-status"
                    data-id="${escapeHtml(student.id)}"
                  >
                    ${isPaid ? 'Mark Pending' : 'Mark Paid'}
                  </button>
                  <button
                    type="button"
                    class="btn btn-ghost btn-sm"
                    data-action="view-ledger"
                    data-id="${escapeHtml(student.id)}"
                  >
                    Ledger
                  </button>
                  <button
                    type="button"
                    class="btn btn-ghost btn-sm"
                    data-action="edit-student"
                    data-id="${escapeHtml(student.id)}"
                  >
                    Edit
                  </button>
                </div>
              </td>
            </tr>
          `;
        })
        .join('');
    }

    const allPageSelected =
      pageRows.length > 0 && pageRows.every((student) => state.selectedIds.has(student.id));
    el.selectAllPage.checked = allPageSelected;
    el.selectAllPage.indeterminate =
      !allPageSelected && pageRows.some((student) => state.selectedIds.has(student.id));

    el.paginationInfo.textContent =
      totalFiltered === 0
        ? 'Showing 0 of 0 students'
        : `Showing ${startIdx + 1}–${endIdx} of ${totalFiltered} students`;
    el.pageNumberLabel.textContent = `Page ${state.currentPage} of ${totalPages}`;
    el.prevPageBtn.disabled = state.currentPage <= 1;
    el.nextPageBtn.disabled = state.currentPage >= totalPages;

    renderBulkBar();
  }

  function renderBulkBar() {
    const count = state.selectedIds.size;
    el.bulkBar.hidden = count === 0;
    el.selectedCountLabel.textContent = `${count} student${count === 1 ? '' : 's'} selected`;
  }

  function renderMonthlySummary() {
    el.monthlySummaryBody.innerHTML = BILLING_MONTHS.map((month) => {
      const stats = computeMonthStats(month.key);
      return `
        <tr>
          <td><strong>${escapeHtml(month.label)}</strong></td>
          <td>${formatCurrency(month.standardFee)}</td>
          <td>${stats.total}</td>
          <td class="text-success"><strong>${stats.paidCount}</strong></td>
          <td class="text-danger"><strong>${stats.pendingCount}</strong></td>
          <td>${formatCurrency(stats.paidAmount)}</td>
          <td>${formatCurrency(stats.pendingAmount)}</td>
          <td><strong>${stats.rate}%</strong></td>
          <td class="col-actions">
            <button
              type="button"
              class="btn btn-secondary btn-sm"
              data-action="inspect-month"
              data-month="${escapeHtml(month.key)}"
            >
              View Records
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderTabs() {
    el.navItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === state.activeTab);
    });

    if (state.activeTab === 'monthly') {
      el.pageTitle.textContent = 'Monthly Collection Summary';
      el.recordsPanel.hidden = true;
      el.monthlyPanel.hidden = false;
      renderMonthlySummary();
    } else {
      el.recordsPanel.hidden = false;
      el.monthlyPanel.hidden = true;
      if (state.activeTab === 'pending') {
        el.pageTitle.textContent = 'Pending Mess Fee Dues';
        el.statusFilter.value = 'Pending';
        el.statusFilter.disabled = true;
      } else {
        el.pageTitle.textContent = 'Monthly Mess Fee Records';
        el.statusFilter.disabled = false;
        el.statusFilter.value = state.statusFilter;
      }
      renderRecordsTable();
    }
  }

  function renderAll() {
    renderKpis();
    renderTabs();
  }

  // ---------- Modals ----------
  function openModal(modalEl) {
    modalEl.hidden = false;
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
  }

  function openAddStudentModal() {
    el.studentModalTitle.textContent = 'Add New Student';
    el.editStudentId.value = '';
    el.studentForm.reset();
    el.fieldFee.value = getMonthMeta(state.activeMonth).standardFee;
    el.studentFormError.hidden = true;
    openModal(el.studentModal);
    el.fieldName.focus();
  }

  function openEditStudentModal(studentId) {
    const student = state.students.find((s) => s.id === studentId);
    if (!student) return;

    el.studentModalTitle.textContent = 'Edit Student Details';
    el.editStudentId.value = student.id;
    el.fieldName.value = student.name;
    el.fieldRoll.value = student.rollNumber;
    el.fieldBranch.value = student.branch;
    el.fieldYear.value = student.year;
    el.fieldRoom.value = student.roomNumber;
    el.fieldFee.value = student.monthlyFee;
    el.studentFormError.hidden = true;
    openModal(el.studentModal);
  }

  function handleStudentFormSubmit(event) {
    event.preventDefault();
    const editingId = el.editStudentId.value;
    const name = el.fieldName.value.trim();
    const rollNumber = el.fieldRoll.value.trim().toUpperCase();
    const branch = el.fieldBranch.value;
    const year = el.fieldYear.value;
    const roomNumber = el.fieldRoom.value.trim().toUpperCase();
    const monthlyFee = Number(el.fieldFee.value);

    if (!name || !rollNumber || !roomNumber || !Number.isFinite(monthlyFee) || monthlyFee < 500) {
      el.studentFormError.textContent = 'Please complete all fields with a valid monthly fee (min ₹500).';
      el.studentFormError.hidden = false;
      return;
    }

    const duplicateRoll = state.students.some(
      (s) => s.rollNumber.toUpperCase() === rollNumber && s.id !== editingId
    );
    if (duplicateRoll) {
      el.studentFormError.textContent = `Roll number ${rollNumber} is already registered.`;
      el.studentFormError.hidden = false;
      return;
    }

    if (editingId) {
      const target = state.students.find((s) => s.id === editingId);
      if (target) {
        target.name = name;
        target.rollNumber = rollNumber;
        target.branch = branch;
        target.year = year;
        target.roomNumber = roomNumber;
        target.monthlyFee = monthlyFee;
        const activeRec = ensureRecord(target, state.activeMonth);
        activeRec.amount = monthlyFee;
      }
      showToast(`Updated ${name} (${rollNumber})`);
    } else {
      const records = {};
      BILLING_MONTHS.forEach((m) => {
        records[m.key] = {
          amount: monthlyFee,
          status: 'Pending',
          paidDate: null,
          receiptNo: null
        };
      });
      const newStudent = {
        id: `STU-${Date.now()}`,
        rollNumber,
        name,
        branch,
        year,
        roomNumber,
        monthlyFee,
        records
      };
      state.students.unshift(newStudent);
      state.currentPage = 1;
      showToast(`Added ${name} (${rollNumber})`);
    }

    saveStudents();
    closeModal(el.studentModal);
    renderAll();
  }

  function openLedgerModal(studentId) {
    const student = state.students.find((s) => s.id === studentId);
    if (!student) return;
    state.activeLedgerStudentId = studentId;

    el.ledgerSubtitle.textContent = `${student.name} • Roll No: ${student.rollNumber}`;
    el.ledgerMetaStrip.innerHTML = `
      <div class="meta-item"><span>Branch</span><strong>${escapeHtml(student.branch)}</strong></div>
      <div class="meta-item"><span>Year</span><strong>${escapeHtml(student.year)}</strong></div>
      <div class="meta-item"><span>Room No.</span><strong>${escapeHtml(student.roomNumber)}</strong></div>
      <div class="meta-item"><span>Base Fee</span><strong>${formatCurrency(student.monthlyFee)}</strong></div>
    `;

    renderLedgerRows(student);
    openModal(el.ledgerModal);
  }

  function renderLedgerRows(student) {
    el.ledgerTableBody.innerHTML = BILLING_MONTHS.map((month) => {
      const rec = ensureRecord(student, month.key);
      const isPaid = rec.status === 'Paid';
      return `
        <tr>
          <td><strong>${escapeHtml(month.label)}</strong></td>
          <td>${formatCurrency(rec.amount)}</td>
          <td>
            <span class="status-badge ${isPaid ? 'status-paid' : 'status-pending'}">
              ${escapeHtml(rec.status)}
            </span>
          </td>
          <td class="mono">${rec.paidDate ? escapeHtml(rec.paidDate) : '—'}</td>
          <td class="mono">${rec.receiptNo ? escapeHtml(rec.receiptNo) : '—'}</td>
          <td class="col-actions">
            <button
              type="button"
              class="btn btn-sm ${isPaid ? 'btn-secondary' : 'btn-success'}"
              data-action="toggle-ledger-month"
              data-month="${escapeHtml(month.key)}"
            >
              ${isPaid ? 'Mark Pending' : 'Mark Paid'}
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  // ---------- CSV Export ----------
  function exportFilteredCsv() {
    const rows = getFilteredStudents();
    const monthMeta = getMonthMeta(state.activeMonth);
    const headers = [
      'Roll Number',
      'Student Name',
      'Branch',
      'Year',
      'Room Number',
      'Billing Month',
      'Fee Amount',
      'Status',
      'Payment Date',
      'Receipt No'
    ];

    const csvLines = [headers.join(',')];
    for (const s of rows) {
      const rec = ensureRecord(s, state.activeMonth);
      const line = [
        s.rollNumber,
        s.name,
        s.branch,
        s.year,
        s.roomNumber,
        monthMeta.label,
        rec.amount,
        rec.status,
        rec.paidDate || '',
        rec.receiptNo || ''
      ].map((cell) => `"${String(cell).replace(/"/g, '""')}"`);
      csvLines.push(line.join(','));
    }

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `mess-fees-${state.activeMonth}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} student records to CSV`);
  }

  function resetFilters() {
    state.searchQuery = '';
    state.branchFilter = 'ALL';
    state.yearFilter = 'ALL';
    if (state.activeTab !== 'pending') {
      state.statusFilter = 'ALL';
      el.statusFilter.value = 'ALL';
    }
    el.searchInput.value = '';
    el.branchFilter.value = 'ALL';
    el.yearFilter.value = 'ALL';
    state.currentPage = 1;
    renderRecordsTable();
  }

  // ---------- Event Wiring ----------
  function bindEvents() {
    el.loginForm.addEventListener('submit', handleLoginSubmit);
    el.fillDemoBtn.addEventListener('click', () => {
      el.adminUsername.value = ADMIN_CREDENTIALS.username;
      el.adminPassword.value = ADMIN_CREDENTIALS.password;
      el.loginError.hidden = true;
    });
    el.logoutBtn.addEventListener('click', handleLogout);

    el.menuToggleBtn.addEventListener('click', () => {
      el.sidebar.classList.toggle('open');
    });

    el.navItems.forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.dataset.tab;
        state.currentPage = 1;
        state.selectedIds.clear();
        el.sidebar.classList.remove('open');
        renderTabs();
      });
    });

    el.monthSelect.addEventListener('change', () => {
      state.activeMonth = el.monthSelect.value;
      state.currentPage = 1;
      state.selectedIds.clear();
      renderAll();
    });

    el.searchInput.addEventListener('input', () => {
      state.searchQuery = el.searchInput.value;
      state.currentPage = 1;
      renderRecordsTable();
    });

    el.branchFilter.addEventListener('change', () => {
      state.branchFilter = el.branchFilter.value;
      state.currentPage = 1;
      renderRecordsTable();
    });

    el.yearFilter.addEventListener('change', () => {
      state.yearFilter = el.yearFilter.value;
      state.currentPage = 1;
      renderRecordsTable();
    });

    el.statusFilter.addEventListener('change', () => {
      state.statusFilter = el.statusFilter.value;
      state.currentPage = 1;
      renderRecordsTable();
    });

    el.clearFiltersBtn.addEventListener('click', resetFilters);
    el.emptyResetBtn.addEventListener('click', resetFilters);

    el.pageSizeSelect.addEventListener('change', () => {
      state.pageSize = Number(el.pageSizeSelect.value);
      state.currentPage = 1;
      renderRecordsTable();
    });

    el.prevPageBtn.addEventListener('click', () => {
      if (state.currentPage > 1) {
        state.currentPage--;
        renderRecordsTable();
      }
    });

    el.nextPageBtn.addEventListener('click', () => {
      state.currentPage++;
      renderRecordsTable();
    });

    el.selectAllPage.addEventListener('change', () => {
      const filtered = getFilteredStudents();
      const startIdx = (state.currentPage - 1) * state.pageSize;
      const pageRows = filtered.slice(startIdx, startIdx + state.pageSize);
      if (el.selectAllPage.checked) {
        pageRows.forEach((s) => state.selectedIds.add(s.id));
      } else {
        pageRows.forEach((s) => state.selectedIds.delete(s.id));
      }
      renderRecordsTable();
    });

    el.studentTableBody.addEventListener('change', (event) => {
      const checkbox = event.target.closest('.row-checkbox');
      if (!checkbox) return;
      const id = checkbox.dataset.id;
      if (checkbox.checked) {
        state.selectedIds.add(id);
      } else {
        state.selectedIds.delete(id);
      }
      renderRecordsTable();
    });

    el.studentTableBody.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === 'toggle-status') {
        const student = state.students.find((s) => s.id === id);
        if (!student) return;
        const rec = ensureRecord(student, state.activeMonth);
        const nextStatus = rec.status === 'Paid' ? 'Pending' : 'Paid';
        setPaymentStatus(student, state.activeMonth, nextStatus);
        saveStudents();
        renderAll();
        showToast(`${student.name} marked ${nextStatus} for ${getMonthMeta(state.activeMonth).label}`);
      } else if (action === 'view-ledger') {
        openLedgerModal(id);
      } else if (action === 'edit-student') {
        openEditStudentModal(id);
      }
    });

    el.bulkMarkPaidBtn.addEventListener('click', () => applyBulkStatus('Paid'));
    el.bulkMarkPendingBtn.addEventListener('click', () => applyBulkStatus('Pending'));
    el.clearSelectionBtn.addEventListener('click', () => {
      state.selectedIds.clear();
      renderRecordsTable();
    });

    el.monthlySummaryBody.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action="inspect-month"]');
      if (!btn) return;
      state.activeMonth = btn.dataset.month;
      el.monthSelect.value = state.activeMonth;
      state.activeTab = 'overview';
      state.currentPage = 1;
      renderAll();
    });

    el.addStudentBtn.addEventListener('click', openAddStudentModal);
    el.studentForm.addEventListener('submit', handleStudentFormSubmit);
    el.exportCsvBtn.addEventListener('click', exportFilteredCsv);

    el.ledgerTableBody.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action="toggle-ledger-month"]');
      if (!btn || !state.activeLedgerStudentId) return;
      const student = state.students.find((s) => s.id === state.activeLedgerStudentId);
      if (!student) return;

      const monthKey = btn.dataset.month;
      const rec = ensureRecord(student, monthKey);
      const nextStatus = rec.status === 'Paid' ? 'Pending' : 'Paid';
      setPaymentStatus(student, monthKey, nextStatus);
      saveStudents();
      renderLedgerRows(student);
      renderAll();
      showToast(`${student.name} (${getMonthMeta(monthKey).label}) marked ${nextStatus}`);
    });

    el.resetDemoBtn.addEventListener('click', () => {
      if (!window.confirm('Reset all student records back to the initial 500 demo records?')) {
        return;
      }
      state.students = generateInitialStudents(500);
      state.selectedIds.clear();
      state.currentPage = 1;
      saveStudents();
      renderAll();
      showToast('Restored 500 demo student records');
    });

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const modal = document.getElementById(btn.dataset.closeModal);
        if (modal) closeModal(modal);
      });
    });

    [el.studentModal, el.ledgerModal].forEach((modal) => {
      modal.addEventListener('click', (event) => {
        if (event.target === modal) closeModal(modal);
      });
    });
  }

  function applyBulkStatus(targetStatus) {
    if (state.selectedIds.size === 0) return;
    let updated = 0;
    for (const student of state.students) {
      if (state.selectedIds.has(student.id)) {
        setPaymentStatus(student, state.activeMonth, targetStatus);
        updated++;
      }
    }
    state.selectedIds.clear();
    saveStudents();
    renderAll();
    showToast(`Marked ${updated} student${updated === 1 ? '' : 's'} as ${targetStatus}`);
  }

  // ---------- Bootstrap ----------
  function init() {
    state.students = loadStudents();
    populateMonthSelect();
    bindEvents();
    renderAuthGate();
  }

  init();
})();
