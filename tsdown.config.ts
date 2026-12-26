import type { UserConfig } from 'tsdown';

const config: UserConfig = {
	entry: {
		traceparent: 'lib/traceparent.ts',
		tracestate: 'lib/tracestate.ts',
	},
	outDir: '.',
	clean: false,
	format: ['esm', 'cjs'],
	platform: 'neutral',
	target: 'esnext',
	dts: true,
};

export default config;
