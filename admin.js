const calendarGrid = document.getElementById("calendarGrid");
const monthTitle = document.getElementById("monthTitle");
const todayCount = document.getElementById("todayCount");
const monthCount = document.getElementById("monthCount");
const pendingCount = document.getElementById("pendingCount");
const pendingPill = document.getElementById("pendingPill");
const vipCount = document.getElementById("vipCount");
const registrationRequests = document.getElementById("registrationRequests");
const vipList = document.getElementById("vipList");
const modal = document.getElementById("dayModal");
const modalDate = document.getElementById("modalDate");
const modalSubtitle = document.getElementById("modalSubtitle");
const dayAppointments = document.getElementById("dayAppointments");
const closeModal = document.getElementById("closeModal");
const editScheduleBtn = document.getElementById("editScheduleBtn");
const scheduleModal = document.getElementById("scheduleModal");
const scheduleModalDate = document.getElementById("scheduleModalDate");
const scheduleHoursGrid = document.getElementById("scheduleHoursGrid");
const closeScheduleModal = document.getElementById("closeScheduleModal");
const saveScheduleBtn = document.getElementById("saveScheduleBtn");
const dayOffToggle = document.getElementById("dayOffToggle");
const scheduleEditorNote = document.getElementById("scheduleEditorNote");
const vipModal = document.getElementById("vipModal");
const vipModalTitle = document.getElementById("vipModalTitle");
const vipForm = document.getElementById("vipForm");
const vipEditId = document.getElementById("vipEditId");
const vipClient = document.getElementById("vipClient");
const vipDay = document.getElementById("vipDay");
const vipTime = document.getElementById("vipTime");
const vipFrequency = document.getElementById("vipFrequency");
const openVipForm = document.getElementById("openVipForm");
const closeVipModal = document.getElementById("closeVipModal");
const prevMonth = document.getElementById("prevMonth");
const nextMonth = document.getElementById("nextMonth");
const logoutBtn = document.getElementById("logoutBtn");
const toast = document.getElementById("toast");

// About management (admin) elements
const manageAboutBtn = document.getElementById("manageAboutBtn");
const aboutModal = document.getElementById("aboutModal");
const aboutForm = document.getElementById("aboutForm");
const closeAboutModal = document.getElementById("closeAboutModal");
const addAboutPostBtn = document.getElementById("addAboutPostBtn");
const aboutPostForm = document.getElementById("aboutPostForm");
const aboutPostEditId = document.getElementById("aboutPostEditId");
const aboutPostType = document.getElementById("aboutPostType");
const aboutPostUrl = document.getElementById("aboutPostUrl");
const aboutPostText = document.getElementById("aboutPostText");
const saveAboutPostBtn = document.getElementById("saveAboutPostBtn");
const cancelAboutPostBtn = document.getElementById("cancelAboutPostBtn");
const aboutPostsContainer = document.getElementById("aboutPosts");
let visibleMonth = new Date();
visibleMonth.setDate(1);
let activeDateKey = "";
let cachedVipSchedules = [];
let cachedVipExceptions = [];
let scheduleDraft = new Set();
let scheduleDayClosed = false;

function requireBarber() {
  const currentUser = JSON.parse(localStorage.getItem("currentUser") || "{}");
  if (currentUser.role !== "barber") {
    window.location.href = "loguin.html";
    return false;
  }
  return true;
}

/* About (page + posts) persistence in localStorage for quick admin edits */
function _aboutStorageKey() {
  return "jmbarber_about_items";
}

function loadAboutPosts() {
  try {
    const raw = localStorage.getItem(_aboutStorageKey()) || "[]";
    return JSON.parse(raw);
  } catch (e) {
    console.error(e);
    return [];
  }
}

function saveAboutPosts(posts) {
  localStorage.setItem(_aboutStorageKey(), JSON.stringify(posts));
}

function renderAboutPosts() {
  const posts = loadAboutPosts();
  if (!aboutPostsContainer) return;
  if (posts.length === 0) {
    aboutPostsContainer.innerHTML = `<div class="empty">No hay publicaciones.</div>`;
    return;
  }
  aboutPostsContainer.innerHTML = posts.map((post) => {
    let preview = "";
    if (post.type === "image") preview = `<img src="${post.content}" alt="" style="max-width:200px;border-radius:6px;display:block;margin-bottom:8px">`;
    if (post.type === "video") preview = `<div style="background:#000;padding:8px;border-radius:6px;color:#fff;max-width:320px">Video: <a href="${post.content}" target="_blank" style="color:#f2c177">Abrir</a></div>`;
    if (post.type === "text") preview = `<div class="muted" style="white-space:pre-wrap">${post.content}</div>`;
    return `
      <div class="request-item" data-id="${post.id}">
        <div>
          <strong>${post.type.toUpperCase()}</strong>
          <div class="muted small">${new Date(post.created_at).toLocaleString()}</div>
          <div style="margin-top:8px">${preview}</div>
        </div>
        <div class="request-actions">
          <button class="btn" data-action="edit" data-id="${post.id}">Editar</button>
          <button class="btn danger" data-action="delete" data-id="${post.id}">Eliminar</button>
        </div>
      </div>`;
  }).join("");

  // attach handlers
  aboutPostsContainer.querySelectorAll('[data-action="edit"]').forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const id = e.currentTarget.dataset.id;
      openPostEditor(id);
    });
  });
  aboutPostsContainer.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener("click", async (e) => {
      const id = e.currentTarget.dataset.id;
      const posts = loadAboutPosts().filter((p) => String(p.id) !== String(id));
      saveAboutPosts(posts);
      renderAboutPosts();
      showToast("Publicación eliminada.");
    });
  });
}

function openAboutModal() {
  if (!aboutModal) return;
  aboutModal.classList.remove("hidden");
  renderAboutPosts();
}

function closeAboutModalFn() {
  if (!aboutModal) return;
  aboutModal.classList.add("hidden");
  aboutPostForm?.classList.add("hidden");
}

function openPostEditor(editId = null) {
  if (!aboutPostForm) return;
  aboutPostForm.classList.remove("hidden");
  if (!editId) {
    aboutPostEditId.value = "";
    aboutPostType.value = "image";
    aboutPostUrl.value = "";
    aboutPostText.value = "";
    return;
  }
  const posts = loadAboutPosts();
  const post = posts.find((p) => String(p.id) === String(editId));
  if (!post) return;
  aboutPostEditId.value = post.id;
  aboutPostType.value = post.type;
  if (post.type === "text") {
    aboutPostText.value = post.content;
    aboutPostUrl.value = "";
  } else {
    aboutPostUrl.value = post.content;
    aboutPostText.value = "";
  }
}

function cancelPostEditor() {
  if (!aboutPostForm) return;
  aboutPostForm.classList.add("hidden");
  aboutPostEditId.value = "";
}

function savePostFromForm() {
  const type = aboutPostType.value;
  const url = aboutPostUrl.value && aboutPostUrl.value.trim();
  const text = aboutPostText.value && aboutPostText.value.trim();

  if (type !== "text" && !url) {
    showToast("Proporciona una URL válida para imagen o video.");
    return;
  }

  if (type === "text" && !text) {
    showToast("Escribe el texto de la publicación.");
    return;
  }

  const posts = loadAboutPosts();
  const editId = aboutPostEditId.value;
  if (editId) {
    const idx = posts.findIndex((p) => String(p.id) === String(editId));
    if (idx !== -1) {
      posts[idx].type = type;
      posts[idx].content = type === "text" ? text : url;
      posts[idx].updated_at = new Date().toISOString();
    }
    saveAboutPosts(posts);
    renderAboutPosts();
    cancelPostEditor();
    showToast("Publicación actualizada.");
    return;
  }

  const newPost = {
    id: Date.now(),
    type,
    content: type === "text" ? text : url,
    created_at: new Date().toISOString()
  };
  posts.unshift(newPost);
  saveAboutPosts(posts);
  renderAboutPosts();
  cancelPostEditor();
  showToast("Publicación agregada.");
}

function loadAboutPageData() {
  try {
    const raw = localStorage.getItem("jmbarber_about_page") || "{}";
    const data = JSON.parse(raw);
    if (!aboutForm) return;
    ['aboutHeroTitle','aboutHeroText','aboutHeroImage','aboutStoryTitle','aboutStoryText','aboutPromoTitle','aboutPromoText','aboutGallery1','aboutGallery2','aboutGallery3'].forEach((id) => {
      const el = document.getElementById(id);
      if (el && data[id] !== undefined) el.value = data[id];
    });
  } catch (e) {
    console.error(e);
  }
}

function saveAboutPageData() {
  if (!aboutForm) return;
  const data = {};
  ['aboutHeroTitle','aboutHeroText','aboutHeroImage','aboutStoryTitle','aboutStoryText','aboutPromoTitle','aboutPromoText','aboutGallery1','aboutGallery2','aboutGallery3'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) data[id] = el.value;
  });
  localStorage.setItem('jmbarber_about_page', JSON.stringify(data));
  showToast('Contenido de Sobre MI guardado.');
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("hidden");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.add("hidden"), 2600);
}

async function loadAppointmentsBetween(startKey, endKey) {
  const { data, error } = await db
    .from("appointments")
    .select("*")
    .gte("date", startKey)
    .lte("date", endKey)
    .order("date", { ascending: true })
    .order("time", { ascending: true });

  if (error) throw error;
  return data;
}

async function loadUsers() {
  const { data, error } = await db
    .from("client_users")
    .select("*")
    .order("created_at", { ascending: true });

  if (error) throw error;
  return data;
}

async function refreshVipCache() {
  const data = await loadVipData();
  cachedVipSchedules = data.vipSchedules;
  cachedVipExceptions = data.vipExceptions;
  return data;
}

async function updateMetrics(monthAppointments) {
  const todayKey = toDateKey(new Date());
  const users = await loadUsers();
  const pendingUsers = users.filter((user) => user.status === "pending");

  todayCount.textContent = monthAppointments.filter((appointment) => appointment.date === todayKey).length;
  monthCount.textContent = monthAppointments.length;
  pendingCount.textContent = pendingUsers.length;
  pendingPill.textContent = `${pendingUsers.length} pendiente${pendingUsers.length === 1 ? "" : "s"}`;
  vipCount.textContent = cachedVipSchedules.length;
}

async function renderRegistrationRequests() {
  let users = [];

  try {
    users = await loadUsers();
  } catch (error) {
    registrationRequests.innerHTML = `<div class="empty">No se pudieron cargar los registros.</div>`;
    console.error(error);
    return;
  }

  const pendingUsers = users.filter((user) => user.status === "pending");
  registrationRequests.innerHTML = "";

  if (pendingUsers.length === 0) {
    registrationRequests.innerHTML = `<div class="empty">No hay registros pendientes por revisar.</div>`;
    return;
  }

  pendingUsers.forEach((user) => {
    const item = document.createElement("div");
    item.className = "request-item";
    item.innerHTML = `
      <div>
        <strong>${user.name}</strong>
        <div class="muted small">${user.phone}</div>
      </div>
      <div class="request-actions">
        <button class="btn" type="button" data-action="approve">Aprobar</button>
        <button class="btn danger" type="button" data-action="reject">Rechazar</button>
      </div>
    `;

    item.querySelector('[data-action="approve"]').addEventListener("click", () => updateUserStatus(user.id, "approved"));
    item.querySelector('[data-action="reject"]').addEventListener("click", () => updateUserStatus(user.id, "rejected"));
    registrationRequests.appendChild(item);
  });
}

async function updateUserStatus(userId, status) {
  const { error } = await db
    .from("client_users")
    .update({
      status,
      reviewed_at: new Date().toISOString()
    })
    .eq("id", userId);

  if (error) {
    showToast("No se pudo actualizar el registro.");
    console.error(error);
    return;
  }

  await renderCalendar();
  await renderRegistrationRequests();
  showToast(status === "approved" ? "Cliente aprobado." : "Registro rechazado.");
}

function populateVipTimeSelect(dayOfWeek = null) {
  const day = dayOfWeek !== null ? Number(dayOfWeek) : (vipDay ? Number(vipDay.value) : 6);
  // Se genera la lista de horas considerando si es viernes (5) o sábado (6) desde a las 8:00 a.m.
  const dummyDateKey = `2026-08-0${2 + day}`;
  const times = defaultTimesRange(dummyDateKey);
  const currentVal = vipTime.value;
  
  vipTime.innerHTML = times
    .map((time) => `<option value="${time}">${timeLabel(time)}</option>`)
    .join("");

  if (currentVal && times.includes(currentVal)) {
    vipTime.value = currentVal;
  }
}

async function populateVipClientSelect(selectedId = "") {
  const users = (await loadUsers()).filter((user) => user.status !== "rejected");
  vipClient.innerHTML = users
    .map((user) => `<option value="${user.id}" data-name="${user.name}" data-phone="${user.phone}">${user.name} (${user.phone})</option>`)
    .join("");

  if (selectedId) vipClient.value = selectedId;
}

async function renderVipList() {
  vipList.innerHTML = "";

  if (cachedVipSchedules.length === 0) {
    vipList.innerHTML = `<div class="empty">No hay clientes VIP configurados.</div>`;
    return;
  }

  cachedVipSchedules.forEach((vip) => {
    const item = document.createElement("div");
    item.className = "request-item";
    item.innerHTML = `
      <div>
        <strong>${vip.name} <span class="pill vip-pill">VIP</span></strong>
        <div class="muted small">${vip.phone} - ${WEEKDAY_NAMES[vip.day_of_week]} ${timeLabel(vip.time)} - ${frequencyLabel(vip.frequency)}</div>
      </div>
      <div class="request-actions">
        <button class="btn secondary" type="button" data-action="edit">Editar</button>
        <button class="btn danger" type="button" data-action="delete">Eliminar</button>
      </div>
    `;

    item.querySelector('[data-action="edit"]').addEventListener("click", () => openVipEditor(vip));
    item.querySelector('[data-action="delete"]').addEventListener("click", () => deleteVip(vip.id));
    vipList.appendChild(item);
  });
}

function openVipEditor(vip = null) {
  populateVipClientSelect(vip?.user_id || "");
  vipEditId.value = vip?.id || "";
  vipModalTitle.textContent = vip ? "Editar VIP" : "Agregar VIP";
  const selectedDay = Number(vip?.day_of_week ?? 6);
  vipDay.value = String(selectedDay);
  
  // Carga el selector de horas según el día elegido (Viernes/Sábado -> 8:00 a.m.)
  populateVipTimeSelect(selectedDay);
  vipTime.value = vip?.time || (selectedDay === 5 || selectedDay === 6 ? "08:00" : "09:00");
  
  vipFrequency.value = vip?.frequency || "weekly";
  vipClient.disabled = Boolean(vip);
  vipModal.classList.remove("hidden");
}

async function deleteVip(vipId) {
  const { error } = await db.from("vip_schedules").update({ active: false }).eq("id", vipId);
  if (error) {
    showToast("No se pudo eliminar el VIP.");
    console.error(error);
    return;
  }

  await refreshVipCache();
  await renderVipList();
  await renderCalendar();
  if (activeDateKey) await openDay(activeDateKey);
  showToast("Cliente VIP eliminado.");
}

async function renderCalendar() {
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const start = new Date(firstDay);
  start.setDate(firstDay.getDate() - firstDay.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 41);

  const startKey = toDateKey(start);
  const endKey = toDateKey(end);

  monthTitle.textContent = `${MONTH_NAMES[month]} ${year}`;
  calendarGrid.innerHTML = `<div class="empty">Cargando calendario...</div>`;

  try {
    // --- OPTIMIZACIÓN: TRAEMOS TODO EL MES EN UN SOLO COMBO ---
    const [appointments, blocked, schedules] = await Promise.all([
      db.from("appointments").select("*").gte("date", startKey).lte("date", endKey),
      db.from("blocked_slots").select("*").gte("date", startKey).lte("date", endKey),
      db.from("day_schedules").select("*").gte("date", startKey).lte("date", endKey)
    ]);

    // Convertimos los datos en Mapas para buscarlos instantáneamente por fecha
    const appMap = new Map();
    appointments.data?.forEach(a => {
        if (!appMap.has(a.date)) appMap.set(a.date, []);
        appMap.get(a.date).push(a);
    });

    const blockMap = new Map(blocked.data?.map(b => [`${b.date}_${b.time}`, b]));
    const schedMap = new Map(schedules.data?.map(s => [s.date, s]));

    calendarGrid.innerHTML = ""; // Limpiar el "Cargando..."

    // Dibujar los 42 días usando los datos que ya tenemos en memoria
    for (let index = 0; index < 42; index += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const dateKey = toDateKey(date);
      
      const daySchedule = schedMap.get(dateKey);
      const dayAppointments = appMap.get(dateKey) || [];

      // NUEVO: Obtenemos los VIP de este día específico antes de calcular los slots
      const vipOccurrences = getVipOccurrencesForDate(cachedVipSchedules, cachedVipExceptions, dateKey);
      
      // Pasamos los vipOccurrences a la función
      const slots = buildDaySlotsSync(dateKey, daySchedule, dayAppointments, blockMap, vipOccurrences);
      const summary = summarizeDaySlots(slots);

      const isCurrentMonth = date.getMonth() === month;
      const isToday = dateKey === toDateKey(new Date());

      let statusLabel = "Libre";
      let dayClass = "day-available";

      if (summary.closed) {
        statusLabel = "Cerrado";
        dayClass = "day-closed";
      } else if (summary.full) {
        statusLabel = "Lleno";
        dayClass = "day-full";
      } else if (summary.freeCount < summary.totalCount) {
        statusLabel = `${summary.freeCount} libres`;
        dayClass = "day-partial";
      }

      const button = document.createElement("button");
      button.type = "button";
      button.className = `day${isCurrentMonth ? "" : " outside"}${isToday ? " today" : ""} ${dayClass}`;
      button.innerHTML = `
        <span class="day-number">${date.getDate()}</span>
        <span class="day-meta">
          <span>${statusLabel}</span>
          ${summary.closed || summary.full || summary.freeCount < summary.totalCount ? '<span class="dot"></span>' : ""}
        </span>
      `;
      button.addEventListener("click", () => openDay(dateKey));
      calendarGrid.appendChild(button);
    }

    // Actualizar métricas
    await updateMetrics(appointments.data || []);

  } catch (error) {
    calendarGrid.innerHTML = `<div class="empty">Error al cargar el calendario.</div>`;
    console.error(error);
  }
}

function buildDaySlotsSync(dateKey, scheduleRecord, appointments, blockMap, vipOccurrences) {
  if (scheduleRecord?.closed) return [];

  // Usamos el horario personalizado o el por defecto
  const workingHours = scheduleRecord?.hours?.length 
    ? [...scheduleRecord.hours].sort() 
    : defaultTimesRange(dateKey);

  const appointmentByTime = new Map(appointments.map((item) => [item.time, item]));
  
  // NUEVO: Creamos un mapa de los VIP que NO se han movido de este día
  const vipByTime = new Map(
    vipOccurrences
      .filter(v => !v.isRescheduledAway)
      .map(v => [v.time, v])
  );

  return workingHours.map((time) => {
    if (appointmentByTime.has(time)) {
      return { time, status: "booked", appointment: appointmentByTime.get(time) };
    }
    // NUEVO: Si la hora está ocupada por un VIP, se marca como ocupada
    if (vipByTime.has(time)) {
      return { time, status: "vip" }; 
    }
    if (blockMap.has(`${dateKey}_${time}`)) {
      return { time, status: "blocked" };
    }
    return { time, status: "free" };
  });
}


async function openDay(dateKey) {
  activeDateKey = dateKey;
  let slots = [];
  const closed = await isDayClosed(dateKey);

  try {
    slots = await buildDaySlots(dateKey, cachedVipSchedules, cachedVipExceptions);
  } catch (error) {
    showToast("No se pudieron cargar las citas del dia.");
    console.error(error);
    return;
  }

  const summary = summarizeDaySlots(slots);
  modalDate.textContent = prettyDate(dateKey);
  modalSubtitle.textContent = closed
    ? "Este dia esta marcado como dia de descanso. No hay horarios disponibles."
    : summary.full
      ? `Dia completo: las ${summary.totalCount} horas estan ocupadas o bloqueadas.`
      : `${summary.totalCount - summary.freeCount} hora${summary.totalCount - summary.freeCount === 1 ? "" : "s"} ocupada${summary.totalCount - summary.freeCount === 1 ? "" : "s"} de ${summary.totalCount} en el horario del dia`;
  dayAppointments.innerHTML = "";

  if (closed) {
    dayAppointments.innerHTML = `<div class="empty">Dia de descanso. Puedes habilitarlo desde "Editar horario".</div>`;
    modal.classList.remove("hidden");
    return;
  }

  const lunchInHours = slots.some((slot) => isLunchTime(dateKey, slot.time));
  let lunchShown = !isDecemberSpecial(dateKey) || lunchInHours;

  slots.forEach((slot) => {
    if (!lunchShown && slot.time >= "14:00") {
      const lunchRow = document.createElement("div");
      lunchRow.className = "time-row lunch-row";
      lunchRow.innerHTML = `
        <strong>1:00 p.m.</strong>
        <div class="muted">Almuerzo (1:00 a 2:00 p.m.) - bloqueado por defecto</div>
        <span class="pill">Almuerzo</span>
      `;
      dayAppointments.appendChild(lunchRow);
      lunchShown = true;
    }

    const row = document.createElement("div");
    row.className = `time-row${slot.status !== "free" ? " busy" : ""}`;

    if (slot.status === "booked") {
      row.innerHTML = `
        <strong>${timeLabel(slot.time)}</strong>
        <div>
          <strong>${slot.appointment.name}</strong>
          <div class="muted small">${slot.appointment.phone} - Corte - ${formatPrice(slot.appointment.price || priceForDate(dateKey))}</div>
        </div>
        <button class="btn danger" type="button">Eliminar</button>
      `;
      row.querySelector("button").addEventListener("click", () => deleteAppointment(slot.appointment.id, dateKey));
    } else if (slot.status === "vip") {
      row.innerHTML = `
        <strong>${timeLabel(slot.time)}</strong>
        <div>
          <strong>${slot.vip.vip.name} <span class="pill vip-pill">VIP</span></strong>
          <div class="muted small">${slot.vip.vip.phone} - Horario fijo${slot.vip.isRescheduledTo ? " (reagendado)" : ""}</div>
        </div>
        <span class="pill">VIP</span>
      `;
    } else if (slot.status === "blocked") {
      row.innerHTML = `
        <strong>${timeLabel(slot.time)}</strong>
        <div class="muted">Bloqueado manualmente</div>
        <button class="btn secondary" type="button">Desbloquear</button>
      `;
      row.querySelector("button").addEventListener("click", () => unblockSlot(dateKey, slot.time));
    } else {
      row.innerHTML = `
        <strong>${timeLabel(slot.time)}</strong>
        <div class="muted">Horario libre</div>
        <button class="btn secondary" type="button">Bloquear</button>
      `;
      row.querySelector("button").addEventListener("click", () => blockSlot(dateKey, slot.time));
    }

    dayAppointments.appendChild(row);
  });

  modal.classList.remove("hidden");
}

async function blockSlot(dateKey, time) {
  const { error } = await db.from("blocked_slots").insert({ date: dateKey, time });
  if (error) {
    showToast("No se pudo bloquear la hora.");
    console.error(error);
    return;
  }
  await renderCalendar();
  await openDay(dateKey);
  showToast("Hora bloqueada.");
}

async function unblockSlot(dateKey, time) {
  const { error } = await db.from("blocked_slots").delete().eq("date", dateKey).eq("time", time);
  if (error) {
    showToast("No se pudo desbloquear la hora.");
    console.error(error);
    return;
  }
  await renderCalendar();
  await openDay(dateKey);
  showToast("Hora desbloqueada.");
}

async function deleteAppointment(id, dateKey) {
  const { error } = await db.from("appointments").delete().eq("id", id);
  if (error) {
    showToast("No se pudo eliminar la cita.");
    console.error(error);
    return;
  }
  await renderCalendar();
  await openDay(dateKey);
  showToast("Cita eliminada del calendario.");
}

async function openScheduleEditor(dateKey) {
  activeDateKey = dateKey;
  const record = await loadDayScheduleRecord(dateKey);
  scheduleDayClosed = Boolean(record?.closed);
  scheduleDraft = new Set(scheduleDayClosed ? [] : (record?.hours?.length ? record.hours : defaultTimesRange(dateKey)));
  scheduleModalDate.textContent = prettyDate(dateKey);
  scheduleHoursGrid.innerHTML = "";

  if (dayOffToggle) {
    dayOffToggle.checked = scheduleDayClosed;
  }
  updateScheduleEditorState();

  const editorTimes = [...new Set([...editableTimesRange(dateKey), ...scheduleDraft])].sort();
  editorTimes.forEach((time) => {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.time = time;
    if (isLunchTime(dateKey, time)) button.title = "Hora de almuerzo (bloqueada por defecto)";
    button.className = `slot schedule-hour${scheduleDraft.has(time) ? " selected" : ""}`;
    button.textContent = timeLabel(time);
    button.addEventListener("click", () => {
      if (scheduleDayClosed) return;
      if (scheduleDraft.has(time)) scheduleDraft.delete(time);
      else scheduleDraft.add(time);
      button.classList.toggle("selected", scheduleDraft.has(time));
    });
    scheduleHoursGrid.appendChild(button);
  });

  scheduleModal.classList.remove("hidden");
}

function updateScheduleEditorState() {
  const hourButtons = scheduleHoursGrid.querySelectorAll(".schedule-hour");
  hourButtons.forEach((button) => {
    button.disabled = scheduleDayClosed;
    button.classList.toggle("disabled", scheduleDayClosed);
  });

  if (scheduleEditorNote) {
    scheduleEditorNote.textContent = scheduleDayClosed
      ? "Este dia quedara cerrado para clientes. Puedes volver a habilitarlo cuando quieras."
      : "Marca las horas en las que trabajaras este dia.";
  }
}

async function saveDaySchedule() {
  if (!activeDateKey) return;

  if (scheduleDayClosed) {
    const { error } = await db.from("day_schedules").upsert({
      date: activeDateKey,
      hours: [],
      closed: true,
      updated_at: new Date().toISOString()
    }, { onConflict: "date" });

    if (error) {
      showToast("No se pudo marcar el dia como cerrado.");
      console.error(error);
      return;
    }

    scheduleModal.classList.add("hidden");
    await renderCalendar();
    await openDay(activeDateKey);
    showToast("Dia marcado como descanso.");
    return;
  }

  const hours = [...scheduleDraft].sort();
  if (hours.length === 0) {
    showToast("Selecciona al menos una hora de trabajo o marca el dia como descanso.");
    return;
  }

  const { error } = await db.from("day_schedules").upsert({
    date: activeDateKey,
    hours,
    closed: false,
    updated_at: new Date().toISOString()
  }, { onConflict: "date" });

  if (error) {
    showToast("No se pudo guardar el horario.");
    console.error(error);
    return;
  }

  scheduleModal.classList.add("hidden");
  await renderCalendar();
  await openDay(activeDateKey);
  showToast("Horario del dia actualizado.");
}

async function initAdmin() {
  if (!requireBarber()) return;

  populateVipTimeSelect();
  await refreshVipCache();
  await renderCalendar();
  await renderRegistrationRequests();
  await renderVipList();
  await initPushForBarber();

  prevMonth.addEventListener("click", async () => {
    visibleMonth.setMonth(visibleMonth.getMonth() - 1);
    await renderCalendar();
  });

  nextMonth.addEventListener("click", async () => {
    visibleMonth.setMonth(visibleMonth.getMonth() + 1);
    await renderCalendar();
  });

  closeModal.addEventListener("click", () => modal.classList.add("hidden"));
  modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.classList.add("hidden");
  });

  editScheduleBtn.addEventListener("click", () => {
    if (activeDateKey) openScheduleEditor(activeDateKey);
  });

  closeScheduleModal.addEventListener("click", () => scheduleModal.classList.add("hidden"));
  scheduleModal.addEventListener("click", (event) => {
    if (event.target === scheduleModal) scheduleModal.classList.add("hidden");
  });
  saveScheduleBtn.addEventListener("click", saveDaySchedule);

  dayOffToggle?.addEventListener("change", () => {
    scheduleDayClosed = dayOffToggle.checked;
    if (scheduleDayClosed) scheduleDraft.clear();
    else if (scheduleDraft.size === 0) defaultTimesRange(activeDateKey).forEach((time) => scheduleDraft.add(time));
    updateScheduleEditorState();
    scheduleHoursGrid.querySelectorAll(".schedule-hour").forEach((button) => {
      const time = button.dataset.time;
      if (time) button.classList.toggle("selected", scheduleDraft.has(time));
    });
  });

  openVipForm.addEventListener("click", () => openVipEditor());
  closeVipModal.addEventListener("click", () => vipModal.classList.add("hidden"));
  vipModal.addEventListener("click", (event) => {
    if (event.target === vipModal) vipModal.classList.add("hidden");
  });
  vipDay?.addEventListener("change", () => populateVipTimeSelect(Number(vipDay.value)));

  vipForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const selectedOption = vipClient.selectedOptions[0];
    const payload = {
      user_id: vipClient.value,
      name: selectedOption.dataset.name,
      phone: selectedOption.dataset.phone,
      day_of_week: Number(vipDay.value),
      time: vipTime.value,
      frequency: vipFrequency.value,
      active: true,
      start_date: toDateKey(new Date())
    };

    const editId = vipEditId.value;
    const query = editId
      ? db.from("vip_schedules").update(payload).eq("id", editId)
      : db.from("vip_schedules").insert(payload);

    const { error } = await query;
    if (error) {
      showToast("No se pudo guardar el cliente VIP.");
      console.error(error);
      return;
    }

    vipModal.classList.add("hidden");
    vipForm.reset();
    vipClient.disabled = false;
    await refreshVipCache();
    await renderVipList();
    await renderCalendar();
    showToast(editId ? "VIP actualizado." : "Cliente VIP agregado.");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      modal.classList.add("hidden");
      scheduleModal.classList.add("hidden");
      vipModal.classList.add("hidden");
    }
  });

  // About management handlers
  if (manageAboutBtn) manageAboutBtn.addEventListener("click", () => {
    loadAboutPageData();
    renderAboutPosts();
    openAboutModal();
  });
  if (closeAboutModal) closeAboutModal.addEventListener("click", closeAboutModalFn);
  if (addAboutPostBtn) addAboutPostBtn.addEventListener("click", () => openPostEditor());
  if (saveAboutPostBtn) saveAboutPostBtn.addEventListener("click", savePostFromForm);
  if (cancelAboutPostBtn) cancelAboutPostBtn.addEventListener("click", cancelPostEditor);
  if (aboutForm) aboutForm.addEventListener("submit", (e) => {
    e.preventDefault();
    saveAboutPageData();
  });

  logoutBtn.addEventListener("click", () => {
    localStorage.removeItem("currentUser");
  });
}

initAdmin();
