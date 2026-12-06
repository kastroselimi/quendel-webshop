(function () {
  "use strict";

  var mem = {};
  var store = {
    get: function (k, fallback) {
      try { var v = window.localStorage.getItem(k); return v === null ? fallback : JSON.parse(v); }
      catch (e) { return k in mem ? mem[k] : fallback; }
    },
    set: function (k, v) {
      try { window.localStorage.setItem(k, JSON.stringify(v)); }
      catch (e) { mem[k] = v; }
    },
    remove: function (k) {
      try { window.localStorage.removeItem(k); } catch (e) { delete mem[k]; }
    }
  };

  var products = {
    pro:      { name: "Quendel Pro",  cycle: true,  price: { m: 7.90, y: 79.00 }, min: 1 },
    team:     { name: "Quendel Team", cycle: true,  price: { m: 6.50, y: 65.00 }, min: 3, perSeat: true },
    desktop:  { name: "Quendel Desktop (Einmalkauf)", cycle: false, price: { once: 119.00 }, min: 1 },
    workshop: { name: "Einrichtungs-Workshop, 60 Min. online", cycle: false, price: { once: 149.00 }, min: 1 }
  };
  var cycleNames = { m: "monatlich", y: "jährlich", once: "einmalig" };
  var eur = new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" });

  function getCart() { return store.get("quendel-cart", []); }
  function setCart(c) { store.set("quendel-cart", c); updateBadge(); }
  function linePrice(item) {
    var p = products[item.id]; if (!p) return 0;
    return p.price[item.cycle] * item.qty;
  }
  function cartTotal(c) { return c.reduce(function (s, i) { return s + linePrice(i); }, 0); }
  function itemLabel(item) {
    var p = products[item.id];
    return p.name + (p.perSeat ? " (" + item.qty + " Personen)" : "");
  }

  function say(msg) {
    var r = document.getElementById("live-status");
    if (!r) return;
    r.textContent = "";
    window.setTimeout(function () { r.textContent = msg; }, 50);
  }

  function updateBadge() {
    var n = getCart().length;
    document.querySelectorAll("[data-cart-count]").forEach(function (el) { el.textContent = n; });
    document.querySelectorAll("[data-cart-label]").forEach(function (el) {
      el.textContent = n === 1 ? "1 Artikel" : n + " Artikel";
    });
  }

  function initNav() {
    var btn = document.querySelector(".nav-toggle");
    var nav = document.getElementById("hauptnavigation");
    if (!btn || !nav) return;
    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      nav.classList.toggle("open", !open);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        btn.setAttribute("aria-expanded", "false"); nav.classList.remove("open"); btn.focus();
      }
    });
  }

  function currentCycle() {
    var r = document.querySelector('input[name="abrechnung"]:checked');
    return r ? r.value : "m";
  }
  function renderPrices() {
    var cyc = currentCycle();
    document.querySelectorAll("[data-price-for]").forEach(function (el) {
      var p = products[el.getAttribute("data-price-for")];
      el.textContent = eur.format(p.price[cyc]);
    });
    document.querySelectorAll("[data-price-unit]").forEach(function (el) {
      var per = el.getAttribute("data-price-unit");
      el.textContent = (per === "seat" ? "pro Person und " : "pro ") + (cyc === "m" ? "Monat" : "Jahr") + ", inkl. 20 % USt." + (cyc === "y" ? " – 2 Monate gratis" : "");
    });
  }
  function addToCart(id) {
    var p = products[id]; if (!p) return;
    var cyc = p.cycle ? currentCycle() : "once";
    var c = getCart();
    var existing = c.find(function (i) { return i.id === id; });
    if (existing) {
      existing.cycle = cyc;
      if (!p.cycle || p.perSeat) existing.qty += p.perSeat ? 1 : 0;
    } else {
      c.push({ id: id, cycle: cyc, qty: p.min });
    }
    setCart(c); renderCart();
    say(p.name + " (" + cycleNames[cyc] + ") wurde in den Warenkorb gelegt. Warenkorb: " + c.length + " Artikel, Summe " + eur.format(cartTotal(c)) + ".");
  }
  function renderCart() {
    var box = document.getElementById("cart-body");
    if (!box) return;
    var c = getCart();
    var empty = document.getElementById("cart-empty");
    var filled = document.getElementById("cart-filled");
    if (!c.length) { empty.hidden = false; filled.hidden = true; return; }
    empty.hidden = true; filled.hidden = false;
    box.innerHTML = "";
    c.forEach(function (item, idx) {
      var p = products[item.id];
      var tr = document.createElement("tr");
      var qtyCell = p.perSeat
        ? '<label class="sr-only" for="qty-' + idx + '">Anzahl Personen für ' + p.name + '</label>' +
          '<input class="qty" type="number" inputmode="numeric" id="qty-' + idx + '" min="' + p.min + '" max="250" value="' + item.qty + '" data-qty="' + idx + '">'
        : String(item.qty);
      tr.innerHTML =
        '<td>' + p.name + '</td>' +
        '<td>' + cycleNames[item.cycle] + '</td>' +
        '<td>' + qtyCell + '</td>' +
        '<td class="num">' + eur.format(linePrice(item)) + '</td>' +
        '<td><button type="button" class="icon-btn" data-remove="' + idx + '" aria-label="' + p.name + ' entfernen">' +
        '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg></button></td>';
      box.appendChild(tr);
    });
    document.getElementById("cart-sum").textContent = eur.format(cartTotal(c));
  }
  function initShop() {
    if (!document.getElementById("shop")) return;
    document.querySelectorAll('input[name="abrechnung"]').forEach(function (r) {
      r.addEventListener("change", function () {
        renderPrices();
        say("Preise werden jetzt " + (currentCycle() === "m" ? "monatlich" : "jährlich") + " angezeigt.");
      });
    });
    document.querySelectorAll("[data-add]").forEach(function (b) {
      b.addEventListener("click", function () { addToCart(b.getAttribute("data-add")); });
    });
    var body = document.getElementById("cart-body");
    body.addEventListener("click", function (e) {
      var b = e.target.closest("[data-remove]"); if (!b) return;
      var c = getCart(); var idx = +b.getAttribute("data-remove");
      var removed = c.splice(idx, 1)[0]; setCart(c); renderCart();
      say(products[removed.id].name + " wurde entfernt. Warenkorb: " + c.length + " Artikel.");
      var heading = document.getElementById("warenkorb-titel"); if (heading) heading.focus();
    });
    body.addEventListener("change", function (e) {
      var inp = e.target.closest("[data-qty]"); if (!inp) return;
      var c = getCart(); var it = c[+inp.getAttribute("data-qty")]; var p = products[it.id];
      var v = Math.max(p.min, Math.min(250, parseInt(inp.value, 10) || p.min));
      it.qty = v; setCart(c);
      document.getElementById("cart-sum").textContent = eur.format(cartTotal(c));
      inp.closest("tr").querySelector(".num").textContent = eur.format(linePrice(it));
      if (String(v) !== inp.value) inp.value = v;
      say("Anzahl auf " + v + " Personen gesetzt. Neue Summe " + eur.format(cartTotal(c)) + ".");
    });
    renderPrices(); renderCart();
  }

  var msgs = {
    valueMissing: function (label) { return "Bitte füllen Sie das Feld „" + label + "“ aus."; },
    typeMismatch: function () { return "Bitte geben Sie eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.at."; },
    tooShort: function (label, el) { return "„" + label + "“ muss mindestens " + el.minLength + " Zeichen lang sein."; },
    check: function () { return "Bitte bestätigen Sie diese Angabe, um fortzufahren."; },
    radio: function (label) { return "Bitte wählen Sie eine Option bei „" + label + "“."; }
  };
  function fieldLabel(el) {
    if (el.type === "radio") { var fs = el.closest("fieldset"); return fs ? fs.querySelector("legend").textContent.replace("(Pflichtfeld)", "").trim() : el.name; }
    var l = document.querySelector('label[for="' + el.id + '"]');
    return l ? l.textContent.replace("(Pflichtfeld)", "").trim() : el.name;
  }
  function validateForm(form) {
    var errors = [];
    var seenRadio = {};
    form.querySelectorAll("input, select, textarea").forEach(function (el) {
      if (el.disabled || el.type === "hidden") return;
      var errEl = document.getElementById(el.getAttribute("data-error") || (el.id + "-fehler"));
      var msg = "";
      if (el.type === "radio") {
        if (seenRadio[el.name]) return; seenRadio[el.name] = true;
        if (el.required && !form.querySelector('input[name="' + el.name + '"]:checked')) msg = msgs.radio(fieldLabel(el));
        var group = form.querySelectorAll('input[name="' + el.name + '"]');
        group.forEach(function (g) { g.setAttribute("aria-invalid", msg ? "true" : "false"); });
      } else {
        var v = el.validity;
        if (el.type === "checkbox" && el.required && !el.checked) msg = msgs.check();
        else if (v.valueMissing) msg = msgs.valueMissing(fieldLabel(el));
        else if (v.typeMismatch) msg = msgs.typeMismatch();
        else if (v.tooShort) msg = msgs.tooShort(fieldLabel(el), el);
        el.setAttribute("aria-invalid", msg ? "true" : "false");
      }
      if (errEl) errEl.textContent = msg;
      if (msg) errors.push({ el: el, msg: msg });
    });
    return errors;
  }
  function showSummary(form, errors) {
    var box = form.querySelector(".error-summary");
    if (!errors.length) { box.hidden = true; return; }
    var list = box.querySelector("ul"); list.innerHTML = "";
    errors.forEach(function (er) {
      var li = document.createElement("li"); var a = document.createElement("a");
      a.href = "#" + er.el.id; a.textContent = er.msg;
      a.addEventListener("click", function (e) { e.preventDefault(); er.el.focus(); });
      li.appendChild(a); list.appendChild(li);
    });
    box.querySelector("h2").textContent = errors.length === 1 ? "Bitte korrigieren Sie 1 Angabe" : "Bitte korrigieren Sie " + errors.length + " Angaben";
    box.hidden = false; box.focus();
  }

  function initCheckout() {
    var form = document.getElementById("kasse-form");
    if (!form) return;
    var c = getCart();
    var list = document.getElementById("order-items");
    var sum = document.getElementById("order-sum");
    if (!c.length) {
      document.getElementById("order-empty").hidden = false;
      form.querySelector('button[type="submit"]').disabled = true;
    } else {
      c.forEach(function (it) {
        var li = document.createElement("li");
        li.textContent = itemLabel(it) + " – " + cycleNames[it.cycle] + ": " + eur.format(linePrice(it));
        list.appendChild(li);
      });
      sum.textContent = eur.format(cartTotal(c));
    }
    var b2b = document.getElementById("kauf-als-firma");
    var firm = document.getElementById("firmenangaben");
    b2b.addEventListener("change", function () {
      firm.hidden = !b2b.checked;
      firm.querySelectorAll("input").forEach(function (i) { i.disabled = !b2b.checked; });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var errors = validateForm(form);
      showSummary(form, errors);
      if (errors.length) return;
      var ok = document.getElementById("kasse-erfolg");
      var nr = "Q-" + new Date().getFullYear() + "-" + String(Math.floor(Math.random() * 90000) + 10000);
      ok.querySelector("[data-order-nr]").textContent = nr;
      form.hidden = true; ok.hidden = false; ok.focus();
      setCart([]);
      mockTrack("purchase", { value: cartTotal(c) });
    });
  }

  function initContact() {
    var form = document.getElementById("kontakt-form");
    if (!form) return;
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var errors = validateForm(form);
      showSummary(form, errors);
      if (errors.length) return;
      var ok = document.getElementById("kontakt-erfolg");
      form.hidden = true; ok.hidden = false; ok.focus();
    });
  }

  function mockTrack(evt, data) {
    var consent = store.get("quendel-consent", null);
    if (consent && consent.statistik) {
      if (window.console) console.info("[Demo-Analyse] Ereignis:", evt, data || {}, "– keine Daten übertragen");
    }
  }
  function initConsent() {
    var dlg = document.getElementById("consent-dialog");
    if (!dlg || typeof dlg.showModal !== "function") return;
    var stat = document.getElementById("consent-statistik");
    var opener = null;
    function save(statistik) {
      store.set("quendel-consent", { notwendig: true, statistik: !!statistik, zeitpunkt: new Date().toISOString(), version: 1 });
      dlg.close();
      say(statistik ? "Einstellungen gespeichert: Statistik erlaubt." : "Einstellungen gespeichert: nur notwendige Speicherung.");
      if (opener) opener.focus();
      mockTrack("pageview", { seite: location.pathname });
    }
    dlg.querySelector("[data-consent-all]").addEventListener("click", function () { save(true); });
    dlg.querySelector("[data-consent-none]").addEventListener("click", function () { save(false); });
    dlg.querySelector("[data-consent-save]").addEventListener("click", function () { save(stat.checked); });
    dlg.addEventListener("cancel", function (e) {
      e.preventDefault(); save(false);
    });
    document.querySelectorAll("[data-open-consent]").forEach(function (b) {
      b.addEventListener("click", function () {
        opener = b;
        var c = store.get("quendel-consent", null);
        stat.checked = !!(c && c.statistik);
        dlg.showModal();
      });
    });
    var existing = store.get("quendel-consent", null);
    if (!existing) { stat.checked = false; dlg.showModal(); }
    else mockTrack("pageview", { seite: location.pathname });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initNav(); updateBadge(); initShop(); initCheckout(); initContact(); initConsent();
  });
})();
