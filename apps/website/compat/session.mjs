import path from 'node:path'

const MOTION_OFF = `(function () {
  var css = '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important;caret-color:transparent!important}::-webkit-scrollbar{width:0!important;height:0!important}.ui-toast-region{display:none!important}';
  var add = function () {
    var style = document.createElement('style');
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
})()`

const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

export async function installMotionOff(chrome) {
  await chrome.connection.send('Page.addScriptToEvaluateOnNewDocument', { source: MOTION_OFF })
}

async function settle(chrome, extraMs = 1500) {
  await chrome.evaluate('(function () { if (document.fonts && document.fonts.ready) return document.fonts.ready.then(function () { return true }); return true })()')
  await delay(extraMs)
  await chrome.evaluate('window.scrollTo(0, 0)')
}

export async function open(chrome, url) {
  await chrome.navigate(url)
  const mounted = await chrome.waitFor('document.getElementById("app") && document.getElementById("app").children.length > 0', 20000)
  await settle(chrome)
  return mounted
}

export async function login(chrome, account, password) {
  await chrome.fill('input[name=account]', account)
  await chrome.fill('input[type=password]', password)
  const consent = await chrome.evaluate(`(function () {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('.ui-checkbox'));
    var box = boxes.filter(function (candidate) { return (candidate.innerText || '').indexOf('我已阅读') >= 0; })[0];
    if (!box) return { found: false };
    var input = box.querySelector('input[type=checkbox]');
    var checked = box.getAttribute('data-state') === 'checked' || box.getAttribute('aria-checked') === 'true' || !!(input && input.checked);
    var r = box.getBoundingClientRect();
    return { found: true, checked: checked, x: r.left + r.width / 2, y: r.top + r.height / 2 };
  })()`)
  if (consent.found && !consent.checked)
    await chrome.clickAt({ x: consent.x, y: consent.y })
  await chrome.click('button[type=submit]')
  const reached = await chrome.waitFor('location.hash === "#/home"', 25000)
  await settle(chrome)
  return {
    status: reached ? 'ok' : 'failed',
    hash: await chrome.evaluate('location.hash'),
    text: await chrome.evaluate('(document.getElementById("app") ? document.getElementById("app").innerText : "").slice(0, 160)'),
  }
}

export async function captureRoutes(chrome, outDir, prefix, routes) {
  const captures = []
  for (const route of routes) {
    await chrome.evaluate(`location.hash = ${JSON.stringify(route)}`)
    await settle(chrome)
    const name = route.replace(/^#\//, '').replace(/\//g, '-') || 'home'
    const file = path.join(outDir, `${prefix}-${name}.png`)
    await chrome.screenshot(file)
    captures.push({ name, route, file })
  }
  return captures
}
