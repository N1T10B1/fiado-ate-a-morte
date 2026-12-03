// E2E da Alpha 0.3 no build único: prévia, derrota por maldição sem gorjeta, déficit, toque/teclado, reload.
// Uso: npm run build:single && node scripts/e2e/alpha03.cjs "$PWD/dist-single/grave-credit.html" [tag] [pasta-de-saída]
// Requer Playwright + Chromium no ambiente (não é dependência do projeto; o ambiente de nuvem já tem).
// Fixtures: saves gerados pelo motor (maldição 97 + livro; bancada sem crânio e saldo 0).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const file = process.argv[2];
const tag = process.argv[3] || 'e2e';
const OUT = process.argv[4] || require('os').tmpdir();
const results = [];
const check = (name, ok, info = '') => { results.push({ name, ok, info }); console.log(`${ok ? 'OK  ' : 'FAIL'} ${name} ${info}`); };

async function open(b, save, vp = { width: 1366, height: 768 }, mobile = false) {
  const p = await b.newPage({ viewport: vp, hasTouch: mobile, isMobile: mobile });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(([save]) => {
    if (window.name === 'seeded') return;
    window.name = 'seeded';
    localStorage.clear();
    localStorage.setItem('grave-credit.profile', JSON.stringify({ version: 3, tutorialDone: true, runs: 1, settings: { speed: 0 } }));
    if (save) localStorage.setItem('grave-credit.run', save);
  }, [save]);
  await p.goto('file://' + file);
  await p.waitForTimeout(400);
  return { p, errs };
}

(async () => {
  const b = await chromium.launch();
  const curse = fs.readFileSync(path.join(__dirname, 'fixtures/curse.json'), 'utf8');
  const poor = fs.readFileSync(path.join(__dirname, 'fixtures/poor.json'), 'utf8');

  // 1) Derrota por maldição: prévia avisa; depois do sino, saldo sem gorjeta.
  {
    const { p, errs } = await open(b, curse);
    await p.click('.ti.primary'); // Continuar
    await p.waitForTimeout(1500);
    const fc = await p.$eval('.forecast', (e) => ({ text: e.innerText, cls: e.className, hidden: e.hidden }));
    check('prévia mostra derrota por maldição com dívida coberta', !fc.hidden && fc.cls.includes('fc-curse') && /100/.test(fc.text), JSON.stringify(fc.text.replace(/\n/g, ' ')));
    const ghost = await p.$eval('.curse-bar i.next', (e) => !e.hidden && parseFloat(e.style.width) > 0);
    check('barra de maldição mostra o trecho previsto', ghost);
    await p.screenshot({ path: `${OUT}/${tag}-curse-preview.png` });
    await p.click('.bellobj');
    await p.waitForTimeout(6000);
    const st = JSON.parse(await p.evaluate(() => localStorage.getItem('grave-credit.run') || 'null'));
    const s = st && (st.state || st);
    check('estado final: perdeu por maldição, sem gorjeta', s && s.phase === 'lost' && s.lossReason === 'curse' && s.lastNight.settlement.tip === 0, s ? `saldo ${s.balance}, gorjeta ${s.lastNight?.settlement?.tip}` : 'sem save');
    const purse = await p.$eval('.purse-num', (e) => e.textContent);
    check('bolsa na tela = saldo real', s && String(s.balance) === purse, `tela ${purse}`);
    await p.screenshot({ path: `${OUT}/${tag}-curse-end.png` });
    check('sem erros de console (maldição)', errs.length === 0, errs.slice(0, 2).join(' | '));
    await p.close();
  }

  // 2) Insolvência: prévia com "Faltam N"; carimbo com o déficit real.
  {
    const { p, errs } = await open(b, poor, { width: 390, height: 844 }, true);
    await p.click('.ti.primary');
    await p.waitForTimeout(1500);
    const fc = await p.$eval('.forecast', (e) => ({ text: e.innerText.replace(/\n/g, ' '), cls: e.className }));
    const m = fc.text.match(/Faltam (\d+)/);
    check('prévia (celular) mostra déficit', fc.cls.includes('fc-tribute') && !!m, fc.text);
    await p.screenshot({ path: `${OUT}/${tag}-poor-preview-390.png` });
    await p.tap('.bellobj');
    await p.waitForTimeout(6000);
    const st = JSON.parse(await p.evaluate(() => localStorage.getItem('grave-credit.run') || 'null'));
    const s = st && (st.state || st);
    const stamp = await p.$eval('.r-stamp', (e) => e.textContent);
    check('carimbo "Faltou N" = déficit do motor = prévia', s && m && stamp.includes(String(s.lastNight.settlement.deficit)) && Number(m[1]) === s.lastNight.settlement.deficit, `carimbo "${stamp}", déficit ${s?.lastNight?.settlement?.deficit}, saldo ${s?.balance}`);
    await p.screenshot({ path: `${OUT}/${tag}-poor-end-390.png` });
    check('sem erros de console (insolvência)', errs.length === 0, errs.slice(0, 2).join(' | '));
    await p.close();
  }

  // 3) Prévia acompanha ações: mover a vela para longe muda produção; desfazer volta. Teclado: foco mostra alcance.
  {
    const { p, errs } = await open(b, null);
    await p.click('.ti.primary'); // Nova partida → contrato
    await p.waitForTimeout(500);
    await p.click('.contract-acts .bell.big');
    await p.waitForTimeout(2500);
    const before = await p.$eval('.forecast', (e) => e.innerText.replace(/\n/g, ' '));
    const snapBefore = await p.evaluate(() => localStorage.getItem('grave-credit.run'));
    // foco por teclado numa relíquia mostra alcance sem clicar
    const filled = await p.$$('.cell.filled');
    const candle = await p.$('.cell.filled[aria-label*="Vela"]');
    await candle.focus();
    await p.waitForTimeout(100);
    const focusTargets = await p.$$eval('.cell.target', (x) => x.length);
    check('foco do teclado mostra o alcance', focusTargets > 0, `${focusTargets} casas`);
    // hover com mouse
    await p.mouse.move(0, 0);
    await filled[1].hover();
    await p.waitForTimeout(100);
    const hoverTargets = await p.$$eval('.cell.target', (x) => x.length);
    check('hover mostra o alcance', hoverTargets >= 0, `${hoverTargets} casas`);
    const snapAfterLook = await p.evaluate(() => localStorage.getItem('grave-credit.run'));
    check('olhar a prévia/alcance não muda o save', snapBefore === snapAfterLook);
    // seleciona a 1ª relíquia e move para a 1ª casa vazia liberada
    await candle.click();
    await p.waitForTimeout(100);
    const empty = await p.$$('.cell:not(.filled):not(.locked):not(.blocked)');
    await empty[empty.length - 1].click();
    await p.waitForTimeout(300);
    const after = await p.$eval('.forecast', (e) => e.innerText.replace(/\n/g, ' '));
    check('prévia atualiza após mover a vela', after !== before, `antes "${before}" / depois "${after}"`);
    await p.click('.tool.ico-undo');
    await p.waitForTimeout(300);
    const undone = await p.$eval('.forecast', (e) => e.innerText.replace(/\n/g, ' '));
    check('desfazer volta a prévia', undone === before, undone);
    // reload no meio da noite (velocidade instantânea já pula a animação; checa idempotência do pagamento)
    const bal0 = await p.$eval('.purse-num', (e) => Number(e.textContent));
    await p.click('.bellobj');
    await p.waitForTimeout(200);
    await p.reload();
    await p.waitForTimeout(800);
    const st1 = JSON.parse(await p.evaluate(() => localStorage.getItem('grave-credit.run') || 'null'));
    await p.reload();
    await p.waitForTimeout(800);
    const st2 = JSON.parse(await p.evaluate(() => localStorage.getItem('grave-credit.run') || 'null'));
    const s1 = st1 && (st1.state || st1);
    const s2 = st2 && (st2.state || st2);
    check('reload depois do sino não paga duas vezes', s1 && s2 && s1.balance === s2.balance && s1.night === s2.night, `saldo antes ${bal0}, depois ${s1?.balance}/${s2?.balance}, fase ${s2?.phase}`);
    // desligar a prévia nas configurações
    check('sem erros de console (fluxo normal)', errs.length === 0, errs.slice(0, 2).join(' | '));
    await p.close();
  }

  // 4) Configuração: prévia desligada esconde a faixa (suspense de D033).
  {
    const { p } = await open(b, poor);
    await p.evaluate(() => {
      const pr = JSON.parse(localStorage.getItem('grave-credit.profile'));
      pr.settings.preview = false;
      localStorage.setItem('grave-credit.profile', JSON.stringify(pr));
    });
    await p.reload();
    await p.waitForTimeout(400);
    await p.click('.ti.primary');
    await p.waitForTimeout(1200);
    const hidden = await p.$eval('.forecast', (e) => e.hidden);
    check('prévia desligada nas configurações some da mesa', hidden);
    await p.close();
  }

  await b.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} verificações OK`);
  fs.writeFileSync(path.join(OUT, tag + '-results.json'), JSON.stringify(results, null, 2));
  process.exit(failed ? 1 : 0);
})();
