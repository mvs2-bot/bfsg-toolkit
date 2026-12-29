// Burger-Menü, Lampe und Schatten, Etagenlicht, Tageszähler seit Inkrafttreten des BFSG, Anfrageformular, Paketauswahl und Kurz-Check zum BFSG.
// Ohne Skript bleibt die Navigation einfach sichtbar und alles ist beleuchtet.
(function () {
  document.documentElement.classList.add('js');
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
    var senden = document.querySelector('[data-senden]');
    var shop = anfrage.elements.shop;
    var fehler = anfrage.querySelector('[data-fehler]');
    var meldung = senden.querySelector('[data-meldung]');
    anfrage.hidden = false;
    senden.hidden = false;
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
    senden.querySelector('[data-kopieren]').addEventListener('click', function () {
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

  // Kopfzeile: Markise erscheint, sobald gescrollt wird.
  if (kopf) {
    var rolle = function () { kopf.classList.toggle('gerollt', window.scrollY > 24); };
    window.addEventListener('scroll', rolle, { passive: true });
    rolle();
  }

  // Etagen: Licht und Farbe gehen an, wenn der Aufzug da ist. Kassenzettel: werden einmal gedruckt.
  var schalte = function (elemente, klasse, rand) {
    var b = new IntersectionObserver(function (eintraege) {
      eintraege.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add(klasse);
        b.unobserve(e.target);
      });
    }, { rootMargin: rand });
    elemente.forEach(function (el) { b.observe(el); });
  };
  schalte(document.querySelectorAll('[data-etage]'), 'an', '0px 0px -45% 0px');
  schalte(document.querySelectorAll('.schlitz'), 'gedruckt', '0px 0px -25% 0px');

  // Lampe: Der Zeiger (am Handy der Scrollstand) beleuchtet die Wände, Schatten fallen von ihm weg.
  var waende = document.querySelectorAll('[data-licht]');
  if (waende.length) {
    var x = window.innerWidth * 0.3;
    var y = window.innerHeight * 0.25;
    var geplant = false;
    var beleuchte = function () {
      geplant = false;
      waende.forEach(function (w) {
        var r = w.getBoundingClientRect();
        if (r.bottom < -80 || r.top > window.innerHeight + 80) return;
        w.style.setProperty('--mx', (x - r.left) + 'px');
        w.style.setProperty('--my', (y - r.top) + 'px');
        w.querySelectorAll('.wirft').forEach(function (t) {
          var q = t.getBoundingClientRect();
          var dx = q.left + q.width / 2 - x;
          var dy = q.top + q.height / 2 - y;
          var d = Math.hypot(dx, dy) || 1;
          var weite = Math.min(20, 5 + d / 45);
          t.style.setProperty('--sx', (dx / d * weite).toFixed(1));
          t.style.setProperty('--sy', (dy / d * weite).toFixed(1));
        });
      });
    };
    var plane = function () { if (!geplant) { geplant = true; requestAnimationFrame(beleuchte); } };
    window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse') { x = e.clientX; y = e.clientY; plane(); } }, { passive: true });
    window.addEventListener('scroll', plane, { passive: true });
    window.addEventListener('resize', plane);
    plane();
  }
})();
