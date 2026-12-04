/* WeGoGym password reset: wegogym.club/reset/
 *
 * One page for every account (business owners, team logins, event organisers, members).
 *   no link    ask for an email address and send the reset link. The reply never says
 *              whether the address has an account.
 *   the link   Supabase sends people back here with a one-time login in the address
 *              (#access_token=...&type=recovery). Choose a new password with it. An account
 *              with two-step verification on also gives its authenticator code: Supabase
 *              refuses the change without it.
 * The one-time login is not kept: once the password is saved it is logged out, and the
 * person logs in again where they normally do.
 */
(function () {
  "use strict";

  var REDIRECT = "https://wegogym.club/reset/";
  var state = { token: null, factorId: null, busy: false };

  function $(id) { return document.getElementById(id); }
  function alertMsg(t) { $("rs-alert").textContent = t || ""; }
  function show(view) {
    document.querySelectorAll("[data-view]").forEach(function (s) { s.hidden = s.dataset.view !== view; });
    var h = document.querySelector('[data-view="' + view + '"] h2');
    if (h) h.focus();
  }
  function latch(form, label, work) {
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (state.busy) return;
      state.busy = true;
      var btn = form.querySelector('button[type="submit"]'), old = btn.textContent;
      btn.disabled = true; btn.textContent = label; alertMsg("");
      try { await work(); }
      catch (err) { alertMsg(err.message || "That did not work. Try again."); }
      finally { state.busy = false; btn.disabled = false; btn.textContent = old; }
    });
  }

  async function ask() {
    var email = $("rs-email").value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { alertMsg("Enter an email address like name@example.com."); $("rs-email").focus(); return; }
    await WGGAuth.call("recover?redirect_to=" + encodeURIComponent(REDIRECT), "POST", null, { email: email });
    show("sent");
  }

  async function choose() {
    var pw = $("rs-pw").value;
    if (WGGAuth.passwordProblem(pw)) { alertMsg(WGGAuth.RULE); $("rs-pw").focus(); return; }
    if (pw !== $("rs-pw2").value) { alertMsg("The two passwords do not match."); $("rs-pw2").focus(); return; }
    if (state.factorId) {
      var code = $("rs-code").value.replace(/\s/g, "");
      if (!/^\d{6}$/.test(code)) { alertMsg("Type the 6 numbers from your authenticator app."); $("rs-code").focus(); return; }
      try {
        var d = await WGGAuth.verify(state.token, state.factorId, code);
        state.token = d.access_token;
        state.factorId = null;
        $("rs-code-field").hidden = true;
      } catch (err) { alertMsg(WGGAuth.codeMessage(err)); $("rs-code").select(); return; }
    }
    try {
      await WGGAuth.call("user", "PUT", state.token, { password: pw });
    } catch (err) {
      if (err.code === "weak_password") { alertMsg(WGGAuth.RULE); return; }
      if (err.code === "same_password") { alertMsg("That is your current password. Choose a new one."); return; }
      throw err;
    }
    WGGAuth.call("logout?scope=local", "POST", state.token).catch(function () {});
    state.token = null;
    $("rs-choose").reset();
    show("done");
  }

  async function start() {
    latch($("rs-ask"), "Sending…", ask);
    latch($("rs-choose"), "Saving…", choose);

    var hash = new URLSearchParams(location.hash.slice(1));
    // The one-time login must not stay in the address bar or the browser history.
    if (location.hash) history.replaceState(null, "", location.pathname);

    if (hash.get("error") || hash.get("error_description")) {
      show("ask");
      alertMsg("That link has expired or was already used. Ask for a new one below.");
      return;
    }
    if (hash.get("access_token") && hash.get("type") === "recovery") {
      state.token = hash.get("access_token");
      try {
        var f = WGGAuth.claims(state.token).aal === "aal2" ? null : await WGGAuth.verifiedFactor(state.token);
        state.factorId = f ? f.id : null;
      } catch (err) {
        show("ask");
        alertMsg("That link has expired or was already used. Ask for a new one below.");
        return;
      }
      $("rs-code-field").hidden = !state.factorId;
      show("choose");
      return;
    }
    show("ask");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
