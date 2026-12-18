const calendarGrid = document.getElementById("calendarGrid");
const monthTitle = document.getElementById("monthTitle");
const prevMonth = document.getElementById("prevMonth");
const nextMonth = document.getElementById("nextMonth");
const modal = document.getElementById("dayModal");
const modalDate = document.getElementById("modalDate");
const modalSubtitle = document.getElementById("modalSubtitle");
const daySlots = document.getElementById("daySlots");
const vipDayInfo = document.getElementById("vipDayInfo");
const closeModal = document.getElementById("closeModal");
const confirmBooking = document.getElementById("confirmBooking");
const selectedDateSummary = document.getElementById("selectedDateSummary");
const selectedTimeSummary = document.getElementById("selectedTimeSummary");
const clientNameDisplay = document.getElementById("clientNameDisplay");
const clientPhoneDisplay = document.getElementById("clientPhoneDisplay");
const pendingBanner = document.getElementById("pendingBanner");
const vipBanner = document.getElementById("vipBanner");
const vipBannerText = document.getElementById("vipBannerText");
const bookingQuotaPill = document.getElementById("bookingQuotaPill");
const quotaWarning = document.getElementById("quotaWarning");
const upcomingBanner = document.getElementById("upcomingBanner");
const upcomingList = document.getElementById("upcomingList");
const pastBanner = document.getElementById("pastBanner");
const pastList = document.getElementById("pastList");
const rescheduleModal = document.getElementById("rescheduleModal");
const rescheduleTitle = document.getElementById("rescheduleTitle");
const rescheduleSubtitle = document.getElementById("rescheduleSubtitle");
const rescheduleForm = document.getElementById("rescheduleForm");
const rescheduleDate = document.getElementById("rescheduleDate");
const rescheduleTime = document.getElementById("rescheduleTime");
const closeRescheduleModal = document.getElementById("closeRescheduleModal");
const skipVipBtn = document.getElementById("skipVipBtn");
const toast = document.getElementById("toast");
const headerPrice = document.getElementById("headerPrice");
const selectedPriceSummary = document.getElementById("selectedPriceSummary");
const selectedDurationSummary = document.getElementById("selectedDurationSummary");
const bookingSummary = document.getElementById("bookingSummary");
const successModal = document.getElementById("successModal");
const successDate = document.getElementById("successDate");
const successTime = document.getElementById("successTime");
const successPrice = document.getElementById("successPrice");
const closeSuccessModal = document.getElementById("closeSuccessModal");
const announceModal = document.getElementById("announceModal");
const closeAnnounceModal = document.getElementById("closeAnnounceModal");
const announceVip = document.getElementById("announceVip");
const announceVipText = document.getElementById("announceVipText");

// Anuncio de precio + horario de diciembre: se muestra maximo 2 veces por dispositivo.
const ANNOUNCEMENT = {
  KEY: "jmb_announce_dic2026_views",
  MAX_VIEWS: 2,
  LAST_DAY: "2026-12-31"
};
let isSubmittingBooking = false;

let visibleMonth = new Date();
visibleMonth.setDate(1);

let selectedDateKey = "";
let selectedTime = "";
let currentClient = null;
let cachedVipSchedules = [];
let cachedVipExceptions = [];
let activeReschedule = null;
let bookingsInWindow = 0;

function getCurrentUser() {
  return JSON.parse(localStorage.getItem("currentUser") || "{}");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("hidden");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.add("hidden"), 3200);
}

function updateSummary() {
  selectedDateSummary.textContent = selectedDateKey ? prettyDate(selectedDateKey) : "Sin seleccionar";
  selectedTimeSummary.textContent = selectedTime
    ? `${timeLabel(selectedTime)} - ${timeEndLabel(selectedDateKey, selectedTime)}`
    : "Sin seleccionar";
  if (selectedPriceSummary) selectedPriceSummary.textContent = formatPrice(priceForDate(selectedDateKey || null));
  if (selectedDurationSummary) {
    const durationDateKey = selectedDateKey || toDateKey(new Date());
    selectedDurationSummary.textContent = slotMinutesForDate(durationDateKey) === 30 ? "Media hora" : "1 hora";
  }
  if (headerPrice) headerPrice.textContent = formatPrice(priceForDate());
  const quotaReached = bookingsInWindow >= STUDIO.MAX_BOOKINGS_PER_WINDOW;
  confirmBooking.disabled = isSubmittingBooking || quotaReached || !(selectedDateKey && selectedTime);
  quotaWarning?.classList.toggle("hidden", !quotaReached);
  if (quotaReached) {
    confirmBooking.classList.add("quota-blocked");
  } else {
    confirmBooking.classList.remove("quota-blocked");
  }
}

function hydrateUser(user) {
  if (clientNameDisplay) clientNameDisplay.textContent = user.name || "-";
  if (clientPhoneDisplay) clientPhoneDisplay.textContent = user.phone || "-";
  if (pendingBanner) pendingBanner.classList.toggle("hidden", user.status !== "pending");
}

function updateQuotaPill() {
  bookingQuotaPill.textContent = `${bookingsInWindow}/${STUDIO.MAX_BOOKINGS_PER_WINDOW} citas`;
}

function getMyVipSchedules() {
  return cachedVipSchedules.filter((vip) => vip.user_id === currentClient?.id);
}

async function requireClient() {
  const currentUser = getCurrentUser();

  if (currentUser.role !== "client" || !currentUser.phone) {
    localStorage.removeItem("currentUser");
    window.location.href = "loguin.html";
    return null;
  }

  const { data, error } = await db
    .from("client_users")
    .select("*")
    .eq("phone", currentUser.phone)
    .maybeSingle();

  if (error || !data || data.status === "rejected") {
    localStorage.removeItem("currentUser");
    window.location.href = "loguin.html";
    return null;
  }

  const sessionUser = {
    id: data.id,
    name: data.name,
    phone: data.phone,
    role: "client",
    status: data.status
  };

  localStorage.setItem("currentUser", JSON.stringify(sessionUser));
  return data;
}

async function refreshBookingData() {
  const vipData = await loadVipData();
  cachedVipSchedules = vipData.vipSchedules;
  cachedVipExceptions = vipData.vipExceptions;
  bookingsInWindow = await countUserBookingsInWindow(
    currentClient.id,
    getClientWindowStart(),
    getClientWindowEnd()
  );
  updateQuotaPill();
  updateSummary();
}

function isBookableDate(dateKey) {
  return isInClientWindow(dateKey);
}

function renderVipBanner() {
  const myVips = getMyVipSchedules();
  if (!vipBanner || myVips.length === 0) {
    vipBanner?.classList.add("hidden");
    return;
  }

  const lines = myVips.map(
    (vip) => `${WEEKDAY_NAMES[vip.day_of_week]} ${timeLabel(vip.time)} (${frequencyLabel(vip.frequency)})`
  );
  vipBannerText.textContent = `Tienes horario VIP fijo: ${lines.join(" | ")}. Puedes reagendar un dia puntual desde el calendario.`;
  vipBanner.classList.remove("hidden");
}

function getAppointmentTimestamp(dateKey, time) {
  const date = makeLocalDate(dateKey);
  const [hour, minute = 0] = time.split(":").map(Number);
  date.setHours(hour, minute, 0, 0);
  return date.getTime();
}

async function loadUserAppointments(userId) {
  const { data, error } = await db
    .from("appointments")
    .select("*")
    .eq("user_id", userId)
    .order("date", { ascending: true })
    .order("time", { ascending: true });

  if (error) {
    console.error(error);
    return [];
  }

  return data || [];
}

async function renderAppointmentBanners() {
  // 1. Quitamos pastBanner y pastList de aquí para que no de error
  if (!upcomingBanner || !upcomingList || !currentClient) return;

  const appointments = await loadUserAppointments(currentClient.id);
  const now = Date.now();

  // 2. Filtramos solo las citas futuras
  const upcomingItems = appointments
    .filter((item) => getAppointmentTimestamp(item.date, item.time) > now)
    .map((item) => ({ dateKey: item.date, time: item.time, kind: "Cita" }));

  const vipItems = [];
  for (let offset = 0; offset < STUDIO.CLIENT_WINDOW_DAYS; offset += 1) {
    const dateKey = addDays(getClientWindowStart(), offset);
    const occurrences = getVipOccurrencesForDate(getMyVipSchedules(), cachedVipExceptions, dateKey)
      .filter((item) => !item.isRescheduledAway);
    occurrences.forEach((item) => {
      const isFuture = getAppointmentTimestamp(dateKey, item.time) > now;
      if (isFuture) {
        vipItems.push({ dateKey, time: item.time, kind: "VIP" });
      }
    });
  }

  const upcomingListItems = [...upcomingItems, ...vipItems].sort((left, right) => {
    if (left.dateKey === right.dateKey) return left.time.localeCompare(right.time);
    return left.dateKey.localeCompare(right.dateKey);
  });

  // 3. Mostramos el banner solo si hay citas próximas
  if (upcomingListItems.length === 0) {
    upcomingBanner.classList.add("hidden");
    upcomingList.innerHTML = "";
  } else {
    upcomingList.innerHTML = upcomingListItems
      .map((item) => `<li><strong>${prettyDateShort(item.dateKey)}</strong> - ${timeLabel(item.time)} <span class="pill${item.kind === "VIP" ? " vip-pill" : ""}">${item.kind}</span></li>`)
      .join("");
    upcomingBanner.classList.remove("hidden");
  }
  
  // Borramos todo lo relacionado a pastBanner que estaba aquí abajo
}

async function renderCalendar() {
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const start = new Date(firstDay);
  start.setDate(firstDay.getDate() - firstDay.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 41);

  monthTitle.textContent = `${MONTH_NAMES[month]} ${year}`;
  calendarGrid.innerHTML = `<div class="empty">Cargando calendario...</div>`;

  let slotsByDate = {};
  try {
    for (let index = 0; index < 42; index += 1) {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const dateKey = toDateKey(date);
      if (isBookableDate(dateKey)) {
        slotsByDate[dateKey] = await buildDaySlots(dateKey, cachedVipSchedules, cachedVipExceptions);
      }
    }
  } catch (error) {
    calendarGrid.innerHTML = `<div class="empty">No se pudo cargar el calendario.</div>`;
    console.error(error);
    return;
  }

  calendarGrid.innerHTML = "";

  for (let index = 0; index < 42; index += 1) {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const dateKey = toDateKey(date);
    const isCurrentMonth = date.getMonth() === month;
    const isToday = dateKey === toDateKey(new Date());
    const bookable = isBookableDate(dateKey);
    const daySlotsData = slotsByDate[dateKey] || [];
    const summary = summarizeDaySlots(daySlotsData);
    const myVipToday = getVipOccurrencesForDate(getMyVipSchedules(), cachedVipExceptions, dateKey)
      .filter((item) => !item.isRescheduledAway);

    let statusLabel = "Fuera de rango";
    let dayClass = "";

    if (bookable) {
      if (summary.closed) {
        statusLabel = "Cerrado";
        dayClass = "day-closed";
      } else if (myVipToday.length) {
        statusLabel = "VIP";
        dayClass = "vip-day";
      } else if (summary.full) {
        statusLabel = "Lleno";
        dayClass = "day-full";
      } else if (summary.freeCount < summary.totalCount) {
        statusLabel = `${summary.freeCount} libres`;
        dayClass = "day-partial";
      } else {
        statusLabel = `${summary.freeCount} libres`;
        dayClass = "day-available";
      }
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = `day${isCurrentMonth ? "" : " outside"}${isToday ? " today" : ""}${bookable ? "" : " past"} ${dayClass}`.trim();
    button.innerHTML = `
      <span class="day-number">${date.getDate()}</span>
      <span class="day-meta">
        <span>${statusLabel}</span>
        ${bookable && (summary.closed || summary.full || summary.freeCount < summary.totalCount || myVipToday.length) ? '<span class="dot"></span>' : ""}
      </span>
    `;

    if (bookable) {
      button.addEventListener("click", () => openDay(dateKey));
    } else {
      button.disabled = true;
    }

    calendarGrid.appendChild(button);
  }
}

async function openDay(dateKey) {
  let slots = [];
  const myVipToday = getVipOccurrencesForDate(getMyVipSchedules(), cachedVipExceptions, dateKey)
    .filter((item) => !item.isRescheduledAway);
  const closed = await isDayClosed(dateKey);

  daySlots.innerHTML = `<div class="empty">Cargando horarios...</div>`;
  modalDate.textContent = prettyDate(dateKey);
  modal.classList.remove("hidden");

  if (vipDayInfo) {
    if (myVipToday.length) {
      vipDayInfo.classList.remove("hidden");
      vipDayInfo.innerHTML = `
        <strong>Tu cita VIP: ${timeLabel(myVipToday[0].time)}</strong>
        <button class="btn secondary" type="button" id="openRescheduleBtn">Cambiar solo este dia</button>
      `;
      vipDayInfo.querySelector("#openRescheduleBtn").addEventListener("click", () => {
        openRescheduleEditor(myVipToday[0], dateKey);
      });
    } else {
      vipDayInfo.classList.add("hidden");
      vipDayInfo.innerHTML = "";
    }
  }

  try {
    slots = await buildDaySlots(dateKey, cachedVipSchedules, cachedVipExceptions);
  } catch (error) {
    daySlots.innerHTML = `<div class="empty">No se pudieron cargar los horarios.</div>`;
    console.error(error);
    return;
  }

  const summary = summarizeDaySlots(slots);
  if (closed) {
    modalSubtitle.textContent = "El barbero no trabaja este dia.";
    daySlots.innerHTML = `<div class="empty">Este dia esta cerrado. Elige otra fecha.</div>`;
    return;
  }

  modalSubtitle.textContent = summary.full
    ? "Este dia esta completo. Todas las horas estan ocupadas."
    : "Selecciona una hora libre para tu cita.";

  daySlots.innerHTML = "";
  let lunchShown = !isDecemberSpecial(dateKey);

  slots.forEach((slot) => {
    if (!lunchShown && slot.time >= "14:00") {
      daySlots.appendChild(createLunchBreak());
      lunchShown = true;
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = `slot${selectedDateKey === dateKey && selectedTime === slot.time ? " selected" : ""}`;
    button.textContent = timeLabel(slot.time);

    if (slot.status === "free") {
      button.addEventListener("click", () => {
        if (bookingsInWindow >= STUDIO.MAX_BOOKINGS_PER_WINDOW) {
          showToast(`Has alcanzado el maximo de ${STUDIO.MAX_BOOKINGS_PER_WINDOW} citas en los proximos 7 dias.`);
          return;
        }
        selectedDateKey = dateKey;
        selectedTime = slot.time;
        updateSummary();
        modal.classList.add("hidden");
        showToast(`Horario seleccionado: ${prettyDate(dateKey)} - ${timeLabel(slot.time)}`);
        focusBookingSummary();
      });
      daySlots.appendChild(button);
      return;
    }

    button.disabled = true;
    button.classList.add("busy");
    if (slot.status === "vip" && slot.vip.vip.user_id === currentClient.id) {
      button.title = "Tu horario VIP";
      button.classList.add("vip-slot");
    } else if (slot.status === "booked") {
      button.title = "Horario ocupado";
    } else if (slot.status === "blocked") {
      button.title = "Horario no disponible";
    } else {
      button.title = "Horario ocupado";
    }
    daySlots.appendChild(button);
  });
}

function createLunchBreak() {
  const lunch = document.createElement("div");
  lunch.className = "slot-break";
  lunch.textContent = "Almuerzo - 1:00 a 2:00 p.m.";
  return lunch;
}

function focusBookingSummary() {
  if (!bookingSummary) return;
  bookingSummary.scrollIntoView({ behavior: "smooth", block: "center" });
  confirmBooking.classList.remove("attention");
  void confirmBooking.offsetWidth;
  confirmBooking.classList.add("attention");
}

function setBookingLoading(loading) {
  isSubmittingBooking = loading;
  confirmBooking.classList.toggle("loading", loading);
  confirmBooking.textContent = loading ? "Reservando..." : "Confirmar cita";
  updateSummary();
}

function openSuccessModal(appointment) {
  if (!successModal) {
    showToast("Cita confirmada. Te esperamos en JMbarber.");
    return;
  }
  successDate.textContent = prettyDate(appointment.date);
  successTime.textContent = `${timeLabel(appointment.time)} - ${timeEndLabel(appointment.date, appointment.time)}`;
  successPrice.textContent = formatPrice(appointment.price);
  window.clearTimeout(showToast.timer);
  toast.classList.add("hidden");
  successModal.classList.remove("hidden");
  closeSuccessModal?.focus();
}

function closeSuccessAndShowUpcoming() {
  successModal?.classList.add("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (upcomingBanner) {
    upcomingBanner.classList.remove("flash");
    void upcomingBanner.offsetWidth;
    upcomingBanner.classList.add("flash");
  }
}

function readAnnouncementViews() {
  try {
    return Number(localStorage.getItem(ANNOUNCEMENT.KEY) || 0);
  } catch (error) {
    return ANNOUNCEMENT.MAX_VIEWS;
  }
}

function maybeShowAnnouncement() {
  if (!announceModal) return;
  if (toDateKey(new Date()) > ANNOUNCEMENT.LAST_DAY) return;

  const views = readAnnouncementViews();
  if (views >= ANNOUNCEMENT.MAX_VIEWS) return;

  try {
    localStorage.setItem(ANNOUNCEMENT.KEY, String(views + 1));
  } catch (error) {
    // Sin almacenamiento disponible: se muestra igual, sin contar.
  }

  const myVips = getMyVipSchedules();
  if (announceVip && myVips.length) {
    const lines = myVips.map((vip) => `${WEEKDAY_NAMES[vip.day_of_week]} ${timeLabel(vip.time)}`);
    announceVipText.textContent = `Conservas tu misma hora fija (${lines.join(", ")}). En diciembre tu turno dura 30 minutos.`;
    announceVip.classList.remove("hidden");
  }

  const hideAnnouncement = () => announceModal.classList.add("hidden");
  closeAnnounceModal?.addEventListener("click", hideAnnouncement, { once: true });
  announceModal.addEventListener("click", (event) => {
    if (event.target === announceModal) hideAnnouncement();
  });

  announceModal.classList.remove("hidden");
}

function populateRescheduleTimeOptions(dateKey) {
  // Ahora pasamos dateKey para que el modal de reagendar muestre las horas correctas de ese día
  rescheduleTime.innerHTML = defaultTimesRange(dateKey) 
    .map((time) => `<option value="${time}">${timeLabel(time)}</option>`)
    .join("");
}

function openRescheduleEditor(occurrence, clickedDateKey) {
  // Si la cita ya fue movida a este dia, se edita ese mismo cambio (fecha original),
  // en lugar de crear uno nuevo que dejaria la cita duplicada.
  const originalDateKey = occurrence.isRescheduledTo && occurrence.originalDate
    ? occurrence.originalDate
    : clickedDateKey;
  activeReschedule = { occurrence, originalDateKey };
  rescheduleTitle.textContent = "Cambiar cita VIP";
  rescheduleSubtitle.textContent = occurrence.isRescheduledTo
    ? `Cita VIP movida al ${prettyDateShort(clickedDateKey)} a las ${timeLabel(occurrence.time)}`
    : `Cita fija del ${prettyDateShort(originalDateKey)} a las ${timeLabel(occurrence.time)}`;
  rescheduleDate.min = getClientWindowStart();
  rescheduleDate.max = getClientWindowEnd();
  rescheduleDate.value = clickedDateKey;
  populateRescheduleTimeOptions(clickedDateKey);
  rescheduleTime.value = occurrence.time;
  if (!rescheduleTime.value) rescheduleTime.selectedIndex = 0;
  modal.classList.add("hidden");
  rescheduleModal.classList.remove("hidden");
}

async function saveVipReschedule(newDateKey, newTime) {
  const { occurrence, originalDateKey } = activeReschedule;

  if (!isInClientWindow(newDateKey)) {
    showToast("Solo puedes mover la cita dentro de los proximos 7 dias.");
    return false;
  }

  const slots = await buildDaySlots(newDateKey, cachedVipSchedules, cachedVipExceptions);
  const targetSlot = slots.find((slot) => slot.time === newTime);
  const isSameVipSlot = targetSlot?.status === "vip" && targetSlot.vip.vip.user_id === currentClient.id;

  if (targetSlot?.status !== "free" && !isSameVipSlot) {
    showToast("Esa hora no esta disponible. Elige otra.");
    return false;
  }

  const payload = {
    vip_schedule_id: occurrence.vip.id,
    original_date: originalDateKey,
    action: "reschedule",
    new_date: newDateKey,
    new_time: newTime
  };

  const { error } = await db.from("vip_exceptions").upsert(payload, {
    onConflict: "vip_schedule_id,original_date"
  });

  if (error) {
    showToast("No se pudo reagendar la cita VIP.");
    console.error(error);
    return false;
  }

  await refreshBookingData();
  await renderCalendar();
  await renderAppointmentBanners();
  rescheduleModal.classList.add("hidden");
  showToast("Cita VIP reagendada solo para ese dia.");
  return true;
}

async function skipVipDay() {
  const { occurrence, originalDateKey } = activeReschedule;
  const { error } = await db.from("vip_exceptions").upsert({
    vip_schedule_id: occurrence.vip.id,
    original_date: originalDateKey,
    action: "skip",
    new_date: null,
    new_time: null
  }, { onConflict: "vip_schedule_id,original_date" });

  if (error) {
    showToast("No se pudo registrar la ausencia.");
    console.error(error);
    return;
  }

  await refreshBookingData();
  await renderCalendar();
  await renderAppointmentBanners();
  rescheduleModal.classList.add("hidden");
  showToast("Ese dia VIP quedo liberado.");
}

async function submitBooking() {
  if (isSubmittingBooking) return;
  const user = getCurrentUser();

  if (!selectedDateKey || !selectedTime) {
    showToast("Selecciona un dia y una hora disponible.");
    return;
  }

  if (!isInClientWindow(selectedDateKey)) {
    showToast("Solo puedes reservar dentro de los proximos 7 dias.");
    return;
  }

  setBookingLoading(true);

  try {
    bookingsInWindow = await countUserBookingsInWindow(
      user.id,
      getClientWindowStart(),
      getClientWindowEnd()
    );
  } catch (error) {
    console.error(error);
    setBookingLoading(false);
    showToast("No se pudo confirmar la cita. Revisa la conexion.");
    return;
  }
  updateQuotaPill();

  if (bookingsInWindow >= STUDIO.MAX_BOOKINGS_PER_WINDOW) {
    setBookingLoading(false);
    showToast(`Has alcanzado el maximo de ${STUDIO.MAX_BOOKINGS_PER_WINDOW} citas en los proximos 7 dias. Cancela una o espera a que pasen.`);
    return;
  }

  const appointment = {
    user_id: user.id,
    name: user.name,
    phone: user.phone,
    date: selectedDateKey,
    time: selectedTime,
    service: "Corte",
    price: priceForDate(selectedDateKey)
  };

  const { error } = await db.from("appointments").insert(appointment);

  if (error) {
    setBookingLoading(false);
    if (error.code === "23505") {
      showToast("Ese horario acaba de ocuparse. Elige otro.");
      selectedTime = "";
      updateSummary();
      await openDay(selectedDateKey);
      await renderCalendar();
      return;
    }

    showToast("No se pudo confirmar la cita. Revisa la conexion.");
    console.error(error);
    return;
  }

  // Aviso inmediato: la cita ya quedo guardada.
  selectedTime = "";
  setBookingLoading(false);
  openSuccessModal(appointment);

  // Notificaciones y refresco de datos en segundo plano.
  notifyBookingCreated(appointment).catch((notifyError) => console.error(notifyError));
  try {
    await refreshBookingData();
    await renderAppointmentBanners();
    await renderCalendar();
  } catch (refreshError) {
    console.error(refreshError);
  }
  updateSummary();
}

async function initBooking() {
  currentClient = await requireClient();
  if (!currentClient) return;

  hydrateUser(currentClient);
  updateSummary();
  await refreshBookingData();
  renderVipBanner();
  maybeShowAnnouncement();
  await renderAppointmentBanners();
  await processDueReminders(currentClient);
  await initPushForCurrentUser(currentClient, "client");
  await renderCalendar();
  updateSummary();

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

  closeRescheduleModal.addEventListener("click", () => rescheduleModal.classList.add("hidden"));
  rescheduleModal.addEventListener("click", (event) => {
    if (event.target === rescheduleModal) rescheduleModal.classList.add("hidden");
  });

  rescheduleForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    await saveVipReschedule(rescheduleDate.value, rescheduleTime.value);
  });

  skipVipBtn.addEventListener("click", skipVipDay);

  rescheduleDate.addEventListener("change", () => {
    if (!rescheduleDate.value) return;
    const previous = rescheduleTime.value;
    populateRescheduleTimeOptions(rescheduleDate.value);
    rescheduleTime.value = previous;
    if (!rescheduleTime.value) rescheduleTime.selectedIndex = 0;
  });

  closeSuccessModal?.addEventListener("click", closeSuccessAndShowUpcoming);
  successModal?.addEventListener("click", (event) => {
    if (event.target === successModal) closeSuccessAndShowUpcoming();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      modal.classList.add("hidden");
      rescheduleModal.classList.add("hidden");
      announceModal?.classList.add("hidden");
      if (successModal && !successModal.classList.contains("hidden")) closeSuccessAndShowUpcoming();
    }
  });

  confirmBooking.addEventListener("click", () => {
    if (bookingsInWindow >= STUDIO.MAX_BOOKINGS_PER_WINDOW) {
      showToast(`Has alcanzado el maximo de ${STUDIO.MAX_BOOKINGS_PER_WINDOW} citas en los proximos 7 dias.`);
      return;
    }
    submitBooking();
  });
}

if (calendarGrid) {
  initBooking();
}
