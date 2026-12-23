(function () {
  'use strict';

  var params = new URLSearchParams(window.location.search);
  var assessmentId = (params.get('assessmentId') || '').trim();
  var firstNameEl = document.getElementById('ty-first-name');
  var dateEl = document.getElementById('ty-date');
  var timeEl = document.getElementById('ty-time');
  var meetEl = document.getElementById('ty-meet');
  var meetFallbackEl = document.getElementById('ty-meet-fallback');

  // Ensure hidden attributes override component display styles.
  var hiddenStyle = document.createElement('style');
  hiddenStyle.textContent = '[hidden]{display:none!important}';
  document.head.appendChild(hiddenStyle);

  if (!assessmentId || !/^[0-9a-f-]{36}$/i.test(assessmentId)) {
    console.warn('[THANK_YOU] Missing or invalid assessment reference.');
    return;
  }

  function calendarLocalDate(iso) {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(new Date(iso));
    var values = {};
    parts.forEach(function (part) { values[part.type] = part.value; });
    return values.year + values.month + values.day + 'T' + values.hour + values.minute + values.second;
  }

  function escapeIcs(value) {
    return String(value || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
  }

  function addCalendarActions(data) {
    if (!data.startDateTime || !data.endDateTime) return;
    var anchor = document.querySelector('.ty-confirmation-card') || document.querySelector('.ty-confirmation') || document.body;
    if (!anchor || document.getElementById('ty-calendar-actions')) return;

    var title = data.eventTitle || 'Sesión de Diagnóstico | Patricia Loaiza';
    var startLocal = calendarLocalDate(data.startDateTime);
    var endLocal = calendarLocalDate(data.endDateTime);
    var dates = startLocal + '/' + endLocal;
    var description = 'Sesión de diagnóstico CREA Y MONETIZA con Patricia Loaiza.' +
      (data.meetingUrl ? '\\nGoogle Meet: ' + data.meetingUrl : '');
    var googleUrl = 'https://calendar.google.com/calendar/render?action=TEMPLATE' +
      '&text=' + encodeURIComponent(title) +
      '&dates=' + encodeURIComponent(dates) +
      '&ctz=' + encodeURIComponent('America/Bogota') +
      '&details=' + encodeURIComponent(description) +
      (data.meetingUrl ? '&location=' + encodeURIComponent(data.meetingUrl) : '');
    var outlookUrl = 'https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose' +
      '&rru=addevent&subject=' + encodeURIComponent(title) +
      '&startdt=' + encodeURIComponent(data.startDateTime) +
      '&enddt=' + encodeURIComponent(data.endDateTime) +
      '&body=' + encodeURIComponent(description) +
      (data.meetingUrl ? '&location=' + encodeURIComponent(data.meetingUrl) : '');

    var style = document.createElement('style');
    style.textContent = [
      '#ty-calendar-actions{display:flex;flex-wrap:wrap;gap:10px;margin:16px 0 8px}',
      '#ty-calendar-actions a,#ty-calendar-actions button{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:11px 16px;border:0;border-radius:7px;background:#141414;color:#fff!important;font:600 13px Inter,Arial,sans-serif;text-decoration:none!important;cursor:pointer}',
      '#ty-calendar-actions a:first-child{background:#E40714}',
      '#ty-calendar-actions a:focus-visible,#ty-calendar-actions button:focus-visible{outline:3px solid #E40714;outline-offset:3px}',
      '@media(max-width:600px){#ty-calendar-actions{flex-direction:column}#ty-calendar-actions a,#ty-calendar-actions button{width:100%}}'
    ].join('');
    document.head.appendChild(style);

    var wrap = document.createElement('div');
    wrap.id = 'ty-calendar-actions';
    wrap.setAttribute('aria-label', 'Añadir la cita a tu calendario');

    var google = document.createElement('a');
    google.href = googleUrl;
    google.target = '_blank';
    google.rel = 'noopener noreferrer';
    google.textContent = 'Añadir a Google Calendar';

    var outlook = document.createElement('a');
    outlook.href = outlookUrl;
    outlook.target = '_blank';
    outlook.rel = 'noopener noreferrer';
    outlook.textContent = 'Añadir a Outlook';

    var icsButton = document.createElement('button');
    icsButton.type = 'button';
    icsButton.textContent = 'Descargar evento (.ics)';
    icsButton.addEventListener('click', function () {
      var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\\.\\d{3}/, '');
      var ics = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Patricia Loaiza//CREA Y MONETIZA//ES',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        'UID:' + assessmentId + '@soypatricialoaiza.com',
        'DTSTAMP:' + stamp,
        'DTSTART;TZID=America/Bogota:' + startLocal,
        'DTEND;TZID=America/Bogota:' + endLocal,
        'SUMMARY:' + escapeIcs(title),
        'DESCRIPTION:' + escapeIcs(description),
        data.meetingUrl ? 'URL:' + data.meetingUrl : '',
        data.meetingUrl ? 'LOCATION:' + escapeIcs(data.meetingUrl) : '',
        'END:VEVENT',
        'END:VCALENDAR'
      ].filter(Boolean).join('\\r\\n');
      var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url;
      link.download = 'sesion-diagnostico-patricia-loaiza.ics';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    wrap.appendChild(google);
    wrap.appendChild(outlook);
    wrap.appendChild(icsButton);
    var meetingBlock = meetEl && meetEl.closest('.ty-detail');
    if (meetingBlock && meetingBlock.parentNode) {
      meetingBlock.insertAdjacentElement('afterend', wrap);
    } else {
      anchor.appendChild(wrap);
    }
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
      addCalendarActions(data);
    })
    .catch(function () {
      if (dateEl) dateEl.textContent = 'Consulta la invitación enviada a tu correo';
      if (timeEl) timeEl.textContent = 'Consulta la invitación enviada a tu correo';
      console.error('[THANK_YOU] Could not load appointment details.');
    });
})();
