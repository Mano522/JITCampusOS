(() => {
  const TOKEN_KEY = 'crestwood_portal_token';

  const state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: null,
    students: [],
    payments: [],
    leaves: [],
    adminData: null,
    activeAppNo: '',
    databaseMode: 'connecting'
  };

  // ---------- Helpers ----------
  function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(num) {
    const n = Number(num || 0);
    return '₹' + n.toLocaleString('en-IN');
  }

  function statusBadge(status) {
    const s = String(status || 'Pending');
    const cls = s.toLowerCase().replace(/\s+/g, '-');
    return `<span class="badge badge-${escapeHtml(cls)}">${escapeHtml(s)}</span>`;
  }

  function showToast(message, type = 'success') {
    const $banner = $('#toastBanner');
    $banner
      .text(message)
      .removeClass('hidden success error')
      .addClass(type)
      .stop(true, true)
      .fadeIn(150);
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      $banner.fadeOut(200, () => $banner.addClass('hidden'));
    }, 4500);
  }

  function showAuthAlert(message, type = 'error') {
    $('#authAlert')
      .text(message)
      .removeClass('hidden success error')
      .addClass(type)
      .show();
  }

  function clearAuthAlert() {
    $('#authAlert').addClass('hidden').hide();
  }

  function api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }

    return new Promise((resolve, reject) => {
      $.ajax({
        url,
        method: options.method || 'GET',
        contentType: 'application/json',
        data: options.body || undefined,
        headers,
        dataType: 'json'
      })
        .done((data) => {
          if (data && data.ok === false) {
            reject(new Error(data.error || 'Request failed'));
          } else {
            resolve(data);
          }
        })
        .fail((xhr) => {
          if (xhr.status === 401 && !url.startsWith('/api/auth/')) {
            handleLogout();
            reject(new Error('Session expired. Please sign in again.'));
            return;
          }
          const msg = xhr.responseJSON?.error || xhr.statusText || 'Request failed';
          reject(new Error(msg));
        });
    });
  }

  function getActiveStudent() {
    return state.students.find((s) => s.application_number === state.activeAppNo) || state.students[0] || null;
  }

  // ---------- Navigation (jQuery) ----------
  function closeMobileSidebar() {
    $('#portalSidebar').removeClass('open');
    $('#sidebarBackdrop').addClass('hidden');
  }

  function switchTab(tabName) {
    let activeLabel = '';
    $('.nav-tab').each(function () {
      const isActive = $(this).data('tab') === tabName;
      $(this).toggleClass('active', isActive);
      if (isActive) {
        activeLabel = $(this).find('span').text().trim() || $(this).text().trim();
      }
    });
    $('.tab-panel').each(function () {
      $(this).toggleClass('active', this.id === `tab-${tabName}`);
    });
    if (activeLabel) {
      $('#activePageTitle').text(activeLabel);
    }
    closeMobileSidebar();
  }

  function initNavigation() {
    $('.nav-tab').on('click', function () {
      switchTab($(this).data('tab'));
    });
    $('[data-goto]').on('click', function () {
      switchTab($(this).data('goto'));
    });
    $('#mobileMenuBtn').on('click', function () {
      $('#portalSidebar').toggleClass('open');
      $('#sidebarBackdrop').toggleClass('hidden');
    });
    $('#sidebarBackdrop').on('click', closeMobileSidebar);
  }

  // ---------- Auth & View Switching ----------
  function showPortalView() {
    document.getElementById('authView').classList.add('hidden');
    document.getElementById('portalView').classList.remove('hidden');

    const isAdmin = state.user?.role === 'admin';
    const fullName = state.user?.full_name || 'User';
    document.getElementById('currentUserName').textContent = fullName;
    const avatarEl = document.getElementById('userAvatarInitial');
    if (avatarEl) avatarEl.textContent = fullName.trim().charAt(0).toUpperCase() || 'U';
    const roleEl = document.getElementById('currentUserRole');
    roleEl.textContent = isAdmin ? 'Admin' : 'Student';
    roleEl.className = `badge ${isAdmin ? 'badge-under-review' : 'badge-approved'}`;

    document.getElementById('studentSwitcherWrap').classList.toggle('hidden', isAdmin);

    document.querySelectorAll('.nav-section-label.student-only').forEach((el) => {
      el.classList.toggle('hidden', isAdmin);
    });
    document.querySelectorAll('.nav-section-label.admin-only').forEach((el) => {
      el.classList.toggle('hidden', !isAdmin);
    });
    document.querySelectorAll('.nav-tab.student-only').forEach((el) => {
      el.classList.toggle('hidden', isAdmin);
    });
    document.querySelectorAll('.nav-tab.admin-only').forEach((el) => {
      el.classList.toggle('hidden', !isAdmin);
    });

    switchTab(isAdmin ? 'admin-overview' : 'dashboard');
  }

  function showAuthView() {
    document.getElementById('portalView').classList.add('hidden');
    document.getElementById('authView').classList.remove('hidden');
  }

  function handleLogout() {
    state.token = '';
    state.user = null;
    state.adminData = null;
    localStorage.removeItem(TOKEN_KEY);
    document.getElementById('loginForm').reset();
    document.getElementById('registerForm').reset();
    document.getElementById('showLoginTab').click();
    showAuthView();
  }

  function initAuth() {
    const loginTab = document.getElementById('showLoginTab');
    const regTab = document.getElementById('showRegisterTab');
    const loginForm = document.getElementById('loginForm');
    const regForm = document.getElementById('registerForm');

    loginTab.addEventListener('click', () => {
      loginTab.classList.add('active');
      regTab.classList.remove('active');
      loginForm.classList.remove('hidden');
      regForm.classList.add('hidden');
      clearAuthAlert();
    });

    regTab.addEventListener('click', () => {
      regTab.classList.add('active');
      loginTab.classList.remove('active');
      regForm.classList.remove('hidden');
      loginForm.classList.add('hidden');
      clearAuthAlert();
    });

    document.getElementById('fillStudentDemo').addEventListener('click', () => {
      document.getElementById('loginEmail').value = 'aarav.sharma@jyothyit.ac.in';
      document.getElementById('loginPassword').value = 'Student@123';
    });

    document.getElementById('fillAdminDemo').addEventListener('click', () => {
      document.getElementById('loginEmail').value = 'admin@jyothyit.ac.in';
      document.getElementById('loginPassword').value = 'Admin@123';
    });

    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthAlert();
      const email = document.getElementById('loginEmail').value.trim();
      const password = document.getElementById('loginPassword').value;
      try {
        const res = await api('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password })
        });
        state.token = res.token;
        state.user = res.user;
        localStorage.setItem(TOKEN_KEY, res.token);
        if (res.user.application_number) {
          state.activeAppNo = res.user.application_number;
        }
        showPortalView();
        await loadPortalData();
      } catch (err) {
        showAuthAlert(err.message, 'error');
      }
    });

    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearAuthAlert();
      const full_name = document.getElementById('regName').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const application_number = document.getElementById('regAppNo').value.trim();
      const password = document.getElementById('regPassword').value;
      const confirm = document.getElementById('regConfirm').value;

      if (password !== confirm) {
        return showAuthAlert('Passwords do not match.', 'error');
      }
      try {
        const res = await api('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ full_name, email, application_number, password })
        });
        state.token = res.token;
        state.user = res.user;
        localStorage.setItem(TOKEN_KEY, res.token);
        showPortalView();
        showToast('Account created and signed in!');
        await loadPortalData();
      } catch (err) {
        showAuthAlert(err.message, 'error');
      }
    });

    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  }

  // ---------- Data Loading & Rendering ----------
  async function loadPortalData() {
    try {
      const [dashRes, statusRes] = await Promise.all([api('/api/dashboard'), api('/api/status')]);
      state.databaseMode = dashRes.database;
      state.students = statusRes.admissions || [];
      state.payments = statusRes.payments || [];
      state.leaves = statusRes.leaves || [];

      if (!state.activeAppNo || !state.students.some((s) => s.application_number === state.activeAppNo)) {
        state.activeAppNo = state.user?.application_number || state.students[0]?.application_number || '';
      }

      renderDbBadge();
      renderStudentSwitcher();
      renderDashboard(dashRes.summary);
      renderFeeModule();
      renderLeaveModule();
      renderProfileModule();
      renderStatusTables();

      if (state.user?.role === 'admin') {
        await loadAdminOverview();
      }
    } catch (err) {
      showToast(err.message || 'Unable to connect to portal server.', 'error');
    }
  }

  function renderDbBadge() {
    const badge = document.getElementById('dbStatusBadge');
    const text = document.getElementById('dbStatusText');
    if (state.databaseMode === 'mysql') {
      badge.classList.remove('demo');
      text.textContent = 'MySQL Connected';
    } else if (state.databaseMode === 'local') {
      badge.classList.add('demo');
      text.textContent = 'Local Store Ready';
    } else {
      badge.classList.add('demo');
      text.textContent = 'Offline Mode';
    }
  }

  function renderStudentSwitcher() {
    const select = document.getElementById('globalStudentSelect');
    if (state.students.length === 0) {
      select.innerHTML = '<option value="">No Students Enrolled</option>';
      return;
    }
    select.innerHTML = state.students
      .map(
        (s) =>
          `<option value="${escapeHtml(s.application_number)}" ${
            s.application_number === state.activeAppNo ? 'selected' : ''
          }>${escapeHtml(s.student_name)} (${escapeHtml(s.application_number)})</option>`
      )
      .join('');
  }

  function renderDashboard(summary) {
    const student = getActiveStudent();
    const heading = document.getElementById('welcomeHeading');
    heading.textContent = student
      ? `Welcome back, ${student.student_name}`
      : 'Welcome to the Student Services Portal';

    if (student) {
      document.getElementById('dashAdmissionStatus').textContent = student.status;
      document.getElementById('dashAdmissionMeta').textContent = `${student.application_number} • ${student.course}`;
      document.getElementById('dashTotalFee').textContent = formatINR(student.total_fee);
      document.getElementById('dashPaidFee').textContent = `Paid: ${formatINR(student.amount_paid)}`;
      document.getElementById('dashPendingFee').textContent = formatINR(student.pending_fee);

      const studentPayments = state.payments.filter((p) => p.application_number === student.application_number);
      document.getElementById('dashPaymentCount').textContent = `${studentPayments.length} transaction(s)`;

      const studentLeaves = state.leaves.filter((l) => l.application_number === student.application_number);
      const pendingCount = studentLeaves.filter((l) => l.status === 'Pending').length;
      document.getElementById('dashLeaveStatus').textContent =
        pendingCount > 0 ? `${pendingCount} Pending` : studentLeaves[0]?.status || 'No Requests';
      document.getElementById('dashLeaveMeta').textContent = `${studentLeaves.length} total request(s)`;
    } else {
      document.getElementById('dashAdmissionStatus').textContent = summary.totalAdmissions;
      document.getElementById('dashAdmissionMeta').textContent = `${summary.approvedAdmissions} approved`;
      document.getElementById('dashTotalFee').textContent = formatINR(summary.totalFee);
      document.getElementById('dashPaidFee').textContent = `Paid: ${formatINR(summary.totalPaid)}`;
      document.getElementById('dashPendingFee').textContent = formatINR(summary.totalPending);
      document.getElementById('dashPaymentCount').textContent = `${summary.totalPaymentsCount} transactions`;
      document.getElementById('dashLeaveStatus').textContent = `${summary.pendingLeaves} Pending`;
      document.getElementById('dashLeaveMeta').textContent = `${summary.totalLeaves} total requests`;
    }

    const recentPayBox = document.getElementById('dashRecentPayments');
    const recentPayments = state.payments.slice(0, 4);
    recentPayBox.innerHTML =
      recentPayments.length === 0
        ? '<p class="muted-text">No fee transactions recorded yet.</p>'
        : recentPayments
            .map(
              (p) => `
          <div class="mini-item">
            <div>
              <strong>${escapeHtml(p.receipt_number)} — ${escapeHtml(p.student_name)}</strong>
              <span>${escapeHtml(p.payment_method)} • ${new Date(p.paid_at).toLocaleDateString()}</span>
            </div>
            <strong>${formatINR(p.amount)}</strong>
          </div>`
            )
            .join('');

    const recentLeaveBox = document.getElementById('dashRecentLeaves');
    const recentLeaves = state.leaves.slice(0, 4);
    recentLeaveBox.innerHTML =
      recentLeaves.length === 0
        ? '<p class="muted-text">No leave requests submitted yet.</p>'
        : recentLeaves
            .map(
              (l) => `
          <div class="mini-item">
            <div>
              <strong>${escapeHtml(l.leave_type)} — ${escapeHtml(l.student_name)}</strong>
              <span>${escapeHtml(l.start_date)} to ${escapeHtml(l.end_date)} (${l.total_days}d)</span>
            </div>
            ${statusBadge(l.status)}
          </div>`
            )
            .join('');
  }

  // ---------- 2. Admission Module & Dynamic Fields ----------
  function updateDynamicAdmissionFields() {
    const exam = document.getElementById('admExam').value;
    const course = document.getElementById('admCourse').value;

    const examBox = $('#dynamicExamFields');
    const examInputs = $('#examDynamicInputs');
    if (exam === '10+2 / HSC') {
      examInputs.html(`
        <div class="field-group">
          <label for="dynStream">10+2 Stream</label>
          <select id="dynStream" class="neu-input">
            <option value="Science (PCM)">Science (PCM)</option>
            <option value="Science (PCB)">Science (PCB)</option>
            <option value="Commerce">Commerce</option>
            <option value="Arts / Humanities">Arts / Humanities</option>
          </select>
        </div>
        <div class="field-group">
          <label for="dynBoard">Examination Board</label>
          <input id="dynBoard" type="text" class="neu-input" placeholder="e.g. CBSE, ICSE, State Board" />
        </div>`);
      examBox.removeClass('hidden').hide().slideDown(150);
    } else if (exam === 'Diploma' || exam === "Bachelor's Degree") {
      examInputs.html(`
        <div class="field-group">
          <label for="dynInstitution">Previous Institution / University</label>
          <input id="dynInstitution" type="text" class="neu-input" placeholder="University or Polytechnic name" />
        </div>
        <div class="field-group">
          <label for="dynPassingYear">Year of Passing</label>
          <input id="dynPassingYear" type="number" min="2010" max="2026" class="neu-input" placeholder="e.g. 2025" />
        </div>`);
      examBox.removeClass('hidden').hide().slideDown(150);
    } else {
      examBox.addClass('hidden').hide();
      examInputs.empty();
    }

    const courseBox = $('#dynamicCourseFields');
    const courseInputs = $('#courseDynamicInputs');
    if (course.startsWith('B.Tech') || course.startsWith('MCA')) {
      courseInputs.html(`
        <div class="field-group">
          <label for="dynLabTrack">Preferred Lab / Specialization Track</label>
          <select id="dynLabTrack" class="neu-input">
            <option value="AI & Systems">AI &amp; Systems</option>
            <option value="Cloud & Cybersecurity">Cloud &amp; Cybersecurity</option>
            <option value="Embedded & IoT">Embedded &amp; IoT</option>
          </select>
        </div>
        <div class="field-group">
          <label for="dynEntrance">Entrance Test Score (Optional)</label>
          <input id="dynEntrance" type="text" class="neu-input" placeholder="e.g. JEE / GATE / State CET" />
        </div>`);
      courseBox.removeClass('hidden').hide().slideDown(150);
    } else if (course) {
      courseInputs.html(`
        <div class="field-group full-span">
          <label for="dynElective">Preferred Elective Area</label>
          <input id="dynElective" type="text" class="neu-input" placeholder="e.g. Data Analytics, FinTech, Software Engineering" />
        </div>`);
      courseBox.removeClass('hidden').hide().slideDown(150);
    } else {
      courseBox.addClass('hidden').hide();
      courseInputs.empty();
    }
  }

  function collectExtraDetails() {
    const extra = {};
    const fields = [
      ['dynStream', 'stream'],
      ['dynBoard', 'board'],
      ['dynInstitution', 'institution'],
      ['dynPassingYear', 'passingYear'],
      ['dynLabTrack', 'labTrack'],
      ['dynEntrance', 'entranceScore'],
      ['dynElective', 'elective']
    ];
    fields.forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (el && el.value.trim()) extra[key] = el.value.trim();
    });
    return extra;
  }

  function renderAdmissionSummary(record) {
    const box = document.getElementById('admissionSummaryBox');
    box.className = 'summary-box neu-inset';
    box.innerHTML = `
      <div class="summary-row"><span>Reference Number</span><strong>${escapeHtml(record.application_number)}</strong></div>
      <div class="summary-row"><span>Student Name</span><strong>${escapeHtml(record.student_name)}</strong></div>
      <div class="summary-row"><span>Course</span><strong>${escapeHtml(record.course)}</strong></div>
      <div class="summary-row"><span>Study Mode</span><strong>${escapeHtml(record.study_mode)}</strong></div>
      <div class="summary-row"><span>Qualifying Exam</span><strong>${escapeHtml(record.qualifying_exam)} (${escapeHtml(record.score_value)})</strong></div>
      <div class="summary-row"><span>Total Course Fee</span><strong>${formatINR(record.total_fee)}</strong></div>
      <div class="summary-row"><span>Status</span><strong>${statusBadge(record.status)}</strong></div>
    `;
  }

  function initAdmissionForm() {
    document.getElementById('admExam').addEventListener('change', updateDynamicAdmissionFields);
    document.getElementById('admCourse').addEventListener('change', updateDynamicAdmissionFields);

    const form = document.getElementById('admissionForm');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        student_name: document.getElementById('admName').value.trim(),
        dob: document.getElementById('admDob').value,
        gender: document.getElementById('admGender').value,
        email: document.getElementById('admEmail').value.trim(),
        mobile: document.getElementById('admMobile').value.trim(),
        study_mode: document.getElementById('admMode').value,
        address: document.getElementById('admAddress').value.trim(),
        qualifying_exam: document.getElementById('admExam').value,
        score_value: document.getElementById('admScore').value.trim(),
        course: document.getElementById('admCourse').value,
        extra_details: collectExtraDetails()
      };

      if (payload.student_name.length < 2) return showToast('Please enter a valid student name.', 'error');
      if (!payload.dob) return showToast('Please select date of birth.', 'error');
      if (!payload.gender) return showToast('Please select gender.', 'error');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
        return showToast('Please enter a valid email address.', 'error');
      }
      if (!/^\d{10}$/.test(payload.mobile)) {
        return showToast('Please enter a valid 10-digit mobile number.', 'error');
      }
      if (!payload.study_mode || !payload.qualifying_exam || !payload.course) {
        return showToast('Please complete all academic and course selections.', 'error');
      }

      try {
        const res = await api('/api/admissions', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        state.activeAppNo = res.data.application_number;
        renderAdmissionSummary(res.data);
        form.reset();
        updateDynamicAdmissionFields();
        showToast(`Application submitted! Reference: ${res.data.application_number}`);
        await loadPortalData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // ---------- 3. Fee Payment Module ----------
  function updateRemainingFeePreview() {
    const student = getActiveStudent();
    const pending = Number(student?.pending_fee || 0);
    const amount = Number(document.getElementById('feePayAmount').value || 0);
    const remaining = Math.max(0, pending - (Number.isFinite(amount) && amount > 0 ? amount : 0));
    document.getElementById('feeRemainingPreview').textContent = formatINR(remaining);
  }

  function renderFeeModule() {
    const student = getActiveStudent();
    if (!student) return;
    document.getElementById('feeCourseName').textContent = student.course;
    document.getElementById('feeTotalAmount').textContent = formatINR(student.total_fee);
    document.getElementById('feePaidAmount').textContent = formatINR(student.amount_paid);
    document.getElementById('feePendingAmount').textContent = formatINR(student.pending_fee);

    const amountInput = document.getElementById('feePayAmount');
    amountInput.max = student.pending_fee;
    document.getElementById('feeSubmitBtn').disabled = Number(student.pending_fee) <= 0;
    updateRemainingFeePreview();
  }

  function renderFeeReceipt(receipt) {
    const box = document.getElementById('feeReceiptBox');
    box.className = 'summary-box neu-inset';
    box.innerHTML = `
      <div class="summary-row"><span>Receipt Number</span><strong>${escapeHtml(receipt.receipt_number)}</strong></div>
      <div class="summary-row"><span>Student</span><strong>${escapeHtml(receipt.student_name)} (${escapeHtml(receipt.application_number)})</strong></div>
      <div class="summary-row"><span>Course</span><strong>${escapeHtml(receipt.course)}</strong></div>
      <div class="summary-row"><span>Amount Paid</span><strong>${formatINR(receipt.amount)}</strong></div>
      <div class="summary-row"><span>Payment Method</span><strong>${escapeHtml(receipt.payment_method)}</strong></div>
      <div class="summary-row"><span>Remaining Fee</span><strong>${formatINR(receipt.remaining_fee)}</strong></div>
      <div class="summary-row"><span>Status</span><strong>${statusBadge(receipt.status)}</strong></div>
    `;
  }

  function initFeeForm() {
    document.getElementById('feePayAmount').addEventListener('input', updateRemainingFeePreview);
    document.getElementById('feePaymentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const student = getActiveStudent();
      if (!student) return showToast('No active student selected.', 'error');

      const amount = Number(document.getElementById('feePayAmount').value);
      const payment_method = document.getElementById('feePayMethod').value;

      if (!Number.isFinite(amount) || amount <= 0) {
        return showToast('Enter a valid payment amount greater than zero.', 'error');
      }
      if (amount > Number(student.pending_fee)) {
        return showToast('Payment amount cannot exceed pending fee.', 'error');
      }
      if (!payment_method) {
        return showToast('Please select a payment method.', 'error');
      }

      try {
        const res = await api('/api/fees/pay', {
          method: 'POST',
          body: JSON.stringify({
            application_number: student.application_number,
            amount,
            payment_method
          })
        });
        renderFeeReceipt(res.receipt);
        e.target.reset();
        showToast(`Payment successful! Receipt: ${res.receipt.receipt_number}`);
        await loadPortalData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // ---------- 4. Leave Application Module ----------
  function updateLeaveDuration() {
    const start = document.getElementById('leaveStart').value;
    const end = document.getElementById('leaveEnd').value;
    const preview = document.getElementById('leaveDurationPreview');
    if (!start || !end) {
      preview.value = '0 day(s)';
      return;
    }
    const diff = Math.floor((new Date(end) - new Date(start)) / (1000 * 60 * 60 * 24)) + 1;
    preview.value = diff >= 1 ? `${diff} day(s)` : 'Invalid range (End < Start)';
  }

  function renderLeaveModule() {
    const student = getActiveStudent();
    if (!student) return;
    document.getElementById('leaveStudentName').value = student.student_name;
    document.getElementById('leaveAppNo').value = student.application_number;
  }

  function renderLeaveConfirmation(leave) {
    const box = document.getElementById('leaveConfirmationBox');
    box.className = 'summary-box neu-inset';
    box.innerHTML = `
      <div class="summary-row"><span>Leave ID</span><strong>${escapeHtml(leave.leave_id)}</strong></div>
      <div class="summary-row"><span>Student</span><strong>${escapeHtml(leave.student_name)}</strong></div>
      <div class="summary-row"><span>Leave Type</span><strong>${escapeHtml(leave.leave_type)}</strong></div>
      <div class="summary-row"><span>Dates</span><strong>${escapeHtml(leave.start_date)} to ${escapeHtml(leave.end_date)} (${leave.total_days}d)</strong></div>
      <div class="summary-row"><span>Reason</span><strong>${escapeHtml(leave.reason)}</strong></div>
      <div class="summary-row"><span>Status</span><strong>${statusBadge(leave.status)}</strong></div>
    `;
  }

  function initLeaveForm() {
    document.getElementById('leaveStart').addEventListener('change', updateLeaveDuration);
    document.getElementById('leaveEnd').addEventListener('change', updateLeaveDuration);

    document.getElementById('leaveForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const student = getActiveStudent();
      if (!student) return showToast('No active student selected.', 'error');

      const leave_type = document.getElementById('leaveType').value;
      const start_date = document.getElementById('leaveStart').value;
      const end_date = document.getElementById('leaveEnd').value;
      const reason = document.getElementById('leaveReason').value.trim();

      if (!leave_type || !start_date || !end_date) {
        return showToast('Please fill all mandatory leave fields.', 'error');
      }
      if (new Date(end_date) < new Date(start_date)) {
        return showToast('End date cannot be earlier than start date.', 'error');
      }
      if (reason.length < 5) {
        return showToast('Please enter a clear reason (at least 5 characters).', 'error');
      }

      try {
        const res = await api('/api/leaves', {
          method: 'POST',
          body: JSON.stringify({
            application_number: student.application_number,
            leave_type,
            start_date,
            end_date,
            reason
          })
        });
        renderLeaveConfirmation(res.data);
        e.target.reset();
        renderLeaveModule();
        updateLeaveDuration();
        showToast(`Leave request submitted! ID: ${res.data.leave_id}`);
        await loadPortalData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // ---------- 5. Student Profile Module ----------
  function formatMetadataKey(key) {
    return String(key)
      .replace(/([A-Z])/g, ' $1')
      .replace(/[_-]+/g, ' ')
      .replace(/^\w/, (c) => c.toUpperCase())
      .trim();
  }

  function renderProfileModule() {
    const student = getActiveStudent();
    if (!student) return;

    document.getElementById('profAppNo').textContent = student.application_number;
    document.getElementById('profName').textContent = student.student_name;
    document.getElementById('profDob').textContent = student.dob;
    document.getElementById('profGender').textContent = student.gender;
    document.getElementById('profCourse').textContent = student.course;
    document.getElementById('profExam').textContent = student.qualifying_exam;
    document.getElementById('profScore').textContent = student.score_value;
    document.getElementById('profStatus').innerHTML = statusBadge(student.status);

    document.getElementById('profEmail').value = student.email || '';
    document.getElementById('profMobile').value = student.mobile || '';
    document.getElementById('profEmergency').value = student.emergency_contact || '';
    document.getElementById('profMode').value = student.study_mode || 'Offline';
    document.getElementById('profAddress').value = student.address || '';

    const extraBox = document.getElementById('profExtraBox');
    const entries = Object.entries(student.extra_details || {});
    if (entries.length === 0) {
      extraBox.className = 'summary-empty neu-inset';
      extraBox.innerHTML = '<p>No additional academic metadata recorded.</p>';
    } else {
      extraBox.className = 'summary-box neu-inset';
      extraBox.innerHTML = entries
        .map(
          ([k, v]) =>
            `<div class="summary-row"><span>${escapeHtml(formatMetadataKey(k))}</span><strong>${escapeHtml(v)}</strong></div>`
        )
        .join('');
    }
  }

  function initProfileForm() {
    document.getElementById('profileUpdateForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const student = getActiveStudent();
      if (!student) return showToast('No active student selected.', 'error');

      const payload = {
        email: document.getElementById('profEmail').value.trim(),
        mobile: document.getElementById('profMobile').value.trim(),
        emergency_contact: document.getElementById('profEmergency').value.trim(),
        study_mode: document.getElementById('profMode').value,
        address: document.getElementById('profAddress').value.trim()
      };

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) {
        return showToast('Please enter a valid email address.', 'error');
      }
      if (!/^\d{10}$/.test(payload.mobile)) {
        return showToast('Please enter a valid 10-digit mobile number.', 'error');
      }

      try {
        await api(`/api/profile/${encodeURIComponent(student.application_number)}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        showToast('Student profile updated successfully.');
        await loadPortalData();
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  }

  // ---------- 6. Status Tables & Modals ----------
  function openModal(title, htmlContent) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = htmlContent;
    document.getElementById('detailModal').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('detailModal').classList.add('hidden');
  }

  function renderStatusTables() {
    const admBody = document.getElementById('statusAdmissionsBody');
    admBody.innerHTML = state.students
      .map(
        (a) => `
      <tr>
        <td><strong>${escapeHtml(a.application_number)}</strong></td>
        <td>${escapeHtml(a.student_name)}</td>
        <td>${escapeHtml(a.course)}</td>
        <td>${escapeHtml(a.study_mode)}</td>
        <td>${statusBadge(a.status)}</td>
        <td>
          <div class="table-actions">
            <button class="neu-btn mini-btn" data-view-adm="${escapeHtml(a.application_number)}" type="button">View Details</button>
          </div>
        </td>
      </tr>`
      )
      .join('');

    const payBody = document.getElementById('statusPaymentsBody');
    payBody.innerHTML = state.payments
      .map(
        (p) => `
      <tr>
        <td><strong>${escapeHtml(p.receipt_number)}</strong></td>
        <td>${escapeHtml(p.student_name)}</td>
        <td>${formatINR(p.amount)}</td>
        <td>${escapeHtml(p.payment_method)}</td>
        <td>${formatINR(p.remaining_fee)}</td>
        <td>${statusBadge(p.status)}</td>
        <td>
          <button class="neu-btn mini-btn" data-view-rcp="${escapeHtml(p.receipt_number)}" type="button">View Receipt</button>
        </td>
      </tr>`
      )
      .join('');

    const leaveBody = document.getElementById('statusLeavesBody');
    leaveBody.innerHTML = state.leaves
      .map(
        (l) => `
      <tr>
        <td><strong>${escapeHtml(l.leave_id)}</strong></td>
        <td>${escapeHtml(l.student_name)}</td>
        <td>${escapeHtml(l.leave_type)}</td>
        <td class="nowrap-cell">${escapeHtml(l.start_date)} → ${escapeHtml(l.end_date)}</td>
        <td>${l.total_days}</td>
        <td>${statusBadge(l.status)}</td>
        <td>
          <div class="table-actions">
            <button class="neu-btn mini-btn" data-view-lve="${escapeHtml(l.leave_id)}" type="button">View Record</button>
            ${
              l.status === 'Pending'
                ? `<button class="neu-btn mini-btn" data-delete-lve="${escapeHtml(l.leave_id)}" type="button">Withdraw</button>`
                : ''
            }
          </div>
        </td>
      </tr>`
      )
      .join('');
  }

  function initStatusActions() {
    document.getElementById('tab-status').addEventListener('click', (e) => {
      const admBtn = e.target.closest('[data-view-adm]');
      if (admBtn) {
        const a = state.students.find((x) => x.application_number === admBtn.dataset.viewAdm);
        if (!a) return;
        openModal(
          `Admission Record — ${a.application_number}`,
          `
          <div class="summary-row"><span>Student Name</span><strong>${escapeHtml(a.student_name)}</strong></div>
          <div class="summary-row"><span>Date of Birth</span><strong>${escapeHtml(a.dob)}</strong></div>
          <div class="summary-row"><span>Gender</span><strong>${escapeHtml(a.gender)}</strong></div>
          <div class="summary-row"><span>Email / Mobile</span><strong>${escapeHtml(a.email)} / ${escapeHtml(a.mobile)}</strong></div>
          <div class="summary-row"><span>Address</span><strong>${escapeHtml(a.address)}</strong></div>
          <div class="summary-row"><span>Course</span><strong>${escapeHtml(a.course)} (${escapeHtml(a.study_mode)})</strong></div>
          <div class="summary-row"><span>Qualifying Exam</span><strong>${escapeHtml(a.qualifying_exam)} (${escapeHtml(a.score_value)})</strong></div>
          <div class="summary-row"><span>Fee Summary</span><strong>Paid ${formatINR(a.amount_paid)} / ${formatINR(a.total_fee)}</strong></div>
          <div class="summary-row"><span>Status</span><strong>${statusBadge(a.status)}</strong></div>
        `
        );
        return;
      }

      const rcpBtn = e.target.closest('[data-view-rcp]');
      if (rcpBtn) {
        const p = state.payments.find((x) => x.receipt_number === rcpBtn.dataset.viewRcp);
        if (!p) return;
        openModal(
          `Official Fee Receipt — ${p.receipt_number}`,
          `
          <div class="summary-row"><span>Receipt Number</span><strong>${escapeHtml(p.receipt_number)}</strong></div>
          <div class="summary-row"><span>Application No.</span><strong>${escapeHtml(p.application_number)}</strong></div>
          <div class="summary-row"><span>Student Name</span><strong>${escapeHtml(p.student_name)}</strong></div>
          <div class="summary-row"><span>Course</span><strong>${escapeHtml(p.course)}</strong></div>
          <div class="summary-row"><span>Amount Paid</span><strong>${formatINR(p.amount)}</strong></div>
          <div class="summary-row"><span>Payment Method</span><strong>${escapeHtml(p.payment_method)}</strong></div>
          <div class="summary-row"><span>Remaining Balance</span><strong>${formatINR(p.remaining_fee)}</strong></div>
          <div class="summary-row"><span>Payment Date</span><strong>${new Date(p.paid_at).toLocaleString()}</strong></div>
          <div class="summary-row"><span>Status</span><strong>${statusBadge(p.status)}</strong></div>
        `
        );
        return;
      }

      const lveBtn = e.target.closest('[data-view-lve]');
      if (lveBtn) {
        const l = state.leaves.find((x) => x.leave_id === lveBtn.dataset.viewLve);
        if (!l) return;
        openModal(
          `Leave Application — ${l.leave_id}`,
          `
          <div class="summary-row"><span>Leave ID</span><strong>${escapeHtml(l.leave_id)}</strong></div>
          <div class="summary-row"><span>Student</span><strong>${escapeHtml(l.student_name)} (${escapeHtml(l.application_number)})</strong></div>
          <div class="summary-row"><span>Course</span><strong>${escapeHtml(l.course)}</strong></div>
          <div class="summary-row"><span>Leave Type</span><strong>${escapeHtml(l.leave_type)}</strong></div>
          <div class="summary-row"><span>Period</span><strong>${escapeHtml(l.start_date)} to ${escapeHtml(l.end_date)} (${l.total_days} days)</strong></div>
          <div class="summary-row"><span>Reason</span><strong>${escapeHtml(l.reason)}</strong></div>
          <div class="summary-row"><span>Status</span><strong>${statusBadge(l.status)}</strong></div>
        `
        );
        return;
      }

      const delLveBtn = e.target.closest('[data-delete-lve]');
      if (delLveBtn) {
        const leaveId = delLveBtn.dataset.deleteLve;
        api(`/api/leaves/${encodeURIComponent(leaveId)}`, { method: 'DELETE' })
          .then((res) => {
            showToast(res.message);
            return loadPortalData();
          })
          .catch((err) => showToast(err.message, 'error'));
      }
    });

    document.getElementById('closeModalBtn').addEventListener('click', closeModal);
    document.getElementById('closeModalFooterBtn').addEventListener('click', closeModal);
    document.getElementById('printModalBtn').addEventListener('click', () => window.print());
    document.getElementById('detailModal').addEventListener('click', (e) => {
      if (e.target.id === 'detailModal') closeModal();
    });
  }

  // ---------- 7. Admin Panel Module ----------
  async function loadAdminOverview() {
    try {
      const res = await api('/api/admin/overview');
      state.adminData = res;
      renderAdminPanel(res);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  function renderAdminPanel(data) {
    const m = data.metrics;
    document.getElementById('admMetricStudents').textContent = m.totalStudents;
    document.getElementById('admMetricPendingAdm').textContent = `${m.pendingAdmissions} pending review`;
    document.getElementById('admMetricCollected').textContent = formatINR(m.totalCollected);
    document.getElementById('admMetricPendingFee').textContent = `Pending: ${formatINR(m.totalPendingFee)}`;
    document.getElementById('admMetricPendingLeaves').textContent = m.pendingLeaves;
    document.getElementById('admMetricUsers').textContent = m.totalUsers;

    const pendingAdmList = (data.admissions || []).filter(
      (a) => a.status === 'Under Review' || a.status === 'Pending'
    );
    document.getElementById('adminQueueAdmissions').innerHTML =
      pendingAdmList.length === 0
        ? '<p class="muted-text">All admission applications have been reviewed.</p>'
        : pendingAdmList
            .slice(0, 4)
            .map(
              (a) => `
          <div class="mini-item">
            <div>
              <strong>${escapeHtml(a.student_name)} (${escapeHtml(a.application_number)})</strong>
              <span>${escapeHtml(a.course)} • Score: ${escapeHtml(a.score_value)}</span>
            </div>
            ${statusBadge(a.status)}
          </div>`
            )
            .join('');

    const pendingLeaveList = (data.leaves || []).filter((l) => l.status === 'Pending');
    document.getElementById('adminQueueLeaves').innerHTML =
      pendingLeaveList.length === 0
        ? '<p class="muted-text">No pending leave requests awaiting approval.</p>'
        : pendingLeaveList
            .slice(0, 4)
            .map(
              (l) => `
          <div class="mini-item">
            <div>
              <strong>${escapeHtml(l.student_name)} — ${escapeHtml(l.leave_type)}</strong>
              <span>${escapeHtml(l.start_date)} to ${escapeHtml(l.end_date)} (${l.total_days}d)</span>
            </div>
            ${statusBadge(l.status)}
          </div>`
            )
            .join('');

    document.getElementById('adminAdmissionsBody').innerHTML = (data.admissions || [])
      .map(
        (a) => `
      <tr>
        <td><strong>${escapeHtml(a.application_number)}</strong></td>
        <td>${escapeHtml(a.student_name)}</td>
        <td>${escapeHtml(a.course)}</td>
        <td>${escapeHtml(a.score_value)}</td>
        <td>${statusBadge(a.status)}</td>
        <td>
          <div class="table-actions">
            <button class="neu-btn mini-btn" data-admin-view-adm="${escapeHtml(a.application_number)}" type="button">Details</button>
            <button class="neu-btn mini-btn" data-adm-status="Approved" data-app-no="${escapeHtml(a.application_number)}" type="button">Approve</button>
            <button class="neu-btn mini-btn" data-adm-status="Rejected" data-app-no="${escapeHtml(a.application_number)}" type="button">Reject</button>
            <button class="neu-btn mini-btn" data-adm-delete="${escapeHtml(a.application_number)}" type="button">Delete</button>
          </div>
        </td>
      </tr>`
      )
      .join('');

    document.getElementById('adminLeavesBody').innerHTML = (data.leaves || [])
      .map(
        (l) => `
      <tr>
        <td><strong>${escapeHtml(l.leave_id)}</strong></td>
        <td>${escapeHtml(l.student_name)}</td>
        <td>${escapeHtml(l.leave_type)}</td>
        <td class="nowrap-cell">${escapeHtml(l.start_date)} → ${escapeHtml(l.end_date)}</td>
        <td>${escapeHtml(l.reason)}</td>
        <td>${statusBadge(l.status)}</td>
        <td>
          <div class="table-actions">
            <button class="neu-btn mini-btn" data-leave-status="Approved" data-leave-id="${escapeHtml(l.leave_id)}" type="button">Approve</button>
            <button class="neu-btn mini-btn" data-leave-status="Rejected" data-leave-id="${escapeHtml(l.leave_id)}" type="button">Reject</button>
          </div>
        </td>
      </tr>`
      )
      .join('');

    document.getElementById('adminFeeLedgerBody').innerHTML = (data.admissions || [])
      .map(
        (a) => `
      <tr>
        <td><strong>${escapeHtml(a.application_number)}</strong></td>
        <td>${escapeHtml(a.student_name)}</td>
        <td>${escapeHtml(a.course)}</td>
        <td>${formatINR(a.total_fee)}</td>
        <td>${formatINR(a.amount_paid)}</td>
        <td><strong>${formatINR(a.pending_fee)}</strong></td>
      </tr>`
      )
      .join('');

    document.getElementById('adminPaymentsBody').innerHTML = (data.payments || [])
      .map(
        (p) => `
      <tr>
        <td><strong>${escapeHtml(p.receipt_number)}</strong></td>
        <td>${escapeHtml(p.student_name)}</td>
        <td>${formatINR(p.amount)}</td>
        <td>${escapeHtml(p.payment_method)}</td>
        <td>${formatINR(p.remaining_fee)}</td>
        <td>${statusBadge(p.status)}</td>
        <td>
          <button class="neu-btn mini-btn" data-admin-view-rcp="${escapeHtml(p.receipt_number)}" type="button">View Receipt</button>
        </td>
      </tr>`
      )
      .join('');

    document.getElementById('adminUsersBody').innerHTML = (data.users || [])
      .map(
        (u) => `
      <tr>
        <td><strong>${escapeHtml(u.full_name)}</strong></td>
        <td>${escapeHtml(u.email)}</td>
        <td>${escapeHtml(u.application_number || '—')}</td>
        <td>${statusBadge(u.role === 'admin' ? 'Under Review' : 'Approved').replace(
          u.role === 'admin' ? 'Under Review' : 'Approved',
          u.role.toUpperCase()
        )}</td>
        <td>
          <button class="neu-btn mini-btn" data-toggle-role="${u.role === 'admin' ? 'student' : 'admin'}" data-user-id="${u.id}" type="button">
            ${u.role === 'admin' ? 'Set Student' : 'Make Admin'}
          </button>
        </td>
      </tr>`
      )
      .join('');
  }

  function initAdminActions() {
    document.querySelector('.portal-main').addEventListener('click', async (e) => {
      const viewAdm = e.target.closest('[data-admin-view-adm]');
      if (viewAdm) {
        const a = (state.adminData?.admissions || []).find(
          (x) => x.application_number === viewAdm.dataset.adminViewAdm
        );
        if (!a) return;
        openModal(
          `Admission Record — ${a.application_number}`,
          `
          <div class="summary-row"><span>Student Name</span><strong>${escapeHtml(a.student_name)}</strong></div>
          <div class="summary-row"><span>Email / Mobile</span><strong>${escapeHtml(a.email)} / ${escapeHtml(a.mobile)}</strong></div>
          <div class="summary-row"><span>Course</span><strong>${escapeHtml(a.course)} (${escapeHtml(a.study_mode)})</strong></div>
          <div class="summary-row"><span>Qualifying Exam</span><strong>${escapeHtml(a.qualifying_exam)} (${escapeHtml(a.score_value)})</strong></div>
          <div class="summary-row"><span>Address</span><strong>${escapeHtml(a.address)}</strong></div>
          <div class="summary-row"><span>Status</span><strong>${statusBadge(a.status)}</strong></div>
        `
        );
        return;
      }

      const viewRcp = e.target.closest('[data-admin-view-rcp]');
      if (viewRcp) {
        const p = (state.adminData?.payments || []).find(
          (x) => x.receipt_number === viewRcp.dataset.adminViewRcp
        );
        if (!p) return;
        openModal(
          `Official Fee Receipt — ${p.receipt_number}`,
          `
          <div class="summary-row"><span>Receipt Number</span><strong>${escapeHtml(p.receipt_number)}</strong></div>
          <div class="summary-row"><span>Student</span><strong>${escapeHtml(p.student_name)} (${escapeHtml(p.application_number)})</strong></div>
          <div class="summary-row"><span>Course</span><strong>${escapeHtml(p.course)}</strong></div>
          <div class="summary-row"><span>Amount Paid</span><strong>${formatINR(p.amount)}</strong></div>
          <div class="summary-row"><span>Payment Method</span><strong>${escapeHtml(p.payment_method)}</strong></div>
          <div class="summary-row"><span>Remaining Balance</span><strong>${formatINR(p.remaining_fee)}</strong></div>
          <div class="summary-row"><span>Status</span><strong>${statusBadge(p.status)}</strong></div>
        `
        );
        return;
      }

      const admBtn = e.target.closest('[data-adm-status]');
      if (admBtn) {
        try {
          const res = await api(`/api/admissions/${encodeURIComponent(admBtn.dataset.appNo)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: admBtn.dataset.admStatus })
          });
          showToast(res.message);
          await loadPortalData();
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }

      const admDelBtn = e.target.closest('[data-adm-delete]');
      if (admDelBtn) {
        try {
          const res = await api(`/api/admissions/${encodeURIComponent(admDelBtn.dataset.admDelete)}`, {
            method: 'DELETE'
          });
          showToast(res.message);
          await loadPortalData();
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }

      const leaveBtn = e.target.closest('[data-leave-status]');
      if (leaveBtn) {
        try {
          const res = await api(`/api/leaves/${encodeURIComponent(leaveBtn.dataset.leaveId)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: leaveBtn.dataset.leaveStatus })
          });
          showToast(res.message);
          await loadPortalData();
        } catch (err) {
          showToast(err.message, 'error');
        }
        return;
      }

      const roleBtn = e.target.closest('[data-toggle-role]');
      if (roleBtn) {
        try {
          const res = await api(`/api/admin/users/${encodeURIComponent(roleBtn.dataset.userId)}/role`, {
            method: 'PATCH',
            body: JSON.stringify({ role: roleBtn.dataset.toggleRole })
          });
          showToast(res.message);
          await loadAdminOverview();
        } catch (err) {
          showToast(err.message, 'error');
        }
      }
    });
  }

  // ---------- Bootstrap ----------
  document.addEventListener('DOMContentLoaded', async () => {
    initAuth();
    initNavigation();
    initAdmissionForm();
    initFeeForm();
    initLeaveForm();
    initProfileForm();
    initStatusActions();
    initAdminActions();

    document.getElementById('globalStudentSelect').addEventListener('change', (e) => {
      state.activeAppNo = e.target.value;
      renderDashboard({});
      renderFeeModule();
      renderLeaveModule();
      renderProfileModule();
    });

    if (state.token) {
      try {
        const res = await api('/api/auth/me');
        state.user = res.user;
        showPortalView();
        await loadPortalData();
        return;
      } catch {
        handleLogout();
      }
    } else {
      showAuthView();
    }
  });
})();
