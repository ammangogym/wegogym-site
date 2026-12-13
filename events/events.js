// WeGoGym events: next dates in London time, soonest-first sorting, the day / type / area / who-runs-it / host filters,
// the scrolling rows on the home page, the filtered all-events page, Add to calendar and Share. Without JavaScript every page still reads correctly.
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
  // The next week of sessions (two weeks for a fortnightly rule) that have not finished yet, soonest first.
  function occurrences(rules) {
    var out = [];
    rules.forEach(function (r) {
      var a = hm(r.time), b = r.end ? hm(r.end) : [a[0] + 1, a[1]];
      for (var i = 0; i < 7 * (r.every || 1) + 1; i++) {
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
    var badge = card.querySelector(".ev-next-badge");
    if (badge && dayDiff(d) <= 1) { badge.textContent = dayLabel(d); badge.hidden = false; }
  });

  // Event page: date box, sticky bar
  var next = document.querySelector(".ev-next");
  if (next) {
    var occ = occurrences(rulesOf(next));
    if (occ.length) {
      var d = occ[0];
      var repeat = document.querySelector(".ev-repeat");
      var schedule = next.textContent;
      next.textContent = (dayDiff(d) <= 1 ? dayLabel(d) + ", " : "") + d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }) + " at " + timeLabel(d);
      if (repeat) repeat.textContent = schedule.replace(/^Every/, "Repeats every");
      var m = document.querySelector("[data-cal-m]"), dd = document.querySelector("[data-cal-d]");
      if (m) m.textContent = d.toLocaleDateString("en-GB", { month: "short" });
      if (dd) dd.textContent = d.getDate();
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

  // Sort any grid or rail soonest first
  function sortList(list) {
    Array.prototype.slice.call(list.children)
      .sort(function (a, b) { return (+a.getAttribute("data-next") || 9e15) - (+b.getAttribute("data-next") || 9e15); })
      .forEach(function (li) { list.appendChild(li); });
  }
  var more = document.querySelector(".ev-grid-more");
  if (more) sortList(more);
  var grid = document.querySelector(".ev-list .ev-grid");
  // The home page has no grid: its "All events" row holds every card, so rebuild each row from that
  var source = grid || document.querySelector('[data-rail-list][data-line="all"]');
  if (source) {
    // Rebuild every row from the whole list, so each really is soonest first
    var cards = Array.prototype.slice.call(source.children);
    document.querySelectorAll("[data-rail-wrap]").forEach(function (wrap) {
      var rail = wrap.querySelector("[data-rail-list]");
      var line = rail.getAttribute("data-line");
      var limit = +rail.getAttribute("data-limit") || 0;
      var picked = cards.filter(function (c) {
        return c.getAttribute("data-next") && (line === "next" || (c.getAttribute("data-lines") || "").split(" ").indexOf(line) > -1);
      }).sort(function (x, y) { return x.getAttribute("data-next") - y.getAttribute("data-next"); });
      if (limit) picked = picked.slice(0, limit);
      if (picked.length) {
        rail.innerHTML = "";
        picked.forEach(function (c, i) {
          var n = c.cloneNode(true); n.classList.add("ev-card-rail");
          n.querySelectorAll("img").forEach(function (im) { if (line === "next" && i < 4) im.removeAttribute("loading"); });
          rail.appendChild(n);
        });
      }
      wrap.querySelectorAll("[data-rail]").forEach(function (btn) {
        btn.addEventListener("click", function () { rail.scrollBy({ left: +btn.getAttribute("data-rail") * rail.clientWidth * .8, behavior: "smooth" }); });
      });
    });
  }
  if (!grid) return;
  sortList(grid);

  // Map view: Leaflet loads only when someone first opens it, and pins whatever cards the filters leave showing.
  // Nearby events group into a bubble with a count; zooming in splits them into pins with a category icon.
  var mapBox = document.querySelector(".ev-mapview"), viewBox = document.querySelector(".ev-view"), pick = document.querySelector(".ev-mappick"), map, pins, picked, pop, popT;
  // With a mouse, event links on the map open in a new tab so the map stays put; on touch they open in place
  var mouse = matchMedia("(hover: hover)").matches;
  function cardLink(card) {
    var a = card.querySelector("a").cloneNode(true);
    if (mouse) { a.target = "_blank"; a.rel = "noopener"; }
    return a;
  }
  // Tapping a pin shows that event as a card under the map, and marks the pin
  function choose(marker, card) {
    if (picked && picked.getElement()) picked.getElement().classList.remove("is-picked");
    picked = marker; pick.innerHTML = "";
    if (!card) { pick.hidden = true; return; }
    marker.getElement().classList.add("is-picked");
    pick.appendChild(cardLink(card)); pick.hidden = false;
  }
  // The small window over a pin: opens on hover with a mouse, on tap with touch
  function peek(ll, card) {
    clearTimeout(popT);
    pop.setLatLng(ll).setContent(cardLink(card)).openOn(map);
  }
  function unpeek() { clearTimeout(popT); popT = setTimeout(function () { map.closePopup(pop); }, 250); }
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
  function pinIcon(cat, when) {
    return L.divIcon({ className: "ev-mpin", iconSize: [36, 36], popupAnchor: [0, -14],
      html: '<svg viewBox="0 0 24 24" aria-hidden="true">' + (CAT_ICON[cat] || '<circle cx="12" cy="12" r="3"/>') + "</svg>" + (when ? '<span class="ev-mpin-when">' + when + "</span>" : "") });
  }
  function drawMap() {
    if (!map || mapBox.hidden) return;
    pins.clearLayers(); choose(null); map.closePopup();
    var pts = [];
    grid.querySelectorAll(".ev-card:not([hidden])").forEach(function (c) {
      var ll = [+c.getAttribute("data-lat"), +c.getAttribute("data-lng")];
      if (!ll[0]) return;
      var bd = c.querySelector(".ev-next-badge");
      var m = L.marker(ll, { icon: pinIcon(c.getAttribute("data-cat"), bd && !bd.hidden ? bd.textContent : ""), title: c.querySelector(".ev-card-title").textContent });
      m.on("click", function () {
        choose(m, c);
        if (mouse) window.open(c.querySelector("a").href, "_blank", "noopener"); else peek(ll, c);
      });
      if (mouse) { m.on("mouseover", function () { peek(ll, c); }); m.on("mouseout", unpeek); }
      pins.addLayer(m);
      pts.push(ll);
    });
    if (pts.length) map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 }); else map.setView([51.507, -0.128], 11);
  }
  function load(tag, url, sri, done) {
    var el = document.createElement(tag);
    if (tag === "link") { el.rel = "stylesheet"; el.href = url; } else { el.src = url; el.onload = done; el.onerror = function () { mapBox.textContent = "The map could not load. Try again later."; }; }
    el.integrity = "sha256-" + sri; el.crossOrigin = "";
    document.head.appendChild(el);
  }
  function showMap() {
    if (window.L && L.markerClusterGroup && L.maplibreGL) {
      if (!map) {
        // Trackpad: two-finger drag pans, pinch (a wheel event with ctrlKey) zooms. Touch screens pinch and drag as usual.
        map = L.map(mapBox, { scrollWheelZoom: false, zoomSnap: 0, maxZoom: 18 });
        // OpenFreeMap: free vector map, no key, commercial use allowed
        L.maplibreGL({ style: "https://tiles.openfreemap.org/styles/positron",
          attribution: '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> &copy; <a href="https://www.openmaptiles.org/" target="_blank">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>' }).addTo(map);
        mapBox.addEventListener("wheel", function (e) {
          e.preventDefault();
          if (e.ctrlKey) map.setZoomAround(map.mouseEventToContainerPoint(e), map.getZoom() - e.deltaY * 0.02, { animate: false });
          else map.panBy([e.deltaX, e.deltaY], { animate: false });
        }, { passive: false });
        map.on("click", function () { choose(null); });
        pop = L.popup({ className: "ev-mpop", closeButton: false, autoPan: !mouse, minWidth: 250, maxWidth: 250, offset: [0, -8] });
        // Moving the mouse from the pin onto the window keeps it open, so its link can be clicked
        mapBox.addEventListener("mouseover", function (e) { if (e.target.closest(".ev-mpop")) clearTimeout(popT); });
        mapBox.addEventListener("mouseout", function (e) { if (mouse && e.target.closest(".ev-mpop")) unpeek(); });
        // Two levels of bubbles, then single pins: the whole-London view, one level in, then every event on its own.
        // "split" is the zoom where bubbles stop, set from how all of London fits this screen.
        var all = Array.prototype.map.call(grid.querySelectorAll(".ev-card"), function (c) { return [+c.getAttribute("data-lat"), +c.getAttribute("data-lng")]; });
        var split = Math.floor(map.getBoundsZoom(all, false, L.point(40, 40))) + 3;
        pins = L.markerClusterGroup({ showCoverageOnHover: false, zoomToBoundsOnClick: false,
          maxClusterRadius: function (z) { return z < split ? 70 : 1; },
          iconCreateFunction: function (cl) {
            var n = cl.getChildCount(), size = n < 5 ? 40 : n < 15 ? 48 : 56;
            return L.divIcon({ className: "ev-cluster", iconSize: [size, size], html: "<span>" + n + "</span>" });
          } }).addTo(map);
        pins.on("clusterclick", function (e) {
          var box = e.layer.getBounds(), fit = Math.floor(map.getBoundsZoom(box, false, L.point(40, 40)));
          var floor = map.getZoom() < split - 2 ? split - 2 : split;
          map.setView(box.getCenter(), Math.min(17, Math.max(floor, fit)));
        });
      }
      map.invalidateSize(); drawMap(); return;
    }
    var U = "https://unpkg.com/";
    load("link", U + "leaflet@1.9.4/dist/leaflet.css", "p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=");
    load("link", U + "leaflet.markercluster@1.5.3/dist/MarkerCluster.css", "YU3qCpj/P06tdPBJGPax0bm6Q1wltfwjsho5TR4+TYc=");
    load("link", U + "maplibre-gl@4.7.1/dist/maplibre-gl.css", "V2sIX92Uh6ZaGSFTKMHghsB85b9toJtmazgG09AI2uk=");
    // Each script needs the one before it
    [["leaflet@1.9.4/dist/leaflet.js", "20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="],
     ["maplibre-gl@4.7.1/dist/maplibre-gl.js", "vpYzxNhw4m+zfxz+XFp3GBZnEUAD6hYgeseFDY2ordE="],
     ["@maplibre/maplibre-gl-leaflet@0.0.22/leaflet-maplibre-gl.js", "WezY0rMnedJPG9Jrh8iJDyfkpueFjZk70X5Nh45tJnc="],
     ["leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js", "Hk4dIpcqOSb0hZjgyvFOP+cEmDXUKKNE/tT542ZbNQg="]
    ].reduceRight(function (next, f) { return function () { load("script", U + f[0], f[1], next); }; }, showMap)();
  }
  if (viewBox && mapBox) {
    viewBox.hidden = false;
    var vbtns = viewBox.querySelectorAll("[data-view]");
    vbtns.forEach(function (b) {
      b.addEventListener("click", function () {
        var onMap = b.getAttribute("data-view") === "map";
        vbtns.forEach(function (x) { var on = x === b; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
        mapBox.hidden = !onMap; grid.hidden = onMap; if (!onMap && pick) pick.hidden = true;
        if (onMap) showMap();
      });
    });
  }

  var count = document.querySelector("[data-count]");
  var host = (new URLSearchParams(location.search).get("host") || "").toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (host) {
    var match = grid.querySelectorAll('.ev-card[data-host="' + host + '"]');
    if (match.length) {
      grid.querySelectorAll(".ev-card").forEach(function (c) { c.hidden = c.getAttribute("data-host") !== host; });
      var note = document.querySelector(".ev-hostfilter");
      note.querySelector("strong").textContent = match[0].querySelector(".ev-card-host").textContent.trim();
      note.hidden = false;
      if (count) count.textContent = match.length;
      return;
    }
  }

  var filters = document.querySelector(".ev-filters");
  if (filters) filters.hidden = false;
  var chosen = { when: "all", cat: "all", region: "all", by: "all" };
  var empty = document.querySelector(".ev-empty");
  var dateInput = document.getElementById("ev-date");
  var searchBox = document.getElementById("ev-search");
  if (searchBox) searchBox.addEventListener("input", function () { apply(); syncButtons(); });
  if (dateInput) dateInput.min = iso(today0);
  // Carry a chosen date onto each event link, so the event page can show the holiday check for that date.
  function linkDate(day) {
    grid.querySelectorAll(".ev-card a").forEach(function (a) {
      var u = new URL(a.href, location.href);
      if (day) u.searchParams.set("date", day); else u.searchParams.delete("date");
      a.href = u.pathname + u.search;
    });
  }
  function onDay(card) {
    if (chosen.when === "all") return true;
    if (chosen.when.indexOf("date:") === 0) {
      // A chosen date: any event that runs on that weekday shows up (in its week, for a fortnightly rule).
      // Announced breaks ("paused") are skipped. A one-off rule has a "date" and matches only that day.
      var day = chosen.when.slice(5), p = day.split("-"), wd0 = new Date(+p[0], +p[1] - 1, +p[2]).getDay();
      return rulesOf(card).some(function (r) { return r.date ? r.date === day : r.weekday === wd0 && inPhase(r, day) && !pausedOn(r, day); });
    }
    return (card._occ || []).some(function (d) {
      var n = dayDiff(d), wd = d.getDay();
      if (chosen.when === "today") return n === 0;
      if (chosen.when === "tomorrow") return n === 1;
      // This weekend: the coming Saturday and Sunday (today included if it is one)
      var toSun = (7 - today0.getDay()) % 7;
      return (wd === 6 || wd === 0) && n <= toSun;
    });
  }
  function apply() {
    var shown = 0;
    grid.querySelectorAll(".ev-card").forEach(function (card) {
      var q = searchBox ? searchBox.value.trim().toLowerCase() : "";
      var show = onDay(card) && q.split(/\s+/).every(function (w) { return (card.getAttribute("data-q") || "").indexOf(w) >= 0; }) && (chosen.cat === "all" || (card.getAttribute("data-cats") || "").split(" ").indexOf(chosen.cat) >= 0) &&
        (chosen.region === "all" || card.getAttribute("data-region") === chosen.region) &&
        (chosen.by === "all" || card.getAttribute("data-by") === chosen.by);
      card.hidden = !show;
      if (show) shown++;
    });
    if (empty) empty.hidden = shown > 0;
    if (count) count.textContent = shown;
    drawMap();
    // With a future date chosen, a badge saying "Today" would read as the chosen day, so it says "Also today".
    var pickedDay = chosen.when.indexOf("date:") === 0 ? chosen.when.slice(5) : "";
    grid.querySelectorAll(".ev-card").forEach(function (card) {
      var badge = card.querySelector(".ev-next-badge"), first = card._occ && card._occ[0];
      if (badge && first && dayDiff(first) === 0) badge.textContent = pickedDay && pickedDay !== iso(today0) ? "Also today" : "Today";
    });
  }
  document.querySelectorAll(".ev-filter-row").forEach(function (row) {
    var group = row.getAttribute("data-group");
    var chips = row.querySelectorAll(".ev-chip");
    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        chosen[group] = chip.getAttribute("data-filter");
        if (group === "when" && dateInput) { dateInput.value = ""; linkDate(""); }
        chips.forEach(function (c) { var on = c === chip; c.classList.toggle("is-on", on); c.setAttribute("aria-pressed", on ? "true" : "false"); });
        apply();
      });
    });
    // A link like /events/all/?when=weekend or ?cat=running opens with that filter on.
    var want = new URLSearchParams(location.search).get(group);
    var pick = want && row.querySelector('.ev-chip[data-filter="' + want.replace(/[^a-z]/g, "") + '"]');
    if (pick) pick.click();
  });

  // Filters sit behind one row of buttons (When, Type, Area, Host). Each opens a short list; the button then shows the choice.
  var dds = Array.prototype.slice.call(document.querySelectorAll(".ev-dd"));
  var clear = document.querySelector(".ev-dd-clear");
  function closeAll(except) {
    dds.forEach(function (d) {
      if (d === except) return;
      d.querySelector(".ev-dd-panel").hidden = true;
      d.querySelector(".ev-dd-btn").setAttribute("aria-expanded", "false");
    });
  }
  function syncButtons() {
    var any = false;
    dds.forEach(function (d) {
      var on = d.querySelector(".ev-chip.is-on");
      var set = on && on.getAttribute("data-filter") !== "all";
      var text = on ? on.textContent : "";
      if (dateInput && dateInput.value && d.contains(dateInput)) {
        var q = dateInput.value.split("-");
        text = new Date(+q[0], +q[1] - 1, +q[2]).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
        set = true;
      }
      d.querySelector(".ev-dd-value").textContent = text;
      d.querySelector(".ev-dd-btn").classList.toggle("is-set", !!set);
      if (set) any = true;
    });
    if (searchBox && searchBox.value) any = true;
    if (clear) clear.hidden = !any;
  }
  dds.forEach(function (d) {
    var btn = d.querySelector(".ev-dd-btn"), panel = d.querySelector(".ev-dd-panel");
    btn.addEventListener("click", function () {
      var open = panel.hidden;
      closeAll(d);
      panel.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) { var on = panel.querySelector(".ev-chip.is-on"); if (on) on.focus(); }
    });
    panel.addEventListener("click", function (e) {
      if (!e.target.closest(".ev-chip")) return;
      syncButtons();
      panel.hidden = true; btn.setAttribute("aria-expanded", "false"); btn.focus();
    });
  });
  if (dateInput) dateInput.addEventListener("change", function () {
    if (!dateInput.value) { var all = document.querySelector('[data-group="when"] [data-filter="all"]'); if (all) all.click(); syncButtons(); return; }
    chosen.when = "date:" + dateInput.value;
    linkDate(dateInput.value);
    document.querySelectorAll('[data-group="when"] .ev-chip').forEach(function (c) { c.classList.remove("is-on"); c.setAttribute("aria-pressed", "false"); });
    apply(); syncButtons();
    var d = dateInput.closest(".ev-dd");
    d.querySelector(".ev-dd-panel").hidden = true; d.querySelector(".ev-dd-btn").setAttribute("aria-expanded", "false");
  });
  document.addEventListener("click", function (e) { if (!e.target.closest(".ev-dd")) closeAll(null); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var open = dds.filter(function (d) { return !d.querySelector(".ev-dd-panel").hidden; })[0];
    closeAll(null);
    if (open) open.querySelector(".ev-dd-btn").focus();
  });
  if (clear) clear.addEventListener("click", function () {
    if (searchBox) searchBox.value = "";
    dds.forEach(function (d) { var all = d.querySelector('.ev-chip[data-filter="all"]'); if (all) all.click(); });
    syncButtons();
  });
  syncButtons();
})();
