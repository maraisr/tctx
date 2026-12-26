import { bench, skip } from '../scripts/bench.ts';

const scenarios: Record<string, () => unknown> = {
	'new trace'() {
		return null;
	},

	'continue trace'() {
		return '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01';
	},

	'continue unsampled'() {
		return '00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-00';
	},

	'invalid header'() {
		return '00-00000000000000000000000000000000-0000000000000000-01';
	},
};

const candidates: Record<
	string,
	{
		lib: () => Promise<any>;
		run: (mod: any, header: string | null) => string;
	}
> = {
	tctx: {
		lib: () => import('./traceparent.ts'),
		run(m, header) {
			const parent = header && m.parse(header);
			return String(parent ? parent.child() : m.make());
		},
	},
	traceparent: {
		lib: () => import('traceparent'),
		run: (m, header) => String(m.default.startOrResume(header, { transactionSampleRate: 1 })),
	},
	'trace-context': {
		// @ts-expect-error: package ships no type declarations
		lib: () => import('trace-context'),
		run(m, header) {
			const parent = header && m.http.parseTraceParent(header);
			if (!parent) return m.http.serializeTraceParent(m.TraceParent.random());
			const child = parent.clone();
			child.spanId = m.randomSpanId();
			return m.http.serializeTraceParent(child);
		},
	},
};

const VALID = /^00-(?!0{32})[\da-f]{32}-(?!0{16})[\da-f]{16}-[\da-f]{2}$/;

for (const [scenario, value] of Object.entries(scenarios)) {
	for (const [name, candidate] of Object.entries(candidates)) {
		const mod = await candidate.lib();
		const baseline = name === 'tctx';

		const run = candidate.run.bind(0, mod);

		try {
			const input = value() as string | null;
			const output = run(input);
			if (!VALID.test(output)) {
				throw new Error(`Invalid traceparent: ${output}`);
			}
			if (input && VALID.test(input) && output.slice(3, 35) !== input.slice(3, 35)) {
				throw new Error('Trace id was not continued');
			}
		} catch (error) {
			if (baseline) throw error;
			skip(name, scenario, error);
			continue;
		}

		await bench(name, {
			group: scenario,
			baseline,
			fn: function* () {
				yield {
					0: value,
					bench(input: string | null) {
						return run(input);
					},
				};
			},
		});
	}
}
