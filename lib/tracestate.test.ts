import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as lib from './tracestate.ts';

test('exports', () => {
	assert.ok(lib.make instanceof Function);
	assert.ok(lib.parse instanceof Function);
});

test('parse :: keeps exactly 32 members, preserving order', () => {
	const ts =
		'bar01=01,bar02=02,bar03=03,bar04=04,bar05=05,bar06=06,bar07=07,bar08=08,bar09=09,bar10=10,bar11=11,bar12=12,bar13=13,bar14=14,bar15=15,bar16=16,bar17=17,bar18=18,bar19=19,bar20=20,bar21=21,bar22=22,bar23=23,bar24=24,bar25=25,bar26=26,bar27=27,bar28=28,bar29=29,bar30=30,bar31=31,bar32=32';
	const state = lib.parse(ts);
	assert.deepEqual(state.size, 32);
	assert.deepEqual(state.get('bar01'), '01');
	assert.deepEqual(state.get('bar32'), '32');
	assert.deepEqual(String(state), ts); // round-trips in the original order
});

test('set :: drops the oldest member when the list is full', () => {
	const state = lib.make();
	while (state.size < 32) state.set(`bar${state.size + 1}`, state.size + 1);
	assert.deepEqual(state.size, 32);

	state.set('bar33', 33);
	assert.deepEqual(state.size, 32);
	assert.deepEqual(state.get('bar33'), 33); // newest is kept
	assert.ok(!state.has('bar1')); // oldest is dropped
});

test('parse :: discards the entire tracestate when over 32 members', () => {
	const ts =
		'bar01=01,bar02=02,bar03=03,bar04=04,bar05=05,bar06=06,bar07=07,bar08=08,bar09=09,bar10=10,bar11=11,bar12=12,bar13=13,bar14=14,bar15=15,bar16=16,bar17=17,bar18=18,bar19=19,bar20=20,bar21=21,bar22=22,bar23=23,bar24=24,bar25=25,bar26=26,bar27=27,bar28=28,bar29=29,bar30=30,bar31=31,bar32=32,bar33=33';
	const state = lib.parse(ts);
	assert.deepEqual(state.size, 0);
});

test('set :: throws on an invalid key', () => {
	const state = lib.make();
	assert.throws(() => state.set('_123', 1));
	assert.deepEqual(state.size, 0);
});

test('parse :: discards on an invalid key', () => {
	const state = lib.parse('bar01=01,bar02=02,_123=03,bar04=04');
	assert.deepEqual(state.size, 0);
});

test('parse :: lowercases keys (case-insensitive)', () => {
	const tsLowerCase = 'vendorname1=value1,vendorname2=value2';
	const tsMixedCase = 'VeNdOrNaMe1=value1,vEnDoRnAmE2=value2';
	const stateLowerCase = lib.parse(tsLowerCase);
	const stateMixedCase = lib.parse(tsMixedCase);
	assert.deepEqual(stateLowerCase.get('vendorname1'), 'value1');
	assert.deepEqual(stateMixedCase.get('vendorname1'), 'value1');
	assert.deepEqual(stateLowerCase.toString(), stateMixedCase.toString());
});

test('set :: throws on an invalid value', () => {
	const state = lib.make();
	assert(state.set('key', 'value'));
	assert.throws(() => state.set('key', 'value,')); // Contains comma
	assert.throws(() => state.set('key', 'a'.repeat(257))); // Exceeds length
});

test('set :: moves an updated key to the front', () => {
	const state = lib.make();
	state.set('vendor1', 'value1');
	state.set('vendor2', 'value2');
	assert.deepEqual(String(state), 'vendor2=value2,vendor1=value1');
	state.set('vendor1', 'newValue');
	assert.deepEqual(String(state), 'vendor1=newValue,vendor2=value2');
});

test('parse :: treats @ as a regular keychar, discarding only a leading @', () => {
	assert.deepEqual(lib.parse('foo@=1,bar=2').size, 2);
	assert.deepEqual(lib.parse('foo@@bar=1,bar=2').size, 2);
	assert.deepEqual(lib.parse('foo@bar@baz=1,bar=2').size, 2);
	assert.deepEqual(lib.parse('@foo=1,bar=2').size, 0);
});

test('parse :: discards on an illegal value', () => {
	assert.deepEqual(lib.parse('foo=bar=baz').size, 0); // value contains '='
	assert.deepEqual(lib.parse('foo=,bar=3').size, 0); // empty value
});

test('parse :: discards on a member missing "="', () => {
	assert.deepEqual(lib.parse('foobar').size, 0); // no '=' at all
	assert.deepEqual(lib.parse('foo=1,bar').size, 0); // malformed trailing member
});

test('parse :: enforces the key length limit', () => {
	assert.deepEqual(lib.parse('z'.repeat(256) + '=1').size, 1); // 256 is the max
	assert.deepEqual(lib.parse('z'.repeat(257) + '=1').size, 0); // 257 is too long
	assert.deepEqual(lib.parse('t'.repeat(241) + '@' + 'v'.repeat(14) + '=1').size, 1);
	assert.deepEqual(lib.parse('t'.repeat(242) + '@v=1').size, 1);
	assert.deepEqual(lib.parse('t@' + 'v'.repeat(15) + '=1').size, 1);
});

test('parse :: allows empty and whitespace-only members', () => {
	const state = lib.parse('foo=1,,bar=2, \t ,baz=3');
	assert.deepEqual(state.size, 3);
	assert.deepEqual(state.get('foo'), '1');
	assert.deepEqual(state.get('bar'), '2');
	assert.deepEqual(state.get('baz'), '3');
});

test('parse :: ignores whitespace surrounding members', () => {
	const state = lib.parse('foo=1 \t , \t bar=2, \t baz=3');
	assert.deepEqual(state.size, 3);
	assert.deepEqual(state.get('foo'), '1');
	assert.deepEqual(state.get('bar'), '2');
	assert.deepEqual(state.get('baz'), '3');
});

test('parse :: de-duplicates repeated keys', () => {
	assert.deepEqual(String(lib.parse('foo=1,foo=1')), 'foo=1');
	const last = lib.parse('foo=1,foo=2');
	assert(String(last) === 'foo=1' || String(last) === 'foo=2');
});
