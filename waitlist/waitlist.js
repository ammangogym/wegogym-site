/* WeGoGym waitlist: a one-screen letter with gaps to fill in, an editable confirmation, then two games. No dependencies, only this tab remembers the confirmation (sessionStorage). */
document.documentElement.classList.add("js");

/* ===== EDIT HERE ===== */
// Sign-up receiver (Supabase edge function). Also set in the form's action and the page's security policy.
var ENDPOINT = "https://yxgwywppajvxfmmjudaq.supabase.co/functions/v1/waitlist";

// Slide puzzle: one or more pictures (square, 600 x 600 or larger) with a fun fact each.
// Leave image empty to play with numbered tiles. Put image files in /waitlist/images/.
var PUZZLES = [
  { image: "/waitlist/images/puzzle-panda.jpg", alt: "A cartoon panda lifting a barbell over its head", fact: "Giant pandas spend up to 14 hours a day eating bamboo." },
  { image: "/waitlist/images/puzzle-yoga.jpg", alt: "A woman holding a yoga dancer pose", fact: "This pose is Natarajasana, or Lord of the Dance pose." },
  { image: "/waitlist/images/puzzle-rooster.jpg", alt: "A cartoon rooster with wrapped fists in a boxing ring", fact: "Boxing first appeared at the modern Olympics in 1904, in St. Louis." }
];

// Matching game: each round picks ROUND_SIZE different activities and one piece of kit from each.
// Kit must belong to only one activity in this list, or a round could have two right answers.
// Icons are emoji placeholders until illustrated icons exist.
var ROUND_SIZE = 6;
var KIT = [
  { activity: "Climbing", icon: "\u{1F9D7}", kit: ["Chalk bag", "Carabiner"] },
  { activity: "Swimming", icon: "\u{1F3CA}", kit: ["Goggles", "Kickboard", "Lane ropes"] },
  { activity: "Boxing", icon: "\u{1F94A}", kit: ["Punch bag", "Hand wraps"] },
  { activity: "Pilates", icon: "\u{1F9D8}", kit: ["Reformer"] },
  { activity: "Weightlifting", icon: "\u{1F3CB}\u{FE0F}", kit: ["Barbell", "Dumbbells", "Kettlebell"] },
  { activity: "Rowing", icon: "\u{1F6A3}", kit: ["Oars"] },
  { activity: "Cycling", icon: "\u{1F6B4}", kit: ["Handlebars", "Pedals"] },
  { activity: "Fencing", icon: "\u{1F93A}", kit: ["Sword"] },
  { activity: "Ballet", icon: "\u{1FA70}", kit: ["Tutu", "Pointe shoes"] },
  { activity: "Running", icon: "\u{1F3C3}", kit: ["Treadmill"] },
  { activity: "Gymnastics", icon: "\u{1F938}", kit: ["Balance beam", "Pommel horse"] },
  { activity: "HIIT", icon: "\u23F1\uFE0F", kit: ["Battle ropes"] },
  { activity: "Archery", icon: "\u{1F3F9}", kit: ["Bow", "Arrows"] },
  { activity: "Badminton", icon: "\u{1F3F8}", kit: ["Shuttlecock"] },
  { activity: "Golf", icon: "\u26F3", kit: ["Tee", "Putter"] },
  { activity: "Basketball", icon: "\u{1F3C0}", kit: ["Backboard"] },
  { activity: "Skiing", icon: "\u26F7\uFE0F", kit: ["Poles", "Chairlift"] },
  { activity: "Horse riding", icon: "\u{1F3C7}", kit: ["Saddle", "Stirrups"] },
  { activity: "Scuba diving", icon: "\u{1F93F}", kit: ["Oxygen tank"] },
  { activity: "Recovery", icon: "\u{1F6C0}", kit: ["Foam roller", "Massage gun", "Ice bath"] },
  { activity: "Karate", icon: "\u{1F94B}", kit: ["Black belt"] },
  { activity: "Cricket", icon: "\u{1F3CF}", kit: ["Stumps", "Bails"] },
  { activity: "Ice hockey", icon: "\u{1F3D2}", kit: ["Puck"] },
  { activity: "Bowling", icon: "\u{1F3B3}", kit: ["Pins"] },
  { activity: "Kayaking", icon: "\u{1F6F6}", kit: ["Paddle"] }
];
/* ===================== */

document.addEventListener("DOMContentLoaded", function () {
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  /* Confetti across the whole screen. Skipped for reduced motion. */
  function confetti() {
    if (reduceMotion) return;
    var c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    c.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999";
    document.body.appendChild(c);
    var ctx = c.getContext("2d"), dpr = window.devicePixelRatio || 1;
    var W = c.width = innerWidth * dpr, H = c.height = innerHeight * dpr;
    var colours = ["#ffd400", "#111111", "#ff5a5f", "#2f9e6a", "#3b82f6", "#f97316"];
    var bits = [];
    for (var i = 0; i < 180; i++) {
      bits.push({
        x: Math.random() * W, y: -Math.random() * H * 0.6,
        vx: (Math.random() - 0.5) * 4 * dpr, vy: (2 + Math.random() * 4) * dpr,
        w: (6 + Math.random() * 6) * dpr, h: (8 + Math.random() * 8) * dpr,
        a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.3,
        col: colours[i % colours.length]
      });
    }
    var start = performance.now();
    (function frame(now) {
      ctx.clearRect(0, 0, W, H);
      var alive = false;
      bits.forEach(function (b) {
        b.vy += 0.06 * dpr; b.x += b.vx; b.y += b.vy; b.a += b.va;
        if (b.y < H + 20) alive = true;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a);
        ctx.fillStyle = b.col; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.a)));
        ctx.restore();
      });
      if (alive && now - start < 6000) requestAnimationFrame(frame); else c.remove();
    })(start);
  }

  /* ===================== SIGNUP: one letter with gaps, then a confirmation you can edit ===================== */
  var form = $("#wl-form");
  form.noValidate = true;
  var done = $("#joined");
  var alertBox = $("#wl-alert");
  var submitBtn = $("#wl-submit");
  var cancelBtn = $("#wl-cancel");
  var editing = false;   // true once joined and the letter is being changed from the confirmation screen
  var saved = null;      // what was last sent
  var editToken = null;  // private code the server returns on a first signup; it lets this tab change the entry

  function say(msg) { alertBox.textContent = ""; if (msg) { setTimeout(function () { alertBox.textContent = msg; }, 30); } }

  // Each gap grows with what is typed, never narrower than its grey prompt.
  var ruler = document.createElement("canvas").getContext("2d");
  function fit(input) {
    var cs = getComputedStyle(input);
    ruler.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    var text = input.value || input.getAttribute("placeholder") || "";
    var spacing = (parseFloat(cs.letterSpacing) || 0) * text.length;   // the canvas ignores letter-spacing
    var w = Math.max(ruler.measureText(text).width + spacing, input.closest(".has-items") && !text ? 2 : 14);
    input.style.width = Math.ceil(w + 1) + "px";
  }
  // The title dropdown is as wide as the word it shows, plus room for its small arrow.
  var titleSel = $("#title");
  function fitSelect() {
    var cs = getComputedStyle(titleSel);
    ruler.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
    var text = titleSel.options[titleSel.selectedIndex].text;
    var spacing = (parseFloat(cs.letterSpacing) || 0) * text.length;
    titleSel.style.width = Math.ceil(ruler.measureText(text).width + spacing + parseFloat(cs.paddingRight) + 4) + "px";
  }
  fitSelect();
  titleSel.addEventListener("change", fitSelect);
  // The letter's font arrives after the first paint; measure again once it has.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { $$(".gap", form).forEach(function (i) { if (i.tagName === "INPUT") fit(i); }); fitSelect(); });
  $$(".gap", form).forEach(function (i) { if (i.tagName === "INPUT") { fit(i); i.addEventListener("input", function () { fit(i); }); } });

  /* Activity lists: type one, press Enter (or a comma) and it joins the sentence. */
  var lists = {};
  // On narrow screens the long example would be cut off, so the prompt gets shorter there.
  if (window.matchMedia("(max-width: 599px)").matches) $$(".tokens input", form).forEach(function (i) {
    var sh = i.getAttribute("data-prompt-short");
    if (sh) { i.setAttribute("data-prompt", sh); i.setAttribute("placeholder", sh); }
  });
  $$(".tokens", form).forEach(function (box) {
    var name = box.getAttribute("data-list");
    var input = $("input", box), holder = $(".token-list", box);
    var items = [];
    function render() {
      holder.innerHTML = "";
      items.forEach(function (text, i) {
        var t = document.createElement("span");
        t.className = "token";
        t.appendChild(document.createTextNode(text));
        var x = document.createElement("button");
        x.type = "button"; x.className = "token-x"; x.setAttribute("aria-label", "Remove " + text); x.textContent = "×";
        x.addEventListener("click", function () { items.splice(i, 1); render(); input.focus(); });
        t.appendChild(x);
        holder.appendChild(t);
        if (i < items.length - 1) holder.appendChild(document.createTextNode(", "));
      });
      input.setAttribute("placeholder", items.length ? "" : input.getAttribute("data-prompt"));
      box.classList.toggle("has-items", items.length > 0);
      fit(input);
    }
    function add() {
      input.value.split(",").forEach(function (part) {
        var v = part.trim().replace(/\s+/g, " ").slice(0, 40);
        if (v && items.length < 12 && !items.some(function (x) { return x.toLowerCase() === v.toLowerCase(); })) items.push(v);
      });
      input.value = "";
      render();
      if (items.length) box.removeAttribute("data-invalid");
    }
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); }
      else if (e.key === "Backspace" && !input.value && items.length) { items.pop(); render(); }
    });
    input.addEventListener("blur", add);   // typed but forgot Enter: keep it anyway
    box.addEventListener("click", function (e) { if (!e.target.closest(".token-x")) input.focus(); });
    input.addEventListener("focus", function () { if (items.length) { input.setAttribute("placeholder", "add another"); fit(input); } });
    input.addEventListener("blur", function () { if (items.length) { input.setAttribute("placeholder", ""); fit(input); } });
    lists[name] = { get: function () { add(); return items.slice(); }, set: function (v) { items = v.slice(); render(); }, input: input, box: box };
    render();
  });

  /* "I'm looking forward to": a menu where several can be ticked. It stays open while you pick. */
  var pickBtn = $("#goals-btn"), pickMenu = $("#goals-menu"), pickValue = $(".pick-value", pickBtn);
  var pickOpts = $$('[role="option"]', pickMenu);   // spans, not a list: a list may not sit inside a sentence
  function picked() {
    return pickOpts.filter(function (o) { return o.getAttribute("aria-selected") === "true"; }).map(function (o) { return o.textContent; });
  }
  function showPicked() {
    var p = picked();
    pickValue.textContent = p.length ? and(p) : pickBtn.getAttribute("data-prompt");
    pickValue.classList.toggle("is-empty", !p.length);
  }
  function setPicked(list) {
    pickOpts.forEach(function (o) { o.setAttribute("aria-selected", list.indexOf(o.textContent) > -1 ? "true" : "false"); });
    showPicked();
  }
  function openPick(open) {
    pickMenu.hidden = !open;
    pickBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (!open) return;
    pickMenu.style.left = "0px";
    var r = pickMenu.getBoundingClientRect(), room = document.documentElement.clientWidth - 12;
    if (r.right > room) pickMenu.style.left = Math.round(room - r.right) + "px";   // keep it on screen
    var first = pickOpts.filter(function (o) { return o.getAttribute("aria-selected") === "true"; })[0] || pickOpts[0];
    first.focus();
  }
  function toggleOpt(o) { o.setAttribute("aria-selected", o.getAttribute("aria-selected") === "true" ? "false" : "true"); showPicked(); }
  pickBtn.addEventListener("click", function () { openPick(pickMenu.hidden); });
  pickBtn.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") { e.preventDefault(); openPick(true); }
  });
  pickOpts.forEach(function (o) { o.addEventListener("click", function () { toggleOpt(o); o.focus(); }); });
  pickMenu.addEventListener("keydown", function (e) {
    var i = pickOpts.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); pickOpts[Math.min(i + 1, pickOpts.length - 1)].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); pickOpts[Math.max(i - 1, 0)].focus(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (i > -1) toggleOpt(pickOpts[i]); }
    else if (e.key === "Escape" || e.key === "Tab") { if (e.key === "Escape") e.preventDefault(); openPick(false); pickBtn.focus(); }
  });
  document.addEventListener("click", function (e) { if (!pickMenu.hidden && !e.target.closest(".pick")) openPick(false); });

  // Enter in a plain gap moves to the next gap instead of sending the letter.
  form.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" || !e.target.classList.contains("gap") || e.target.tagName === "BUTTON" || e.target.closest(".tokens")) return;
    e.preventDefault();
    var gaps = $$(".gap", form).filter(function (g) { return g.offsetParent !== null; });
    var next = gaps[gaps.indexOf(e.target) + 1];
    if (next) next.focus(); else submitBtn.focus();
  });

  /* Username (optional) */
  var handleInput = $("#username");
  var handleStatus = $("#username-status");
  var handleTimer = null;
  var handleSeq = 0;
  function setHandleStatus(kind, msg) {
    handleStatus.textContent = msg || "";
    handleStatus.className = "wl-username-status" + (kind ? " is-" + kind : "");
    if (kind === "taken" || kind === "invalid") handleInput.setAttribute("aria-invalid", "true");
    else handleInput.removeAttribute("aria-invalid");
  }
  function handleProblem(u, final) {
    if (/[^a-z0-9._]/.test(u)) return "Use only lowercase letters, numbers, underscores and periods.";
    if (!final) return "";
    if (u.length < 3) return "Use at least 3 characters.";
    if (!/^[a-z0-9]+([._][a-z0-9]+)*$/.test(u)) return "Start and end with a letter or number, with no two underscores or periods in a row.";
    return "";
  }
  function checkHandle(u) {
    return fetch(ENDPOINT + "?username=" + encodeURIComponent(u))
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (!data || typeof data.available !== "boolean") return "error";
        if (data.available) return "free";
        return data.reason === "invalid" ? "invalid" : "taken";
      })
      .catch(function () { return "error"; });
  }
  function showHandleResult(u, result) {
    if (result === "free") setHandleStatus("ok", "@" + u + " is available.");
    else if (result === "taken") setHandleStatus("taken", "@" + u + " is already taken. Try another.");
    else if (result === "invalid") setHandleStatus("invalid", "@" + u + " is reserved. Try another.");
    else setHandleStatus("", "We could not check that name just now. We will check again when you send this.");
  }
  handleInput.addEventListener("input", function () {
    var v = handleInput.value.replace(/^@+/, "").toLowerCase();
    if (v !== handleInput.value) { handleInput.value = v; fit(handleInput); }
    clearTimeout(handleTimer);
    handleSeq++;
    if (!v || (saved && v === saved.username)) { setHandleStatus("", ""); return; }
    var problem = handleProblem(v, false);
    if (problem) { setHandleStatus("invalid", problem); return; }
    if (handleProblem(v, true)) { setHandleStatus("", ""); return; }
    setHandleStatus("", "Checking…");
    var seq = handleSeq;
    handleTimer = setTimeout(function () {
      checkHandle(v).then(function (result) { if (seq === handleSeq) showHandleResult(v, result); });
    }, 500);
  });

  /* Check the letter. Marks every empty required gap and names the first one. */
  function invalid(el, msg) { el.setAttribute("aria-invalid", "true"); return { el: el, msg: msg }; }
  function check() {
    var problems = [];
    $$("[aria-invalid]", form).forEach(function (el) { if (el !== handleInput) el.removeAttribute("aria-invalid"); });
    $$(".tokens", form).forEach(function (b) { b.removeAttribute("data-invalid"); });
    var first = $("#first-name"), last = $("#last-name"), city = $("#city"), email = $("#email");
    [first, last, city, email].forEach(function (i) { i.value = i.value.trim(); });
    if (!first.value) problems.push(invalid(first, "Write your first name."));
    if (!last.value) problems.push(invalid(last, "Write your last name."));
    if (!city.value) problems.push(invalid(city, "Write the city you spend most of your time in."));
    if (!lists.regular.get().length) {
      lists.regular.box.setAttribute("data-invalid", "true");
      problems.push({ el: lists.regular.input, msg: "Type at least one activity you're interested in, then press Enter." });
    }
    if (!email.value || !email.checkValidity()) problems.push(invalid(email, "Write your email address, like name@example.com."));
    var u = handleInput.value.trim();
    var hp = u ? handleProblem(u, true) : "";
    if (hp) { setHandleStatus("invalid", hp); problems.push({ el: handleInput, msg: hp }); }
    if (!problems.length) return true;
    var more = problems.length - 1;
    say(problems[0].msg + (more ? " " + more + (more === 1 ? " more gap needs" : " more gaps need") + " filling in." : ""));
    problems[0].el.focus();
    return false;
  }

  function collect() {
    return {
      title: $("#title").value,
      firstName: $("#first-name").value.trim(),
      lastName: $("#last-name").value.trim(),
      city: $("#city").value.trim(),
      regularActivities: lists.regular.get(),
      interestedActivities: lists.interested.get(),
      lookingForward: picked(),
      email: $("#email").value.trim(),
      username: handleInput.value.trim(),
      website: $("#website").value
    };
  }

  /* The confirmation repeats the letter in their own words. The title is left out on purpose. */
  function and(list) {
    if (list.length < 2) return list.join("");
    if (list.length === 2) return list[0] + " and " + list[1];
    return list.slice(0, -1).join(", ") + ", and " + list[list.length - 1];
  }
  // The confirmation is the letter as plain text, in their own words. The title is left out on purpose.
  function showLetter(v) {
    var box = $("#said");
    box.innerHTML = "";
    var lines = ["Hey! I'm " + v.firstName + " " + v.lastName + (v.city ? " and I spend most of my time in " + v.city : "") + "... I'm interested in " + and(v.regularActivities) +
      (v.interestedActivities.length ? " and I'd be interested to try out " + and(v.interestedActivities) : "") +
      ". You can reach me at " + v.email];
    if (v.lookingForward.length) lines.push("I'm looking forward to " + and(v.lookingForward) + ".");
    if (v.username) lines.push("I'm also gonna reserve this username @" + v.username);
    lines.push("Thanks :)");
    lines.forEach(function (text) { var el = document.createElement("p"); el.textContent = text; box.appendChild(el); });
  }
  $("#said-edit").addEventListener("click", function () {
    if (!editToken) { window.location.href = "mailto:hello@wegogym.club?subject=" + encodeURIComponent("Change my waitlist details"); return; }
    startEdit("first-name");
  });

  function startEdit(field) {
    editing = true;
    done.classList.remove("is-shown");
    form.classList.remove("is-hidden");
    form.classList.add("is-editing");
    submitBtn.textContent = "Save changes";
    cancelBtn.hidden = false;
    $("#wl-form-title").textContent = "Change your details.";
    setHandleStatus("", "");
    say("");
    var target = field === "regular" ? lists.regular.input : field === "interested" ? lists.interested.input : $("#" + field);
    if (target) { target.focus(); if (target.select) target.select(); }
  }
  function stopEdit() {
    editing = false;
    form.classList.remove("is-editing");
    form.classList.add("is-hidden");
    done.classList.add("is-shown");
    submitBtn.textContent = "Let's go";
    cancelBtn.hidden = true;
    $("#wl-form-title").textContent = "Join the waitlist.";
  }
  cancelBtn.addEventListener("click", function () {
    // Put the letter back as it was sent.
    $("#title").value = saved.title; $("#first-name").value = saved.firstName; $("#last-name").value = saved.lastName; $("#city").value = saved.city || "";
    $("#email").value = saved.email; handleInput.value = saved.username;
    lists.regular.set(saved.regularActivities); lists.interested.set(saved.interestedActivities);
    setPicked(saved.lookingForward);
    $$(".gap", form).forEach(function (i) { if (i.tagName === "INPUT") fit(i); });
    fitSelect();
    setHandleStatus("", "");
    stopEdit();
    $("#done-title").focus();
  });

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!check()) return;
    var v = collect();
    var body = {
      email: v.email, regularActivities: v.regularActivities, interestedActivities: v.interestedActivities,
      destinations: [], website: v.website, firstName: v.firstName, lastName: v.lastName, city: v.city, lookingForward: v.lookingForward
    };
    if (v.title) body.title = v.title;
    if (v.username) body.username = v.username;
    if (editing && editToken) body.editToken = editToken;
    var label = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = editing ? "Saving…" : "Joining…";
    say("");
    // An edit re-sends the whole letter with the private code from the first send (waitlist function version 7).
    fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (res) {
        if (res.ok) {
          var wasEditing = editing;
          return res.json().catch(function () { return {}; }).then(function (data) {
            if (!wasEditing) editToken = data && data.editToken || null;
            saved = v;
            try { sessionStorage.setItem("wgg-waitlist", JSON.stringify({ saved: v, editToken: editToken })); } catch (err) {}
            showLetter(v);
            // The button always shows. Someone already on the list gets no code from the server, so for them
            // it opens an email to us instead of editing here (see the click handler).
            $("#said-edit").hidden = false;
            if (wasEditing) { stopEdit(); $("#done-status").textContent = "Changes saved."; $("#done-title").focus(); }
            else {
              showDone(true);
              if (!editToken) $("#done-status").textContent = "You were already on the list, so to change your details please email hello@wegogym.club.";
            }
          });
        }
        if (res.status === 403) {
          say("We could not save these changes. Email hello@wegogym.club and we will update your details for you.");
          return;
        }
        if (res.status === 409) {
          setHandleStatus("taken", "@" + body.username + " was just taken. Pick another, or clear it to carry on without one.");
          handleInput.focus();
          return;
        }
        if (res.status === 429) say("Too many sign-ups from this connection in the last hour. Try again later.");
        else if (res.status === 400) say("Something in the letter is not valid. Check your name, activities and email address, then try again.");
        else say("That did not go through on our side. Your words are still here, so try again in a minute.");
      })
      .catch(function () { say("Could not reach WeGoGym. Check your connection, then try again. Your words are still here."); })
      .then(function () { submitBtn.disabled = false; if (submitBtn.textContent.slice(-1) === "…") submitBtn.textContent = label; });
  });

  var gamesStarted = false;
  function showDone(focus) {
    form.classList.add("is-hidden");
    done.classList.add("is-shown");
    $("#done-status").textContent = "";
    if (focus) $("#done-title").focus();
    if (!gamesStarted) { gamesStarted = true; startPuzzle(); startMatch(); }
  }

  /* ===================== SLIDE PUZZLE ===================== */
  function startPuzzle() {
    var board = $("#puzzle");
    var peek = $("#puzzle-peek");
    var movesEl = $("#puzzle-moves");
    var timeEl = $("#puzzle-time");
    var live = $("#puzzle-live");
    var face = $(".game-face", $("#puzzle-flip"));
    var reward = $("#puzzle-reward");
    var puzzleIndex = Math.floor(Math.random() * PUZZLES.length);
    var order, moves, startTime, timer, solved, rewardTimer;
    var tiles = [];

    for (var n = 0; n < 9; n++) {
      var t = document.createElement("button");
      t.type = "button";
      t.className = "tile";
      t.dataset.piece = n;
      t.tabIndex = -1;
      t.innerHTML = '<span class="tile-num">' + (n + 1) + "</span>";
      t.style.backgroundPosition = (n % 3) * 50 + "% " + Math.floor(n / 3) * 50 + "%";
      t.addEventListener("click", onTileClick);
      board.appendChild(t);
      tiles.push(t);
    }

    function applyImage() {
      var p = PUZZLES[puzzleIndex];
      var has = !!p.image;
      board.classList.toggle("has-image", has);
      tiles.forEach(function (t) { t.style.backgroundImage = has ? 'url("' + p.image + '")' : ""; });
      peek.style.backgroundImage = has ? 'url("' + p.image + '")' : "";
      peek.textContent = has ? "" : "1 2 3 / 4 5 6 / 7 8";
      board.setAttribute("aria-label", (has && p.alt ? p.alt + ". " : "") + "Puzzle board. Arrow keys slide a tile into the gap.");
    }

    // order[cell] = piece in that cell; piece 8 is the gap.
    function gapCell() { return order.indexOf(8); }
    function neighbours(cell) {
      var r = Math.floor(cell / 3), c = cell % 3, out = [];
      if (r > 0) out.push(cell - 3);
      if (r < 2) out.push(cell + 3);
      if (c > 0) out.push(cell - 1);
      if (c < 2) out.push(cell + 1);
      return out;
    }
    function swap(cell) { var g = gapCell(); order[g] = order[cell]; order[cell] = 8; }

    function scramble() {
      order = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      var prev = -1;
      for (var i = 0; i < 120; i++) {
        var g = gapCell();
        var options = neighbours(g).filter(function (c) { return c !== prev; });
        var pick = options[Math.floor(Math.random() * options.length)];
        prev = g;
        swap(pick);
      }
      if (isSolved()) scramble();
    }
    function isSolved() { for (var i = 0; i < 9; i++) if (order[i] !== i) return false; return true; }

    function layout() {
      for (var cell = 0; cell < 9; cell++) {
        var t = tiles[order[cell]];
        var r = Math.floor(cell / 3), c = cell % 3;
        t.style.left = "calc(" + c + " * (100% - 2 * var(--gap)) / 3 + " + c + " * var(--gap))";
        t.style.top = "calc(" + r + " * (100% - 2 * var(--gap)) / 3 + " + r + " * var(--gap))";
        t.style.visibility = order[cell] === 8 && !solved ? "hidden" : "visible";
        var movable = !solved && neighbours(gapCell()).indexOf(cell) > -1;
        var where = ", row " + (r + 1) + ", column " + (c + 1);
        t.setAttribute("aria-label", order[cell] === 8 ? "Gap" + where : "Tile " + (order[cell] + 1) + where + (movable ? ", can move" : ""));
      }
    }

    function fmt(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }
    function tick() { timeEl.textContent = fmt(Date.now() - startTime); }

    function reset() {
      clearInterval(timer); timer = null; startTime = null;
      clearTimeout(rewardTimer);
      moves = 0; solved = false;
      movesEl.textContent = "0"; timeEl.textContent = "0:00";
      board.classList.remove("solved");
      reward.hidden = true; reward.classList.remove("is-flipping");
      $("#puzzle-reward-title").textContent = "Solved";
      face.hidden = false;
      scramble(); layout();
    }

    function move(cell) {
      if (solved || neighbours(gapCell()).indexOf(cell) === -1) return;
      if (!startTime) { startTime = Date.now(); timer = setInterval(tick, 250); }
      swap(cell);
      moves++;
      movesEl.textContent = String(moves);
      layout();
      if (isSolved()) finish();
    }
    function onTileClick(e) { move(order.indexOf(Number(e.currentTarget.dataset.piece))); }

    board.addEventListener("keydown", function (e) {
      var g = gapCell(), r = Math.floor(g / 3), c = g % 3, from = -1;
      // The arrow names the direction the tile travels into the gap.
      if (e.key === "ArrowUp" && r < 2) from = g + 3;
      else if (e.key === "ArrowDown" && r > 0) from = g - 3;
      else if (e.key === "ArrowLeft" && c < 2) from = g + 1;
      else if (e.key === "ArrowRight" && c > 0) from = g - 1;
      else if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.key) === -1) return;
      e.preventDefault();
      if (from > -1) {
        var piece = order[from];
        move(from);
        if (!solved) {
          var g2 = gapCell();
          live.textContent = "Tile " + (piece + 1) + " moved " + e.key.replace("Arrow", "").toLowerCase() +
            ". The gap is now at row " + (Math.floor(g2 / 3) + 1) + ", column " + (g2 % 3 + 1) + ".";
        }
      }
    });

    function finish() {
      solved = true;
      clearInterval(timer);
      var elapsed = Date.now() - startTime;
      tick();
      board.classList.add("solved");
      layout();
      var p = PUZZLES[puzzleIndex];
      live.textContent = "Solved in " + moves + " moves and " + fmt(elapsed) + ".";
      confetti();
      rewardTimer = setTimeout(function () {
        $("#puzzle-fact").textContent = p.fact || "";
        $("#puzzle-fact").hidden = !p.fact;
        $("#puzzle-result").textContent = moves + " moves in " + fmt(elapsed) + ".";
        face.hidden = true;
        reward.hidden = false;
        if (!reduceMotion) reward.classList.add("is-flipping");
        $("#puzzle-reward-title").focus();
      }, 600);
    }

    // Hold to peek: pointer or held Space on the button.
    var peekBtn = $("#puzzle-peek-btn");
    function peekOn() { board.classList.add("peeking"); }
    function peekOff() { board.classList.remove("peeking"); }
    peekBtn.addEventListener("pointerdown", function (e) { peekBtn.setPointerCapture(e.pointerId); peekOn(); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(function (ev) { peekBtn.addEventListener(ev, peekOff); });
    peekBtn.addEventListener("keydown", function (e) { if (e.key === " ") { e.preventDefault(); peekOn(); } });
    peekBtn.addEventListener("keyup", function (e) { if (e.key === " ") { e.preventDefault(); peekOff(); } });
    peekBtn.addEventListener("blur", peekOff);
    peekBtn.addEventListener("click", function (e) { e.preventDefault(); });
    peekBtn.addEventListener("contextmenu", function (e) { e.preventDefault(); });

    $("#puzzle-shuffle").addEventListener("click", function () { reset(); live.textContent = "Shuffled. Moves and time reset."; });
    $("#puzzle-skip").addEventListener("click", function () {
      puzzleIndex = (puzzleIndex + 1) % PUZZLES.length;
      applyImage(); reset(); live.textContent = "Skipped. Here is the next puzzle.";
    });
    $("#puzzle-again").addEventListener("click", function () {
      puzzleIndex = (puzzleIndex + 1) % PUZZLES.length;
      applyImage(); reset(); board.focus();
    });

    applyImage();
    reset();
  }

  /* ===================== MATCHING ===================== */
  function startMatch() {
    var actCol = $("#match-activities");
    var eqCol = $("#match-equipment");
    var wrongEl = $("#match-wrong");
    var live = $("#match-live");
    var doneBox = $("#match-done");
    var wrong, matched, selected, pairs;

    function button(label, icon, key, kind) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "match-btn";
      b.dataset.key = key;
      b.dataset.kind = kind;
      if (kind === "activity") b.setAttribute("aria-pressed", "false");
      b.innerHTML = (icon ? '<span class="match-icon" aria-hidden="true"></span>' : "") + "<span></span>";
      if (icon) b.firstChild.textContent = icon;
      b.lastChild.textContent = label;
      b.addEventListener("click", onPick);
      li.appendChild(b);
      return li;
    }

    function build() {
      wrong = 0; matched = 0; selected = null;
      wrongEl.textContent = "0";
      actCol.innerHTML = ""; eqCol.innerHTML = "";
      doneBox.hidden = true;
      $("#match").hidden = false;
      pairs = shuffle(KIT).slice(0, ROUND_SIZE).map(function (k) {
        return { activity: k.activity, icon: k.icon, equipment: k.kit[Math.floor(Math.random() * k.kit.length)] };
      });
      shuffle(pairs).forEach(function (p) { actCol.appendChild(button(p.activity, p.icon, p.activity, "activity")); });
      shuffle(pairs).forEach(function (p) { eqCol.appendChild(button(p.equipment, "", p.activity, "equipment")); });
    }

    function onPick(e) {
      var b = e.currentTarget;
      if (b.classList.contains("is-matched")) return;
      if (b.dataset.kind === "activity") {
        if (selected) selected.setAttribute("aria-pressed", "false");
        selected = b;
        b.setAttribute("aria-pressed", "true");
        live.textContent = b.lastChild.textContent + " selected. Now pick its equipment.";
        return;
      }
      if (!selected) { live.textContent = "Pick an activity first."; return; }
      var a = selected;
      selected = null;
      a.setAttribute("aria-pressed", "false");
      if (a.dataset.key === b.dataset.key) {
        [a, b].forEach(function (x) { x.classList.add("is-matched"); x.setAttribute("aria-disabled", "true"); x.removeAttribute("aria-pressed"); });
        matched++;
        live.textContent = "Correct: " + a.lastChild.textContent + " and " + b.lastChild.textContent + ".";
        if (matched === pairs.length) finish();
        else a.closest("ul").querySelector(".match-btn:not(.is-matched)").focus();
      } else {
        wrong++;
        wrongEl.textContent = String(wrong);
        [a, b].forEach(function (x) {
          x.classList.remove("is-wrong"); void x.offsetWidth; x.classList.add("is-wrong");
          setTimeout(function () { x.classList.remove("is-wrong"); }, 350);
        });
        live.textContent = "Not that one. " + a.lastChild.textContent + " does not go with " + b.lastChild.textContent + ".";
      }
    }

    function finish() {
      $("#match-result").textContent = wrong === 0 ? "A perfect round: no wrong guesses." :
        wrong + " wrong guess" + (wrong === 1 ? "" : "es") + ".";
      setTimeout(function () {
        $("#match").hidden = true;
        doneBox.hidden = false;
        $("#match-done-title").focus();
      }, reduceMotion ? 0 : 400);
      confetti();
      live.textContent = "All matched with " + wrong + " wrong guess" + (wrong === 1 ? "" : "es") + ".";
    }

    $("#match-again").addEventListener("click", function () { build(); actCol.querySelector(".match-btn").focus(); });
    build();
  }

  // A refresh on the confirmation screen brings it back. Kept only for this tab (sessionStorage), gone when it closes.
  try {
    var kept = JSON.parse(sessionStorage.getItem("wgg-waitlist") || "null");
    if (kept && kept.saved && kept.saved.email) {
      saved = kept.saved; editToken = kept.editToken || null;
      $("#title").value = saved.title || ""; $("#first-name").value = saved.firstName; $("#last-name").value = saved.lastName; $("#city").value = saved.city || "";
      $("#email").value = saved.email; handleInput.value = saved.username || "";
      lists.regular.set(saved.regularActivities); lists.interested.set(saved.interestedActivities);
      setPicked(saved.lookingForward);
      showLetter(saved);
      $("#said-edit").hidden = false;
      showDone(false);
    }
  } catch (err) {}
});
