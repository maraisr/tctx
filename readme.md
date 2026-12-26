<div align="left">

<samp>

# trace context [![licenses](https://licenses.dev/b/npm/tctx?style=dark)](https://licenses.dev/npm/tctx) [![w3c spec compliant](https://badgen.net/static/w3c%20spec%20compliant/✓?color=black)](https://w3c.github.io/trace-context/)

</samp>

**W3C [Trace Context](https://w3c.github.io/trace-context/)'s made simple**

<br>
<br>

<sup>

This is free to use software, but if you do like it, consider supporting me ❤️

[![sponsor me](https://badgen.net/badge/icon/sponsor?icon=github&label&color=gray)](https://github.com/sponsors/maraisr)
[![buy me a coffee](https://badgen.net/badge/icon/buymeacoffee?icon=buymeacoffee&label&color=gray)](https://www.buymeacoffee.com/marais)

</sup>

</div>

## ⚙️ Install

```sh
npm add tctx
```

## 🚀 Usage

```ts
// producer

import * as traceparent from 'tctx/traceparent';
import * as tracestate from 'tctx/tracestate';

fetch('/api', {
	headers: {
		traceparent: traceparent.make(),
		tracestate: tracestate.make({ key: 'value' }),
	},
});

// consumer

import * as traceparent from 'tctx/traceparent';
import * as tracestate from 'tctx/tracestate';

const parent = traceparent.parse(request.headers.traceparent);
const state = tracestate.parse(request.headers.tracestate);
state.set('vendor', 'value');

fetch('/downstream', {
	headers: {
		traceparent: parent.child(),
		tracestate: state,
	},
});
```

## 💨 Benchmark

- **new trace** no incoming header, so a new traceparent is made and serialized.
- **continue trace** a sampled incoming header is parsed, a child is branched and serialized.
- **continue unsampled** the same, but for an unsampled incoming header.
- **invalid header** an all-zero incoming header, which must be discarded for a fresh trace.

<!-- BEGIN BENCHMARK -->

```
✔ new trace           785,131 ops/sec
✔ continue trace      778,425 ops/sec
✔ continue unsampled  797,145 ops/sec
✔ invalid header      402,085 ops/sec
```

<details><summary>All candidates</summary>

```diff
new trace
+ ✔ tctx           785,131 ops/sec
  ✔ traceparent    289,909 ops/sec  2.71x
  ✔ trace-context  343,555 ops/sec  2.29x

continue trace
+ ✔ tctx           778,425 ops/sec
  ✔ traceparent    255,057 ops/sec  3.05x
  ✔ trace-context  580,150 ops/sec  1.34x

continue unsampled
+ ✔ tctx           797,145 ops/sec
  ✔ traceparent    255,958 ops/sec  3.11x
  ✔ trace-context  588,184 ops/sec  1.36x

invalid header
+ ✔ tctx           402,085 ops/sec
  ✘ traceparent
  ✔ trace-context  327,705 ops/sec  1.23x
```

</details>
<!-- END BENCHMARK -->

> `traceparent` fails **invalid header** because it continues the all-zero trace id instead of
> starting a fresh trace.

## License

MIT © [Marais Rossouw](https://marais.io)
