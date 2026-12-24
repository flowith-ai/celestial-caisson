// The scene files expect a browser. For geometry alone, a stand-in that answers every call is enough.
const any = new Proxy(function () {}, {
  get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : any),
  apply: () => any,
  construct: () => any,
  set: () => true,
});
globalThis.document ??= any;
globalThis.window ??= globalThis;
globalThis.location ??= { search: '', href: '' };
globalThis.Image ??= function () {};
