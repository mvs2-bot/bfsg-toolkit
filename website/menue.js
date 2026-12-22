// Burger-Menü, Tageszähler seit Inkrafttreten des BFSG, Anfrageformular, Paketauswahl, Kurz-Check zum BFSG und Fig. 1.
// Ohne Skript bleibt die Navigation einfach sichtbar.
(function () {
  var kopf = document.querySelector('.kopf');
  var knopf = kopf && kopf.querySelector('.burger');
  var menue = kopf && kopf.querySelector('.navi');
  if (knopf && menue) {
    kopf.classList.add('mit-burger');
    knopf.hidden = false;

    var setze = function (offen) {
      kopf.classList.toggle('offen', offen);
      knopf.setAttribute('aria-expanded', String(offen));
    };

    knopf.addEventListener('click', function () {
      setze(knopf.getAttribute('aria-expanded') !== 'true');
    });
    menue.addEventListener('click', function (e) {
      if (e.target.closest('a')) setze(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && kopf.classList.contains('offen')) {
        setze(false);
        knopf.focus();
      }
    });
  }

  var tage = document.querySelector('[data-bfsg-tage]');
  if (tage) {
    var heute = new Date();
    var start = Date.UTC(2025, 5, 28);
    var jetzt = Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate());
    var anzahl = Math.floor((jetzt - start) / 86400000);
    if (anzahl > 0) {
      tage.querySelector('strong').textContent = anzahl.toLocaleString('de-DE') + ' Tage';
      tage.querySelector('span').textContent = 'ist das BFSG in Kraft';
    }
  }

  // Anfrageformular: baut nur den Text einer E-Mail zusammen und sendet selbst nichts. Ohne Skript bleibt der einfache E-Mail-Link.
  var EMPFAENGER = 'kontakt@bfsg-checkup.de';
  var anfrage = document.querySelector('[data-anfrage]');
  if (anfrage) {
    var shop = anfrage.elements.shop;
    var fehler = anfrage.querySelector('[data-fehler]');
    var meldung = anfrage.querySelector('[data-meldung]');
    anfrage.hidden = false;
    document.querySelector('[data-kontakt-mail]').hidden = true;

    var zeigeFehler = function (an) {
      fehler.hidden = !an;
      if (an) shop.setAttribute('aria-invalid', 'true');
      else shop.removeAttribute('aria-invalid');
    };
    // Bei einer allgemeinen Frage ist die Shop-Adresse freiwillig.
    var gueltig = function () {
      var frage = anfrage.elements.anliegen.value === 'Allgemeine Frage';
      return frage ? true : /^\S+\.\S{2,}$/.test(shop.value.trim());
    };
    var pruefe = function () {
      var ok = gueltig();
      zeigeFehler(!ok);
      if (!ok) shop.focus();
      return ok;
    };
    var betreff = function () { return anfrage.elements.anliegen.value; };
    var text = function () {
      var zeilen = ['Adresse des Shops: ' + shop.value.trim(), 'Shopsystem: ' + anfrage.elements.system.value];
      var nachricht = anfrage.elements.nachricht.value.trim();
      if (nachricht) zeilen.push('', nachricht);
      return zeilen.join('\r\n');
    };

    anfrage.addEventListener('input', function () {
      meldung.textContent = '';
      if (!fehler.hidden && gueltig()) zeigeFehler(false);
    });
    anfrage.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!pruefe()) return;
      window.location.href = 'mailto:' + EMPFAENGER + '?subject=' + encodeURIComponent(betreff()) + '&body=' + encodeURIComponent(text());
      meldung.textContent = 'Die E-Mail ist vorbereitet. Bitte senden Sie sie in Ihrem E-Mail-Programm ab.';
    });
    anfrage.querySelector('[data-kopieren]').addEventListener('click', function () {
      if (!pruefe()) return;
      var inhalt = 'An: ' + EMPFAENGER + '\r\nBetreff: ' + betreff() + '\r\n\r\n' + text();
      var misslungen = function () { meldung.textContent = 'Kopieren hat nicht geklappt. Schreiben Sie uns bitte direkt an ' + EMPFAENGER + '.'; };
      if (!navigator.clipboard) return misslungen();
      navigator.clipboard.writeText(inhalt).then(function () {
        meldung.textContent = 'Text kopiert. Fügen Sie ihn in eine neue E-Mail ein.';
      }, misslungen);
    });
  }

  // Knöpfe, die ein bestimmtes Anliegen vorwählen.
  document.querySelectorAll('[data-anliegen]').forEach(function (k) {
    k.addEventListener('click', function () { if (anfrage) anfrage.elements.anliegen.value = k.getAttribute('data-anliegen'); });
  });

  // Paketauswahl: Klick auf ein Paket setzt den Rahmen und wählt es im Anfrageformular aus.
  var raster = document.querySelector('#pakete [data-pakete]');
  if (raster && anfrage) {
    var pakete = raster.querySelectorAll('[data-paket]');
    raster.classList.add('waehlbar');
    var waehle = function (karte) {
      pakete.forEach(function (k) {
        var an = k === karte;
        k.classList.toggle('gewaehlt', an);
        k.querySelector('.knopf').classList.toggle('knopf-leer', !an);
      });
      anfrage.elements.anliegen.value = karte.getAttribute('data-paket');
    };
    pakete.forEach(function (karte) {
      karte.addEventListener('click', function () { waehle(karte); });
    });
  }

  // Kurz-Check: Kleinstunternehmen (§ 2 Nr. 17, § 3 Abs. 3 BFSG) und reine B2B-Shops sind in der Regel ausgenommen.
  var betroffen = document.querySelector('[data-betroffen]');
  if (betroffen) {
    var urteil = betroffen.querySelector('[data-urteil]');
    var URTEILE = {
      ja: ['Ihr Shop fällt voraussichtlich unter das BFSG.', 'Er muss dann barrierefrei sein. Der kostenlose Erst-Befund zeigt Ihnen, wo Sie stehen.'],
      klein: ['Ihr Shop ist voraussichtlich ausgenommen.', 'Für Dienstleistungen von Kleinstunternehmen gilt die Pflicht nicht. Wachsen Sie über eine der Grenzen, ändert sich das.'],
      firmen: ['Ihr Shop ist voraussichtlich nicht betroffen.', 'Das BFSG gilt für Angebote an Verbraucher. Können auch Privatleute bei Ihnen bestellen, sieht es anders aus.']
    };
    var ergebnis = function () {
      var f = betroffen.elements;
      if (f.verbraucher.value === 'nein') return 'firmen';
      if (f.verbraucher.value !== 'ja') return '';
      if (f.personen.value === 'gross' || f.umsatz.value === 'gross') return 'ja';
      return f.personen.value && f.umsatz.value ? 'klein' : '';
    };
    betroffen.hidden = false;
    betroffen.addEventListener('submit', function (e) { e.preventDefault(); });
    betroffen.addEventListener('change', function () {
      var e = ergebnis();
      if (urteil.getAttribute('data-ergebnis') === e) return;
      urteil.setAttribute('data-ergebnis', e);
      urteil.textContent = '';
      var absatz = function (inhalt, klasse) {
        var p = document.createElement('p');
        p.textContent = inhalt;
        if (klasse) p.className = klasse;
        urteil.appendChild(p);
        return p;
      };
      if (!e) return absatz('Noch nicht eindeutig. Bitte beantworten Sie auch die übrigen Fragen.');
      absatz(URTEILE[e][0], 'urteil-titel');
      absatz(URTEILE[e][1]);
      absatz('Das ist eine erste Einschätzung und keine Rechtsberatung.', 'urteil-fuss');
      if (e === 'ja') {
        var link = document.createElement('a');
        link.href = '#kontakt';
        link.className = 'knopf';
        link.textContent = 'Erst-Befund anfordern';
        urteil.appendChild(link);
      }
    });
  }

  // Fig. 1: Befund-Nummer wählen oder darauf zeigen, die Stelle in der Zeichnung wird hervorgehoben.
  var befundKnoepfe = document.querySelectorAll('[data-zeige]');
  var teile = document.querySelectorAll('.zeichnung [data-teil]');
  if (befundKnoepfe.length && teile.length) {
    var markiere = function (nr) {
      teile.forEach(function (t) { t.classList.toggle('aktiv', t.getAttribute('data-teil') === nr); });
    };
    var zeige = function (nr) {
      markiere(nr);
      befundKnoepfe.forEach(function (k) { k.setAttribute('aria-pressed', String(k.getAttribute('data-zeige') === nr)); });
    };
    var gedrueckt = function () {
      var k = document.querySelector('[data-zeige][aria-pressed="true"]');
      return k ? k.getAttribute('data-zeige') : '';
    };
    befundKnoepfe.forEach(function (k) {
      var nr = k.getAttribute('data-zeige');
      k.addEventListener('click', function () { zeige(gedrueckt() === nr ? '' : nr); });
      k.addEventListener('mouseenter', function () { markiere(nr); });
      k.addEventListener('mouseleave', function () { markiere(gedrueckt()); });
    });
    zeige('1');

    // Umschalter: dieselbe Zeichnung mit Mängeln oder behoben.
    var umschalter = document.querySelector('[data-umschalter]');
    var zeichnung = document.querySelector('.zeichnung');
    var titel = document.getElementById('fig1-t');
    var TITEL = {
      mangel: titel.textContent,
      behoben: 'Dieselbe Checkout-Seite nach der Korrektur: Das E-Mail-Feld ist beschriftet, der Knopf „Weiter“ hat kräftigen Kontrast, das Produktbild hat den Alternativtext „Shirt, blau“.'
    };
    umschalter.hidden = false;
    umschalter.addEventListener('click', function (e) {
      var k = e.target.closest('[data-zustand]');
      if (!k) return;
      var zustand = k.getAttribute('data-zustand');
      zeichnung.classList.toggle('behoben', zustand === 'behoben');
      titel.textContent = TITEL[zustand];
      umschalter.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === k)); });
    });
  }
})();
