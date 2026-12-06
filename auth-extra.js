/* WeGoGym account security, shared by /business/, /business-register/, /partnerships/ and /reset/.
 *
 *   WGGAuth.passwordProblem(pw)        the one password rule; null when the password is fine
 *   WGGAuth.gate(token, sessionKey)    asks for the authenticator code when the account has
 *                                      two-step verification on and this login has not given it.
 *                                      Resolves with the new session (raw auth reply), or null
 *                                      when no code is needed.
 *   WGGAuth.settings(el, getToken, onSession)
 *                                      draws the "Two-step verification" box: set up, turn off.
 *
 * Supabase's own authenticator-app factors (TOTP), the same as the admin page and the app. A
 * verified code raises the login to "aal2"; the server already refuses a password change from a
 * login that has not given it.
 */
(function () {
  "use strict";

  var URL_ = "https://yxgwywppajvxfmmjudaq.supabase.co";
  var KEY = "sb_publishable_HoGxqewsV4DLLKpUCmtS-g_Ad-3D5o-";
  var RULE = "Use at least 8 characters, with an uppercase letter, a lowercase letter and a number.";

  function passwordProblem(pw) {
    if (pw.length < 8 || pw.length > 72) return RULE;
    if (!/\d/.test(pw) || !/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) return RULE;
    return null;
  }

  async function call(path, method, token, body) {
    var headers = { apikey: KEY };
    if (token) headers.Authorization = "Bearer " + token;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    var res = await fetch(URL_ + "/auth/v1/" + path, {
      method: method, headers: headers, body: body !== undefined ? JSON.stringify(body) : undefined
    });
    var d = null;
    try { d = await res.json(); } catch (e) { d = null; }
    if (!res.ok) {
      var err = new Error((d && (d.msg || d.error_description || d.message)) || "That did not work. Try again.");
      err.code = d && (d.error_code || d.code);
      throw err;
    }
    return d;
  }

  function claims(token) {
    try {
      var p = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
      return JSON.parse(decodeURIComponent(escape(atob(p + "===".slice((p.length + 3) % 4)))));
    } catch (e) { return {}; }
  }

  async function factors(token) {
    var user = await call("user", "GET", token);
    return (user.factors || []).filter(function (f) { return f.factor_type === "totp"; });
  }
  async function verifiedFactor(token) {
    return (await factors(token)).find(function (f) { return f.status === "verified"; }) || null;
  }
  async function verify(token, factorId, code) {
    var ch = await call("factors/" + factorId + "/challenge", "POST", token, {});
    return call("factors/" + factorId + "/verify", "POST", token, { challenge_id: ch.id, code: code });
  }
  function codeMessage(err) {
    return /verification|invalid|expired|challenge/i.test((err && (err.code || err.message)) || "")
      ? "That code is wrong or has expired. Type the current code from your authenticator app."
      : (err && err.message) || "That did not work. Try again.";
  }

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      // style through the CSSOM: the pages' CSP (style-src 'self') blocks style attributes.
      if (k === "text") el.textContent = attrs[k];
      else if (k === "style") el.style.cssText = attrs[k];
      else el.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }
  function codeInput(id) {
    return h("input", { type: "text", id: id, inputmode: "numeric", autocomplete: "one-time-code",
      maxlength: "6", pattern: "[0-9]{6}", class: "br-code", placeholder: "000000", required: "" });
  }

  // ===== The code step after logging in =====
  async function gate(token, sessionKey) {
    if (claims(token).aal === "aal2") return null;
    var factor = await verifiedFactor(token);
    if (!factor) return null;
    return new Promise(function (resolve) {
      var input = codeInput("wgg-2fa-code");
      var alert = h("p", { class: "wl-hint", role: "alert" });
      var go = h("button", { type: "submit", class: "btn btn-primary", text: "Continue" });
      var out = h("button", { type: "button", class: "btn btn-ghost", text: "Log out" });
      var form = h("form", { method: "dialog", novalidate: "" }, [
        h("h2", { class: "wl-step-title", text: "Enter your code" }),
        h("p", { text: "Two-step verification is on for this account. Open your authenticator app and type the 6-digit code for WeGoGym." }),
        h("div", { class: "br-field" }, [h("label", { for: "wgg-2fa-code", text: "Code" }), input]),
        alert,
        h("div", { class: "wl-actions" }, [out, go])
      ]);
      var dlg = h("dialog", { class: "wgg-2fa-dialog", "aria-label": "Two-step verification" }, [form]);
      dlg.style.cssText = "margin:auto;max-width:420px;width:calc(100% - 32px);border:0;border-radius:12px;padding:24px;";
      // Escape would close the dialog and leave the page signed in without the code.
      dlg.addEventListener("cancel", function (e) { e.preventDefault(); });
      out.addEventListener("click", function () {
        try { localStorage.removeItem(sessionKey); } catch (e) {}
        location.reload();
      });
      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var code = input.value.replace(/\s/g, "");
        if (!/^\d{6}$/.test(code)) { alert.textContent = "Type the 6 numbers from your authenticator app."; input.focus(); return; }
        go.disabled = true; go.textContent = "Checking…"; alert.textContent = "";
        try {
          var d = await verify(token, factor.id, code);
          dlg.close(); dlg.remove();
          resolve(d);
        } catch (err) {
          alert.textContent = codeMessage(err);
          input.select();
        } finally { go.disabled = false; go.textContent = "Continue"; }
      });
      // Inside the page's main area so the code line is styled like every other code line.
      (document.querySelector("main.wl") || document.body).appendChild(dlg);
      dlg.showModal();
      input.focus();
    });
  }

  // ===== The settings box on /business/ =====
  function settings(el, getToken, onSession) {
    async function draw() {
      el.textContent = "";
      el.appendChild(h("h3", { text: "Two-step verification" }));
      var all = await factors(await getToken());
      var on = all.find(function (f) { return f.status === "verified"; });
      var alert = h("p", { class: "wl-hint", role: "alert" });
      if (on) {
        var off = h("button", { type: "button", class: "btn btn-ghost", text: "Turn off" });
        off.addEventListener("click", async function () {
          if (!confirm("Turn off two-step verification? Anyone with your password could then log in.")) return;
          off.disabled = true;
          try { await call("factors/" + on.id, "DELETE", await getToken()); await draw(); }
          catch (err) { alert.textContent = err.message; off.disabled = false; }
        });
        el.appendChild(h("p", { text: "On. After your password, we ask for a code from your authenticator app." }));
        el.appendChild(h("div", { class: "wl-actions" }, [off]));
        el.appendChild(alert);
        return;
      }
      var start = h("button", { type: "button", class: "btn btn-primary", text: "Set up" });
      el.appendChild(h("p", { text: "Add a second step to logging in: a code from an authenticator app on your phone, such as Google Authenticator, 1Password or Authy. Someone who learns your password still cannot get in." }));
      el.appendChild(h("div", { class: "wl-actions" }, [start]));
      el.appendChild(alert);
      start.addEventListener("click", async function () {
        start.disabled = true; alert.textContent = "";
        try {
          var token = await getToken();
          // A set-up started earlier and never finished blocks a new one.
          for (var i = 0; i < all.length; i++) await call("factors/" + all[i].id, "DELETE", token).catch(function () {});
          var f = await call("factors", "POST", token, { factor_type: "totp", issuer: "WeGoGym",
            friendly_name: "WeGoGym " + new Date().toISOString().slice(0, 16) });
          drawSetup(f);
        } catch (err) { alert.textContent = err.message; start.disabled = false; }
      });
    }
    function drawSetup(f) {
      el.textContent = "";
      var input = codeInput("wgg-2fa-setup");
      var alert = h("p", { class: "wl-hint", role: "alert" });
      var go = h("button", { type: "submit", class: "btn btn-primary", text: "Turn on" });
      var form = h("form", { novalidate: "" }, [
        h("div", { class: "br-field" }, [h("label", { for: "wgg-2fa-setup", text: "6-digit code from the app" }), input]),
        alert,
        h("div", { class: "wl-actions" }, [go])
      ]);
      el.appendChild(h("h3", { text: "Two-step verification" }));
      el.appendChild(h("p", { text: "Scan this with your authenticator app, or type the key below into it. Then type the code it shows." }));
      el.appendChild(h("img", { src: f.totp.qr_code, alt: "QR code for your authenticator app", width: "180", height: "180", class: "wgg-2fa-qr",
        style: "background:#fff;padding:8px;" }));
      el.appendChild(h("p", {}, [h("code", { class: "wgg-2fa-key", text: f.totp.secret, style: "word-break:break-all;" })]));
      el.appendChild(form);
      form.addEventListener("submit", async function (e) {
        e.preventDefault();
        var code = input.value.replace(/\s/g, "");
        if (!/^\d{6}$/.test(code)) { alert.textContent = "Type the 6 numbers from your authenticator app."; input.focus(); return; }
        go.disabled = true; alert.textContent = "";
        try {
          onSession(await verify(await getToken(), f.id, code));
          await draw();
        } catch (err) { alert.textContent = codeMessage(err); go.disabled = false; input.select(); }
      });
      input.focus();
    }
    draw().catch(function () { el.textContent = ""; });
  }

  window.WGGAuth = {
    RULE: RULE, passwordProblem: passwordProblem, call: call, verifiedFactor: verifiedFactor,
    verify: verify, codeMessage: codeMessage, claims: claims, gate: gate, settings: settings
  };
})();
