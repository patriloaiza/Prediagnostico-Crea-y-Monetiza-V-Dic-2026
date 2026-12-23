(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var assessmentId = (params.get('assessmentId') || '').trim();
  var firstNameEl = document.getElementById('ty-first-name');
  var dateEl = document.getElementById('ty-date');
  var timeEl = document.getElementById('ty-time');
  var meetEl = document.getElementById('ty-meet');
  var meetFallbackEl = document.getElementById('ty-meet-fallback');

  if (!assessmentId) {
    console.warn('[THANK_YOU] Missing assessmentId; showing safe fallback.');
    return;
  }

  if (!/^[0-9a-f-]{36}$/i.test(assessmentId)) {
    console.warn('[THANK_YOU] Invalid assessment reference.');
    return;
  }

  fetch('https://app.soypatricialoaiza.com/api/appointment-confirmation?assessmentId=' + encodeURIComponent(assessmentId), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    credentials: 'omit',
    cache: 'no-store'
  })
    .then(function (response) {
      if (!response.ok) throw new Error('Appointment details unavailable');
      return response.json();
    })
    .then(function (data) {
      if (!data || typeof data !== 'object') throw new Error('Invalid appointment response');

      if (firstNameEl && data.firstName) firstNameEl.textContent = ', ' + data.firstName;
      if (dateEl && data.date) dateEl.textContent = data.date;
      if (timeEl && data.time) timeEl.textContent = data.time + ' · ' + (data.timezone || 'Hora local');

      if (data.durationMinutes) {
        var durationEl = document.querySelector('.ty-detail:nth-child(3) .ty-detail-value');
        if (durationEl) durationEl.textContent = data.durationMinutes + ' minutos';
      }

      if (meetEl && meetFallbackEl && data.meetingUrl && /^https:\/\//i.test(data.meetingUrl)) {
        meetEl.href = data.meetingUrl;
        meetEl.textContent = 'Abrir reunión de Google Meet';
        meetEl.hidden = false;
        meetFallbackEl.hidden = true;
      }
    })
    .catch(function () {
      if (dateEl) dateEl.textContent = 'Consulta la invitación enviada a tu correo';
      if (timeEl) timeEl.textContent = 'Consulta la invitación enviada a tu correo';
      console.error('[THANK_YOU] Could not load appointment details.');
    });
})();
