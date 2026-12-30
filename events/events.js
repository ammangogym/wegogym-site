// WeGoGym events: next dates in London time, the week strip and its day list, the scrolling rows, the filtered all-events page
// with its map, Add to calendar and Share. Without JavaScript every page still reads correctly.
(function () {
  "use strict";
  function londonNow() {
    var p = {};
    try {
      new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" })
        .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      return new Date(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    } catch (e) { return new Date(); }
  }
  var now = londonNow();
  var today0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  function hm(s) { return s.split(":").map(Number); }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  // A rule can list breaks the organiser has announced: "paused": [{"from": "2026-12-18", "to": "2027-01-11"}] (both days included).
  function pausedOn(r, day) { return (r.paused || []).some(function (p) { return day >= p.from && day <= p.to; }); }
  // A fortnightly rule has "every": 2 and "from": the date of one session; the weeks in between are off.
  function inPhase(r, day) {
    if (!r.every) return true;
    var a = r.from.split("-"), b = day.split("-");
    var weeks = Math.round((Date.UTC(+b[0], +b[1] - 1, +b[2]) - Date.UTC(+a[0], +a[1] - 1, +a[2])) / 6048e5);
    return ((weeks % r.every) + r.every) % r.every === 0;
  }
  // The next week of sessions (two weeks for a fortnightly rule), or the next "days" days, that have not finished yet, soonest first.
  function occurrences(rules, days) {
    var out = [];
    rules.forEach(function (r) {
      var a = hm(r.time), b = r.end ? hm(r.end) : [a[0] + 1, a[1]];
      for (var i = 0; i < (days || 7 * (r.every || 1) + 1); i++) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, a[0], a[1]);
        var end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, b[0], b[1]);
        if (d.getDay() === r.weekday && end >= now && inPhase(r, iso(d)) && !pausedOn(r, iso(d))) out.push(d);
      }
    });
    return out.sort(function (x, y) { return x - y; });
  }
  function dayDiff(d) { return Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - today0) / 864e5); }
  function dayLabel(d) {
    var n = dayDiff(d);
    if (n === 0) return "Today";
    if (n === 1) return "Tomorrow";
    return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  }
  function timeLabel(d) {
    var h = d.getHours(), m = d.getMinutes();
    return (h % 12 || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? "am" : "pm");
  }
  // England bank holidays, plus Christmas Eve, Boxing Day and New Year's Eve. Events still show on these days; their event pages show the holiday check pop-up.
  // Add the next years here before this runs out.
  var BANK_HOLIDAYS = ["2026-12-24", "2026-12-25", "2026-12-26", "2026-12-28", "2026-12-31", "2027-01-01", "2027-03-26", "2027-03-29", "2027-05-03", "2027-05-31", "2027-08-30", "2027-12-24", "2027-12-25", "2027-12-26", "2027-12-27", "2027-12-28", "2027-12-31",
    "2028-01-03", "2028-04-14", "2028-04-17", "2028-05-01", "2028-05-29", "2028-08-28", "2028-12-24", "2028-12-25", "2028-12-26", "2028-12-31"];
  function rulesOf(el) { try { return JSON.parse(el.getAttribute("data-rules")); } catch (e) { return []; } }

  // Cards
  document.querySelectorAll(".ev-card[data-rules]").forEach(function (card) {
    var occ = occurrences(rulesOf(card));
    card._occ = occ;
    if (!occ.length) return;
    var d = occ[0];
    card.setAttribute("data-next", d.getTime());
    var short = card.querySelector(".ev-next-short");
    if (short) short.textContent = dayLabel(d) + ", " + timeLabel(d);
  });

  // Event page: next date, booking bar
  var next = document.querySelector(".ev-next");
  if (next) {
    var occ = occurrences(rulesOf(next));
    if (occ.length) {
      var d = occ[0];
      var repeat = document.querySelector(".ev-repeat");
      var schedule = next.textContent;
      next.textContent = (dayDiff(d) <= 1 ? dayLabel(d) + ", " : "") + d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + " at " + timeLabel(d);
      if (repeat) repeat.textContent = schedule.replace(/^Every/, "Repeats every");
      var bar = document.querySelector(".ev-next-cta");
      if (bar) bar.textContent = "Next: " + dayLabel(d) + ", " + timeLabel(d);
    } else {
      // No session in the next week because of an announced break: say so, with the day sessions return.
      var t = iso(today0), off = null;
      rulesOf(next).forEach(function (r) { (r.paused || []).forEach(function (p) { if (t >= p.from && t <= p.to) off = p; }); });
      if (off) {
        var q = off.to.split("-"), back = new Date(+q[0], +q[1] - 1, +q[2] + 1);
        next.textContent = "On a break, back on " + back.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
        var bar2 = document.querySelector(".ev-next-cta");
        if (bar2) bar2.textContent = "On a break, back " + back.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
      }
    }
  }

  // Event page: holiday check. Shown from 15 December to 10 January and on bank holidays, or when the visitor picked such a date
  // on All events (the link then carries ?date=). Once dismissed it stays away for that page and date in this browser tab.
  function xmas(day) { var md = day.slice(5); return md >= "12-15" || md <= "01-10"; }
  function inHolidays(day) { return xmas(day) || BANK_HOLIDAYS.indexOf(day) > -1; }
  if (next && window.HTMLDialogElement) {
    var picked = new URLSearchParams(location.search).get("date") || "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(picked)) picked = "";
    var seenKey = "ev-hol:" + location.pathname + picked, seen = false;
    try { seen = sessionStorage.getItem(seenKey) === "1"; } catch (e) {}
    if (!seen && (inHolidays(iso(today0)) || (picked && inHolidays(picked)))) {
      var nice = function (day) { var q = day.split("-"); return new Date(+q[0], +q[1] - 1, +q[2]).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); };
      var hostEl = document.querySelector(".ev-host-name"), cta = document.querySelector(".ev-cta-btn");
      var breaks = [];
      rulesOf(next).forEach(function (r) { (r.paused || []).forEach(function (p) { if (p.to >= iso(today0) && breaks.indexOf(p.from + p.to) < 0) breaks.push(p.from + p.to); }); });
      var dlg = document.createElement("dialog");
      dlg.className = "ev-holcheck";
      dlg.setAttribute("aria-labelledby", "ev-holcheck-h");
      var h = document.createElement("h2"); h.id = "ev-holcheck-h"; h.textContent = "Check before you go";
      var p1 = document.createElement("p");
      var when = picked && inHolidays(picked) ? picked : iso(today0);
      p1.textContent = (picked ? "You picked " + nice(picked) + ". " : "") + (xmas(when) ? "Many clubs pause or change their times over Christmas and New Year." :
        (when === iso(today0) ? "Today" : "That day") + " is a bank holiday, when many clubs pause or change their times.");
      dlg.appendChild(h); dlg.appendChild(p1);
      breaks.forEach(function (b) {
        var pb = document.createElement("p"); pb.className = "ev-holcheck-break";
        var from = b.slice(0, 10), to = b.slice(10);
        pb.textContent = (picked && picked >= from && picked <= to ? "No session on the day you picked: " : "") +
          "the organiser has announced a break, with no sessions from " + nice(from) + " to " + nice(to) + ".";
        pb.textContent = pb.textContent.charAt(0).toUpperCase() + pb.textContent.slice(1);
        dlg.appendChild(pb);
      });
      var p2 = document.createElement("p");
      p2.textContent = "Please confirm with " + (hostEl ? hostEl.textContent.trim() : "the organiser") + " that it runs on the day you plan to go.";
      dlg.appendChild(p2);
      var btns = document.createElement("div"); btns.className = "ev-holcheck-btns";
      if (cta) { var go = document.createElement("a"); go.href = cta.href; go.target = "_blank"; go.rel = "noopener"; go.className = "ev-holcheck-go"; go.textContent = "Check with the organiser"; if (cta.dataset.age) go.dataset.age = cta.dataset.age; btns.appendChild(go); }
      var ok = document.createElement("button"); ok.type = "button"; ok.textContent = "Got it";
      ok.addEventListener("click", function () { dlg.close(); });
      btns.appendChild(ok); dlg.appendChild(btns);
      dlg.addEventListener("close", function () { try { sessionStorage.setItem(seenKey, "1"); } catch (e) {} });
      document.body.appendChild(dlg);
      dlg.showModal();
      ok.focus();
    }
  }

  // Event page: an event with an age limit asks the visitor to confirm it before sending them to the organiser.
  document.addEventListener("click", function (ev) {
    var a = ev.target.closest && ev.target.closest("a[data-age]");
    if (!a || !window.HTMLDialogElement) return;
    ev.preventDefault();
    var open = document.querySelector("dialog[open]"); if (open) open.close();
    var dlg = document.createElement("dialog"), age = a.dataset.age;
    dlg.className = "ev-holcheck";
    dlg.setAttribute("aria-labelledby", "ev-age-h");
    var h = document.createElement("h2"); h.id = "ev-age-h"; h.textContent = "This event is for ages " + age + "+";
    var p = document.createElement("p"); p.textContent = "The organiser runs it for people aged " + age + " and over. Please confirm this before you go on.";
    var btns = document.createElement("div"); btns.className = "ev-holcheck-btns";
    var go = document.createElement("a"); go.href = a.href; go.target = "_blank"; go.rel = "noopener"; go.className = "ev-holcheck-go";
    go.textContent = "I'm " + age + " or over, continue";
    go.addEventListener("click", function () { dlg.close(); });
    var no = document.createElement("button"); no.type = "button"; no.textContent = "Go back";
    no.addEventListener("click", function () { dlg.close(); });
    btns.appendChild(go); btns.appendChild(no);
    dlg.appendChild(h); dlg.appendChild(p); dlg.appendChild(btns);
    dlg.addEventListener("close", function () { dlg.remove(); });
    document.body.appendChild(dlg);
    dlg.showModal();
    no.focus();
  });

  // Share
  var share = document.querySelector("[data-share]");
  if (share) share.addEventListener("click", function () {
    var label = share.querySelector("[data-share-label]");
    var data = { title: document.title, url: location.href };
    if (navigator.share) { navigator.share(data).catch(function () {}); return; }
    function copied() { label.textContent = "Link copied"; setTimeout(function () { label.textContent = "Share"; }, 2500); }
    function manual() { window.prompt("Copy this link", location.href); }
    if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(copied, manual); else manual();
  });

  // Add to calendar: a weekly repeating .ics, one entry per session time, in London time
  var cal = document.querySelector("[data-ics]");
  if (cal) cal.addEventListener("click", function () {
    var info; try { info = JSON.parse(cal.getAttribute("data-ics")); } catch (e) { return; }
    function pad(n) { return String(n).padStart(2, "0"); }
    function stamp(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(d.getHours()) + pad(d.getMinutes()) + "00"; }
    function esc(s) { return String(s).replace(/[\\,;]/g, function (c) { return "\\" + c; }).replace(/\n/g, "\\n"); }
    var lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//WeGoGym//Events//EN", "CALSCALE:GREGORIAN",
      "BEGIN:VTIMEZONE", "TZID:Europe/London",
      "BEGIN:DAYLIGHT", "TZOFFSETFROM:+0000", "TZOFFSETTO:+0100", "TZNAME:BST", "DTSTART:19700329T010000", "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU", "END:DAYLIGHT",
      "BEGIN:STANDARD", "TZOFFSETFROM:+0100", "TZOFFSETTO:+0000", "TZNAME:GMT", "DTSTART:19701025T020000", "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU", "END:STANDARD",
      "END:VTIMEZONE"];
    var made = new Date();
    info.rules.forEach(function (r, i) {
      var first = occurrences([{ weekday: r.wd, time: r.t, end: r.end, every: r.every, from: r.start }])[0];
      if (!first) return;
      var b = r.end ? hm(r.end) : [first.getHours() + 1, first.getMinutes()];
      var end = new Date(first.getFullYear(), first.getMonth(), first.getDate(), b[0], b[1]);
      lines.push("BEGIN:VEVENT", "UID:" + info.url.replace(/\W+/g, "-") + "-" + i + "@wegogym.club",
        "DTSTAMP:" + made.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""),
        "DTSTART;TZID=Europe/London:" + stamp(first), "DTEND;TZID=Europe/London:" + stamp(end),
        "RRULE:FREQ=WEEKLY;" + (r.every ? "INTERVAL=" + r.every + ";" : "") + "BYDAY=" + r.d, "SUMMARY:" + esc(info.title), "LOCATION:" + esc(info.loc),
        "DESCRIPTION:" + esc("Free. Check with the organiser before you go: " + info.url), "URL:" + info.url, "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    // Fold lines longer than 75 bytes, as the calendar standard requires
    function fold(l) {
      var out = [], cur = "", n = 0, enc = new TextEncoder();
      Array.from(l).forEach(function (ch) {
        var b = enc.encode(ch).length;
        if (n + b > (out.length ? 74 : 75)) { out.push(cur); cur = ""; n = 0; }
        cur += ch; n += b;
      });
      out.push(cur);
      return out.join("\r\n ");
    }
    var blob = new Blob([lines.map(fold).join("\r\n") + "\r\n"], { type: "text/calendar" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = info.url.split("/").filter(Boolean).pop() + ".ics";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
  });

  // ---- Page layout ----
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function soonest(a, b) { return (a._occ && a._occ[0] || 9e15) - (b._occ && b._occ[0] || 9e15); }
  function fromIso(day) { var p = day.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function dayName(d) { return dayDiff(d) === 0 ? "Today" : dayDiff(d) === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "long" }); }
  function longDay(d) { return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); }
  function plural(n) { return n + (n === 1 ? " event" : " events"); }
  var quick = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

  // Event page: the booking bar steps in once the main button has scrolled away (on a phone it is always there)
  var bar = $(".ev-bookbar"), mainBtn = $(".ev-top .ev-cta-btn");
  if (bar && window.IntersectionObserver) new IntersectionObserver(function (es) {
    bar.hidden = es[0].isIntersecting;
  }).observe(mainBtn);
  $$(".ev-tiles").forEach(function (list) { $$(".ev-card", list).sort(soonest).forEach(function (li) { list.appendChild(li); }); });

  var source = $("[data-source]");
  if (!source) return;
  var cards = $$(".ev-card", source).sort(soonest);

  // A copy of an event's row for one session: "when" is the text in its time slot, "day" goes on the link when the visitor picked that day
  function rowFor(card, when, day) {
    var li = card.cloneNode(true);
    li._card = card;
    $(".ev-row-time", li).textContent = when;
    if (day) $("a", li).href += "?date=" + day;
    return li;
  }

  // Arrows over the ends of a scrolling row, each shown only when that side has more to scroll to. "step" is how much of the row's width one press moves.
  function withArrows(row, step) {
    var arrows = $$("[data-rail]", row.parentNode);
    var update = function () {
      var left = row.scrollLeft, most = row.scrollWidth - row.clientWidth;
      arrows.forEach(function (btn) {
        var more = btn.dataset.rail < 0 ? left > 4 : left < most - 4;
        if (!more && document.activeElement === btn) row.focus({ preventScroll: true });
        btn.hidden = !more;
      });
    };
    arrows.forEach(function (btn) {
      btn.addEventListener("click", function () { row.scrollBy({ left: +btn.dataset.rail * row.clientWidth * step, behavior: quick }); });
    });
    row.addEventListener("scroll", update, { passive: true });
    new ResizeObserver(update).observe(row);
  }

  // ---------- Events page ----------
  var strip = $(".ev-strip");
  if (strip) {
    var panel = $(".ev-daypanel"), week = [];   // 14 days: seven in view, the next seven a scroll away
    for (var i = 0; i < 14; i++) {
      var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
      week.push({ day: day, sessions: [] });
    }
    cards.forEach(function (c) {
      var occ = occurrences(rulesOf(c), week.length);
      week.forEach(function (w, n) {
        var d = occ.filter(function (x) { return dayDiff(x) === n; })[0];
        if (d) w.sessions.push({ card: c, at: d });
      });
    });
    // "This week" is the first seven days; paused events have no session in them, so they are not counted
    $("[data-week-count]").textContent = cards.filter(function (c) { return week.slice(0, 7).some(function (w) { return w.sessions.some(function (s) { return s.card === c; }); }); }).length;
    week.forEach(function (w) { w.sessions.sort(function (a, b) { return a.at - b.at; }); });
    var showDay = function (w) {
      $$("button", strip).forEach(function (b, n) { b.setAttribute("aria-pressed", week[n] === w ? "true" : "false"); });
      panel.innerHTML = "";
      var key = iso(w.day), picked = dayDiff(w.day) ? key : "", n = w.sessions.length;
      var head = el("div", "ev-head"), all = el("a", "", n > 1 ? "See all " + n : "See all events");
      head.appendChild(el("h2", "", (dayDiff(w.day) < 2 ? dayName(w.day) + ", " : "") + longDay(w.day)));
      all.href = "/events/all/?day=" + key;
      head.appendChild(all); panel.appendChild(head);
      if (!n) { panel.appendChild(el("p", "", "Nothing listed for this day. Try another one.")); return; }
      // Lead with the next session to start; one already under way goes in the list
      var lead = w.sessions.filter(function (s) { return s.at >= now; })[0] || w.sessions[0];
      var box = el("div", "ev-dayset-lead"), a = el("a", "ev-leadcard"), src = $("a", lead.card), img = el("img");
      a.href = src.getAttribute("href") + (picked ? "?date=" + picked : "");
      img.src = lead.card.dataset.photo; img.alt = ""; a.appendChild(img);
      a.appendChild(el("span", "ev-row-time", timeLabel(lead.at)));
      a.appendChild(el("h3", "", $(".ev-card-title", src).textContent));
      a.appendChild(el("span", "ev-card-host", $(".ev-card-host", src).textContent));
      a.appendChild(el("span", "ev-card-where", $(".ev-card-where", src).textContent));
      box.appendChild(a);
      var ul = el("ul", "ev-rows");
      w.sessions.filter(function (s) { return s !== lead; }).forEach(function (s) { ul.appendChild(rowFor(s.card, timeLabel(s.at), picked)); });
      if (ul.children.length) box.appendChild(ul);
      panel.appendChild(box);
      // The list scrolls inside its own height; its scrollbar sits in the margin and shows only while it is moving
      ul.style.marginRight = ul.clientWidth - ul.offsetWidth + "px";
      var idle;
      ul.addEventListener("scroll", function () {
        ul.classList.add("is-scrolling"); clearTimeout(idle);
        idle = setTimeout(function () { ul.classList.remove("is-scrolling"); }, 900);
      }, { passive: true });
    };
    week.forEach(function (w) {
      var b = el("button"), n = w.sessions.length, c = el("em");
      b.type = "button";
      b.setAttribute("aria-label", (dayDiff(w.day) === 0 ? "Today, " : "") + longDay(w.day) + ", " + plural(n));
      b.appendChild(el("span", "", dayDiff(w.day) === 0 ? "Today" : w.day.toLocaleDateString("en-GB", { weekday: "short" })));
      b.appendChild(el("b", "", w.day.getDate()));
      c.style.fontStyle = "normal"; c.textContent = n; c.appendChild(el("i", "", n === 1 ? " event" : " events")).style.fontStyle = "normal";
      b.appendChild(c);
      b.addEventListener("click", function () { showDay(w); });
      strip.appendChild(b);
    });
    showDay(week.filter(function (w) { return w.sessions.length; })[0] || week[0]);
    withArrows(strip, 1);

    // The two rows skip anything already on the page above them
    var used = $$(".ev-daypanel a[href*='/events/']").map(function (a) { return a.pathname; });
    $$("[data-rail-list]").forEach(function (rail) {
      var n = 0;
      $$(".ev-card", rail).sort(soonest).forEach(function (li) {
        var path = $("a", li).pathname;
        if (n >= 10 || used.indexOf(path) > -1 || !(li._occ || []).length) { li.remove(); return; }
        used.push(path); n++; rail.appendChild(li);
      });
      withArrows(rail, .8);
    });
    return;
  }

  // ---------- All events: one state, drawn as a list of days or as a map with its list ----------
  var params = new URLSearchParams(location.search);
  var state = { view: "list", q: "", when: "all", cat: "all", region: "all", host: "" };   // when: all, today, tomorrow, weekend or 2026-12-26
  var found = [];                                                                          // [{ card, dates }], soonest first
  var isDate = function (v) { return /^\d{4}-\d{2}-\d{2}$/.test(v); };
  var daysBox = $(".ev-days"), split = $(".ev-split"), dateInput = $("#ev-date"), search = $("#ev-search"), clear = $(".ev-clear");
  dateInput.min = iso(today0);

  function datesFor(card) {
    var occ = card._occ || [], w = state.when;
    if (isDate(w)) {
      var wd = fromIso(w).getDay();
      return rulesOf(card).filter(function (r) { return r.weekday === wd && inPhase(r, w) && !pausedOn(r, w); }).map(function (r) {
        var d = fromIso(w), t = hm(r.time); d.setHours(t[0], t[1]); return d;
      }).sort(function (a, b) { return a - b; });
    }
    if (w === "today") return occ.filter(function (d) { return dayDiff(d) === 0; });
    if (w === "tomorrow") return occ.filter(function (d) { return dayDiff(d) === 1; });
    if (w === "weekend") { var toSun = (7 - today0.getDay()) % 7; return occ.filter(function (d) { return d.getDay() % 6 === 0 && dayDiff(d) <= toSun; }); }
    var week = occ.filter(function (d) { return dayDiff(d) < 7; });
    return week.length ? week : occ.slice(0, 1);
  }
  function find() {
    var words = state.q.trim().toLowerCase().split(/\s+/);
    found = cards.filter(function (c) {
      var s = c.dataset;
      return words.every(function (w) { return s.q.indexOf(w) > -1; }) && (state.cat === "all" || s.cats.split(" ").indexOf(state.cat) > -1) &&
        (state.region === "all" || s.region === state.region) && (!state.host || s.host === state.host);
    }).map(function (c) { return { card: c, dates: datesFor(c) }; })
      .filter(function (f) { return f.dates.length || state.when === "all"; })   // an event on an announced break still shows under Any day
      .sort(function (a, b) { return (a.dates[0] || 9e15) - (b.dates[0] || 9e15); });
  }

  function dayGroup(big, title, small, rows) {
    var s = el("section", "ev-day-group"), h = el("h2"), ul = el("ul", "ev-rows");
    if (big) h.appendChild(el("b", "", big));
    h.appendChild(el("span", "", title)); h.appendChild(el("small", "", small));
    rows.forEach(function (r) { ul.appendChild(r); });
    s.appendChild(h); s.appendChild(ul); daysBox.appendChild(s);
  }
  function drawList() {
    var by = {}, resting = [], day = isDate(state.when) ? state.when : "";
    found.forEach(function (f) {
      if (!f.dates.length) resting.push(rowFor(f.card, "Paused"));
      f.dates.forEach(function (d) { (by[iso(d)] = by[iso(d)] || []).push({ at: d, card: f.card }); });
    });
    daysBox.innerHTML = "";
    Object.keys(by).sort().forEach(function (k) {
      var d = fromIso(k), list = by[k].sort(function (a, b) { return a.at - b.at; });
      dayGroup(d.getDate(), dayName(d), (dayDiff(d) < 2 ? d.toLocaleDateString("en-GB", { weekday: "long" }) + ", " : dayDiff(d) > 6 ? d.toLocaleDateString("en-GB", { month: "long" }) + ", " : "") + plural(new Set(list.map(function (s) { return s.card; })).size),
        list.map(function (s) { return rowFor(s.card, timeLabel(s.at), day); }));
    });
    if (resting.length) dayGroup("", "On a break", "The organiser has paused these", resting);
  }

  // ---------- Map ----------
  var mapBox = $(".ev-mapview"), side = $(".ev-side"), sideList = $(".ev-side-list"), sideEmpty = $(".ev-side-empty");
  var wide = matchMedia("(min-width: 900px)"), map, pins, pop, popT, picked = null, lit = null, loading = false, splitZoom, quietUntil = 0;
  // Category icons: Tabler Icons (MIT, tabler.io/icons), except yoga
  var CAT_ICON = {
    running: '<circle cx="13" cy="4" r="1"/><path d="M4 17l5 1l.75-1.5M15 21v-4l-4-3l1-6M7 12V9l5-1l3 3l3 1"/>',
    walking: '<circle cx="13" cy="4" r="1"/><path d="M7 21l3-4M16 21l-2-4l-3-3l1-6M6 12l2-3l4-1l3 3l3 1"/>',
    fitness: '<path d="M2 12h1M6 8H4a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2M6 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1zM9 12h6M15 7v10a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-1a1 1 0 0 0-1 1zM18 8h2a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M22 12h-1"/>',
    // Tree pose: standing on one leg, other foot at the knee, hands joined above the head
    yoga: '<circle class="dot" cx="12" cy="5.5" r="1.8"/><path d="M12 9L6.5 6.5L11 1.5M12 9l5.5-2.5L13 1.5M12 9v5.5M12 14.5V22M12 14.5l5.5 1l-5 3"/>',
    skating: '<path d="M5.905 5h3.418a1 1 0 0 1 .928.629l1.143 2.856a3 3 0 0 0 2.207 1.83l4.717.926a2.084 2.084 0 0 1 1.682 2.045v.714a1 1 0 0 1-1 1H5.105a1 1 0 0 1-1-1.1l.8-8a1 1 0 0 1 1-.9z"/><circle cx="8" cy="17" r="2"/><circle cx="16" cy="17" r="2"/>',
    wellness: '<path d="M5 21c.5-4.5 2.5-8 7-10"/><path d="M9 18c6.218 0 10.5-3.288 11-12v-2h-4.014c-9 0-11.986 4-12 9c0 1 0 3 2 5h3z"/>',
    sport: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4.76 3.45L15 16H9l-1.76-5.55zM12 7V3m3 13l2.5 3m-.74-8.55l3.74-1.45m-11.44 7.05L6.5 19m.74-8.55L3.5 9"/>'
  };
  function pinText(f) {
    var d = f.dates[0];
    if (!d) return "Paused";
    return isDate(state.when) || dayDiff(d) === 0 ? timeLabel(d) : d.toLocaleDateString("en-GB", { weekday: "short" });
  }
  function rowText(f) { return f.dates[0] ? dayLabel(f.dates[0]) + ", " + timeLabel(f.dates[0]) : "Paused by the organiser"; }
  // On a wide screen event links open in a new tab, so the map stays where you left it
  function mapRow(f) {
    var li = rowFor(f.card, rowText(f), isDate(state.when) ? state.when : "");
    if (wide.matches) { $("a", li).target = "_blank"; $("a", li).rel = "noopener"; }
    li._f = f;
    return li;
  }
  // Light up an event's pin, or the bubble it is inside
  function light(f) {
    $$(".is-lit", mapBox).forEach(function (n) { n.classList.remove("is-lit"); });
    lit = f;
    var top = f && pins.getVisibleParent(f.marker), node = top && top.getElement();
    if (node) node.classList.add("is-lit");
  }
  function pick(f, scroll) {
    picked = f;
    $$(".ev-row", sideList).forEach(function (li) {
      var on = !!f && li._f === f;
      li.classList.toggle("is-picked", on);
      if (on && scroll) {
        quietUntil = Date.now() + 700;
        if (wide.matches) sideList.scrollTo({ top: li.offsetTop - sideList.offsetTop - 80, behavior: quick });
        else sideList.scrollTo({ left: li.offsetLeft - (sideList.clientWidth - li.offsetWidth) / 2, behavior: quick });
      }
    });
    light(f);
  }
  function peek(f) { clearTimeout(popT); pop.setLatLng(f.marker.getLatLng()).setContent($("a", mapRow(f))).openOn(map); }
  function unpeek() { clearTimeout(popT); popT = setTimeout(function () { map.closePopup(pop); }, 250); }
  function trayHeight() { return wide.matches ? 0 : side.offsetHeight; }

  // The list is whatever the visible part of the map holds, soonest first: zoom in and it gets shorter
  function drawSide() {
    if (!map || state.view !== "map") return;
    var s = map.getSize(), box = L.latLngBounds(map.containerPointToLatLng([0, 0]), map.containerPointToLatLng([s.x, s.y - trayHeight()]));
    var here = found.filter(function (f) { return box.contains(f.marker.getLatLng()); });
    var same = here.length === sideList.children.length && here.every(function (f, i) { return sideList.children[i]._f === f; });
    $("[data-side-count]").textContent = plural(here.length) + " on this map";
    if (!same) {
      sideList.innerHTML = ""; sideList.scrollTo(0, 0);
      here.forEach(function (f) { sideList.appendChild(mapRow(f)); });
    }
    sideList.hidden = !here.length; sideEmpty.hidden = !!here.length || !found.length;
    if (here.indexOf(picked) < 0) picked = null;
    if (!wide.matches && !picked && here.length) pick(here[0], false); else pick(picked, !same);
  }
  function fit(all) {
    if (!found.length) return;
    if (!wide.matches && !all && found.length === cards.length) { map.setView([51.503, -0.1], 11.8, { animate: false }); return; }
    map.fitBounds(found.map(function (f) { return f.marker.getLatLng(); }), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 40 + trayHeight()], maxZoom: 15, animate: false });
  }
  function drawPins() {
    pins.clearLayers(); map.closePopup(); picked = null;
    found.forEach(function (f) {
      var s = f.card.dataset, name = $(".ev-card-title", f.card).textContent, m = f.marker = L.marker([+s.lat, +s.lng], { title: wide.matches ? "" : name, alt: name,
        icon: L.divIcon({ className: "ev-mpin", iconSize: [0, 0], html: '<span class="ev-pin"><svg viewBox="0 0 24 24" aria-hidden="true">' + (CAT_ICON[s.cat] || "") + "</svg>" + pinText(f) + "</span>" }) });
      m.on("add", function () { m.getElement().setAttribute("aria-label", name + ", " + rowText(f)); });
      m.on("click", function () { pick(f, true); if (wide.matches) peek(f); });
      m.on("mouseover", function () { if (wide.matches) { peek(f); hot(f); light(f); } });
      m.on("mouseout", function () { if (wide.matches) { unpeek(); hot(null); light(picked); } });
      pins.addLayer(m);
    });
    fit(); drawSide();
  }
  function hot(f) { $$(".ev-row", sideList).forEach(function (li) { li.classList.toggle("is-hot", !!f && li._f === f); }); }
  sideList.addEventListener("mouseover", function (e) { var li = e.target.closest(".ev-row"); if (li && wide.matches && lit !== li._f) light(li._f); });
  sideList.addEventListener("mouseleave", function () { if (wide.matches && map) light(picked); });
  sideList.addEventListener("focusin", function (e) { var li = e.target.closest(".ev-row"); if (li) light(li._f); });
  // Phone: the card you swipe to lights its pin
  var swipeT;
  sideList.addEventListener("scroll", function () {
    if (wide.matches || Date.now() < quietUntil) return;
    clearTimeout(swipeT);
    swipeT = setTimeout(function () {
      var mid = sideList.scrollLeft + sideList.clientWidth / 2, best = null, gap = 1e9;
      $$(".ev-row", sideList).forEach(function (li) { var g = Math.abs(li.offsetLeft + li.offsetWidth / 2 - mid); if (g < gap) { gap = g; best = li; } });
      if (best && best._f !== picked) pick(best._f, false);
    }, 90);
  }, { passive: true });
  $("[data-fit]").addEventListener("click", function () { fit(true); });

  function load(tag, url, sri, done) {
    var n = document.createElement(tag);
    if (tag === "link") { n.rel = "stylesheet"; n.href = url; } else { n.src = url; n.onload = done; n.onerror = function () { loading = false; mapBox.textContent = "The map could not load. Try again later."; }; }
    n.integrity = "sha256-" + sri; n.crossOrigin = "";
    document.head.appendChild(n);
  }
  function loadMap() {
    var U = "https://unpkg.com/";
    load("link", U + "leaflet@1.9.4/dist/leaflet.css", "p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=");
    load("link", U + "leaflet.markercluster@1.5.3/dist/MarkerCluster.css", "YU3qCpj/P06tdPBJGPax0bm6Q1wltfwjsho5TR4+TYc=");
    load("link", U + "maplibre-gl@4.7.1/dist/maplibre-gl.css", "V2sIX92Uh6ZaGSFTKMHghsB85b9toJtmazgG09AI2uk=");
    // Each script needs the one before it
    [["leaflet@1.9.4/dist/leaflet.js", "20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="],
     ["maplibre-gl@4.7.1/dist/maplibre-gl.js", "vpYzxNhw4m+zfxz+XFp3GBZnEUAD6hYgeseFDY2ordE="],
     ["@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js", "WezY0rMnedJPG9Jrh8iJDyfkpueFjZk70X5Nh45tJnc="],
     ["leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js", "Hk4dIpcqOSb0hZjgyvFOP+cEmDXUKKNE/tT542ZbNQg="]
    ].reduceRight(function (next, f) { return function () { load("script", U + f[0], f[1], next); }; }, draw)();
  }
  function startMap() {
    mapBox.textContent = "";
    // Trackpad: two-finger drag pans, pinch (a wheel event with ctrlKey) zooms. Touch screens pinch and drag as usual.
    map = L.map(mapBox, { scrollWheelZoom: false, zoomSnap: 0, maxZoom: 18, zoomControl: false });
    L.control.zoom({ position: "topright" }).addTo(map);
    L.maplibreGL({ style: "https://tiles.openfreemap.org/styles/positron",
      attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>' }).addTo(map);
    mapBox.addEventListener("wheel", function (e) {
      e.preventDefault();
      if (e.ctrlKey) map.setZoomAround(map.mouseEventToContainerPoint(e), map.getZoom() - e.deltaY * 0.02, { animate: false });
      else map.panBy([e.deltaX, e.deltaY], { animate: false });
    }, { passive: false });
    pop = L.popup({ className: "ev-mpop", closeButton: false, autoPan: false, minWidth: 280, maxWidth: 280, offset: [0, -10] });
    mapBox.addEventListener("mouseover", function (e) { if (e.target.closest(".ev-mpop")) clearTimeout(popT); });
    mapBox.addEventListener("mouseout", function (e) { if (e.target.closest(".ev-mpop")) unpeek(); });
    var all = cards.map(function (c) { return [+c.dataset.lat, +c.dataset.lng]; });
    splitZoom = Math.max(wide.matches ? 13 : 14, Math.floor(map.getBoundsZoom(all, false, L.point(40, 40))) + 3);
    pins = L.markerClusterGroup({ showCoverageOnHover: false, zoomToBoundsOnClick: false,
      maxClusterRadius: function (z) { return z < splitZoom ? (wide.matches ? 56 : 80) : 1; },
      iconCreateFunction: function (cl) { var n = cl.getChildCount(), size = n < 5 ? 40 : n < 15 ? 48 : 56; return L.divIcon({ className: "ev-cluster", iconSize: [size, size], html: "<span>" + n + "</span>" }); } });
    pins.on("clusterclick", function (e) {
      var b = e.layer.getBounds(), z = Math.max(map.getZoom() + 1.5, map.getBoundsZoom(b, false, L.point(60, 60 + trayHeight())));
      var c = map.project(b.getCenter(), z = Math.min(17, z)).add([0, trayHeight() / 2]);
      map.setView(map.unproject(c, z), z);
    });
    map.setView([51.507, -0.128], 11);
    pins.addTo(map);
    map.on("moveend", drawSide);
    pins.on("animationend", function () { light(lit); });
    map.on("click", function () { if (wide.matches) pick(null); });
    wide.addEventListener("change", function () { map.invalidateSize(); drawPins(); });
    new ResizeObserver(function () { map.invalidateSize(); }).observe(mapBox);
  }
  function drawMap() {
    if (!(window.L && L.markerClusterGroup && L.maplibreGL)) { if (!loading) { loading = true; mapBox.textContent = "Loading the map…"; loadMap(); } return; }
    if (!map) startMap();
    map.invalidateSize(); drawPins();
  }

  // ---------- Draw and controls ----------
  function draw() {
    find();
    var onMap = state.view === "map";
    document.body.classList.toggle("is-map", onMap);
    $("[data-count]").textContent = found.length;
    $(".ev-empty").hidden = found.length > 0;
    daysBox.hidden = onMap; split.hidden = !onMap;
    $$("[data-view]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.view === state.view ? "true" : "false"); });
    var any = !!state.q;
    $$(".ev-dd").forEach(function (d) {
      var v = state[d.dataset.dd], on = null;
      $$(".ev-chip", d).forEach(function (c) { var is = c.dataset.filter === v; c.setAttribute("aria-pressed", is ? "true" : "false"); if (is) on = c; });
      $(".ev-dd-value", d).textContent = on ? on.textContent : fromIso(v).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
      $(".ev-dd-btn", d).classList.toggle("is-set", v !== "all");
      if (v !== "all") any = true;
    });
    dateInput.value = isDate(state.when) ? state.when : "";
    clear.hidden = !any;
    if (onMap) drawMap(); else drawList();
    // The address keeps the choices, so Back returns to the same map or list
    var p = new URLSearchParams();
    if (onMap) p.set("view", "map");
    if (state.q) p.set("q", state.q);
    if (state.when !== "all") p.set(isDate(state.when) ? "day" : "when", state.when);
    ["cat", "region"].forEach(function (k) { if (state[k] !== "all") p.set(k, state[k]); });
    if (state.host) p.set("host", state.host);
    history.replaceState(null, "", location.pathname + (p.toString() ? "?" + p : ""));
  }
  function closeMenus() { $$(".ev-dd").forEach(function (d) { $(".ev-dd-panel", d).hidden = true; $(".ev-dd-btn", d).setAttribute("aria-expanded", "false"); }); }
  $$(".ev-dd").forEach(function (d) {
    var btn = $(".ev-dd-btn", d), menu = $(".ev-dd-panel", d);
    btn.addEventListener("click", function () {
      var open = menu.hidden; closeMenus();
      if (open) { menu.hidden = false; btn.setAttribute("aria-expanded", "true"); var on = $('[aria-pressed="true"]', menu); if (on) on.focus({ preventScroll: true }); }
    });
    menu.addEventListener("click", function (e) {
      var c = e.target.closest(".ev-chip"); if (!c) return;
      state[d.dataset.dd] = c.dataset.filter; closeMenus(); btn.focus({ preventScroll: true }); draw();
    });
  });
  document.addEventListener("click", function (e) { if (!e.target.closest(".ev-dd-btn") && (!e.target.closest(".ev-dd-panel"))) closeMenus(); });
  document.addEventListener("keydown", function (e) {
    var open = e.key === "Escape" && $('.ev-dd-btn[aria-expanded="true"]');
    if (open) { closeMenus(); open.focus(); }
  });
  dateInput.addEventListener("change", function () { state.when = isDate(dateInput.value) ? dateInput.value : "all"; closeMenus(); draw(); });
  var typeT;
  search.addEventListener("input", function () { clearTimeout(typeT); typeT = setTimeout(function () { state.q = search.value; draw(); }, 150); });
  clear.addEventListener("click", function () { state.q = search.value = ""; state.when = state.cat = state.region = "all"; draw(); });
  $$("[data-view]").forEach(function (b) { b.addEventListener("click", function () { state.view = b.dataset.view; draw(); }); });

  // Links in: ?when=weekend, ?day=2026-12-26, ?cat=running, ?region=east, ?q=yoga, ?host=parkrun, ?view=map
  ["when", "cat", "region"].forEach(function (k) {
    var v = params.get(k); if ($$('[data-dd="' + k + '"] .ev-chip').some(function (c) { return c.dataset.filter === v; })) state[k] = v;
  });
  if (isDate(params.get("day") || "") && !isNaN(fromIso(params.get("day")))) state.when = params.get("day");
  state.q = search.value = params.get("q") || "";
  if (params.get("view") === "map") state.view = "map";
  var hostCard = cards.filter(function (c) { return c.dataset.host === params.get("host"); })[0];
  if (hostCard) {
    state.host = params.get("host");
    $(".ev-hostfilter strong").textContent = $(".ev-card-host", hostCard).textContent; $(".ev-hostfilter").hidden = false;
  }
  draw();
})();
