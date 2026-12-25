const test = require('node:test');
const assert = require('node:assert');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<div></div>');
Object.assign(global, { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true });
// Node 21+ has its own read-only navigator
if (!global.navigator) global.navigator = dom.window.navigator;
global.requestAnimationFrame = (fn) => setTimeout(fn, 0);
global.cancelAnimationFrame = clearTimeout;

// jsdom has no layout: each observer is recorded and fired by hand
const live = new Set();
global.ResizeObserver = class {
  constructor(callback) { this.callback = callback; }
  observe(element) { this.element = element; live.add(this); }
  disconnect() { live.delete(this); }
};

const React = require('react');
const { createRoot } = require('react-dom/client');
const { renderToStaticMarkup } = require('react-dom/server');
const sizeMe = require('..');
const { SizeMe, withSize } = sizeMe;

const h = React.createElement;
const act = (fn) => React.act(async () => { await fn(); });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const resize = (width, height) =>
  act(async () => {
    for (const o of [...live]) {
      o.element.getBoundingClientRect = () => ({ width, height });
      o.callback();
    }
    await sleep(40);
  });
async function mount(element) {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  await act(() => root.render(element));
  return {
    container,
    render: (next) => act(() => root.render(next)),
    unmount: () => act(() => { root.unmount(); container.remove(); }),
  };
}
const Show = ({ size, label }) => h('p', null, `${label || ''}${size ? `${size.width}x${size.height}` : 'no size'}`);
const placeholder = '<div style="width: 100%; height: 100%;"></div>';

test('rejects bad configuration', () => {
  assert.throws(() => withSize({ refreshRate: 15 }), /refreshRate lower than 16/);
  assert.throws(() => withSize({ refreshMode: 'foo' }), /refreshMode should have/);
  assert.throws(() => withSize({ monitorWidth: false, monitorHeight: false }), /at least one/);
});

test('shows a placeholder, then the size, and keeps observing the new node', async () => {
  const Sized = sizeMe({ monitorHeight: true })(Show);
  const m = await mount(h(Sized));
  assert.equal(m.container.innerHTML, placeholder);
  await resize(100, 50);
  assert.equal(m.container.textContent, '100x50');
  assert.equal(live.size, 1);
  assert.equal([...live][0].element, m.container.firstChild);
  await resize(200, 60);
  assert.equal(m.container.textContent, '200x60');
  await m.unmount();
  assert.equal(live.size, 0);
});

test('only reports the monitored dimension', async () => {
  const m = await mount(h(sizeMe()(Show)));
  await resize(100, 50);
  assert.equal(m.container.textContent, '100xnull');
  await m.unmount();
});

test('placeholder takes className and style; noPlaceholder skips it', async () => {
  const a = await mount(h(sizeMe()(Show), { className: 'foo', style: { height: 20 } }));
  assert.equal(a.container.innerHTML, '<div class="foo" style="height: 20px;"></div>');
  await a.unmount();
  const b = await mount(h(sizeMe({ noPlaceholder: true })(Show)));
  assert.equal(b.container.textContent, 'undefinedxundefined');
  await b.unmount();
});

test('passes new props through', async () => {
  const Sized = sizeMe()(Show);
  const m = await mount(h(Sized, { label: 'a:' }));
  await resize(10, 1);
  await m.render(h(Sized, { label: 'b:' }));
  assert.equal(m.container.textContent, 'b:10xnull');
  await m.unmount();
});

test('onSize gets the size and no size prop is passed', async () => {
  const sizes = [];
  const m = await mount(h(sizeMe({ monitorHeight: true })(Show), { onSize: (s) => sizes.push(s) }));
  await resize(100, 50);
  assert.deepEqual(sizes, [{ width: 100, height: 50 }]);
  assert.equal(m.container.textContent, 'no size');
  await m.unmount();
});

test('debounce waits for the refresh rate', async () => {
  const m = await mount(h(sizeMe({ refreshMode: 'debounce', refreshRate: 80 })(Show)));
  await resize(10, 1);
  assert.equal(m.container.innerHTML, placeholder);
  await act(() => sleep(100));
  assert.equal(m.container.textContent, '10xnull');
  await m.unmount();
});

test('throttle ends on the latest size', async () => {
  const sizes = [];
  const m = await mount(h(sizeMe({ refreshRate: 100 })(Show), { onSize: (s) => sizes.push(s.width) }));
  await resize(1, 1);
  await resize(2, 1);
  await resize(3, 1);
  await act(() => sleep(150));
  assert.equal(sizes[0], 1);
  assert.equal(sizes.at(-1), 3);
  await m.unmount();
});

test('<SizeMe> works with children and render, and follows config changes', async () => {
  for (const key of ['children', 'render']) {
    const props = { [key]: ({ size }) => h('p', null, `${size.width}x${size.height}`) };
    const m = await mount(h(SizeMe, props));
    await resize(100, 50);
    assert.equal(m.container.textContent, '100xnull');
    await m.render(h(SizeMe, { ...props, monitorHeight: true }));
    await resize(100, 50);
    assert.equal(m.container.textContent, '100x50');
    await m.unmount();
    assert.equal(live.size, 0);
  }
});

test('works in Strict Mode', async () => {
  const m = await mount(h(React.StrictMode, null, h(sizeMe()(Show))));
  await resize(10, 1);
  assert.equal(m.container.textContent, '10xnull');
  assert.equal(live.size, 1);
  await m.unmount();
  assert.equal(live.size, 0);
});

test('server rendering with noPlaceholders renders the component', () => {
  sizeMe.noPlaceholders = true;
  try {
    assert.match(renderToStaticMarkup(h(sizeMe()(Show))), /<p>undefinedxundefined<\/p>/);
  } finally {
    sizeMe.noPlaceholders = false;
  }
});

test('ES module imports work', async () => {
  const esm = await import('react-sizeme-19');
  assert.equal(esm.default, sizeMe);
  assert.equal(esm.SizeMe, SizeMe);
  assert.equal(esm.withSize, sizeMe);
});
