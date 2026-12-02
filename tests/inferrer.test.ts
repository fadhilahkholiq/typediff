import { describe, expect, it } from 'vitest';
import {
  emitTypeScript,
  emitZod,
  generateCode,
  inferSchemaIR,
  inferType,
  mergeTypeNodes,
  primitiveType,
  unionType,
} from '../src/core/inferrer';
import { SPECIAL_KEYS_LEFT, SPECIAL_KEYS_RIGHT } from './fixtures/payloads';

describe('inferrer / IR & merging', () => {
  it('flattens and deduplicates unions deterministically', () => {
    const u = unionType([
      primitiveType('null'),
      unionType([primitiveType('number'), primitiveType('string')]),
      primitiveType('number'),
    ]);

    expect(u.kind).toBe('union');
    if (u.kind === 'union') {
      expect(u.members.map((m) => (m.kind === 'primitive' ? m.type : m.kind))).toEqual([
        'string',
        'number',
        'null',
      ]);
    }
  });

  it('marks keys missing in one payload as optional and unions differing types', () => {
    const left = {
      id: 1,
      status: 'active',
      onlyA: true,
      nullable: null,
    };
    const right = {
      id: '1',
      status: 'active',
      onlyB: 42,
      nullable: 'present',
    };

    const merged = mergeTypeNodes(inferType(left), inferType(right));
    expect(merged.kind).toBe('object');
    if (merged.kind === 'object') {
      expect(merged.properties['id']?.optional).toBe(false);
      expect(merged.properties['id']?.type.kind).toBe('union');
      expect(merged.properties['status']?.optional).toBe(false);
      expect(merged.properties['onlyA']?.optional).toBe(true);
      expect(merged.properties['onlyB']?.optional).toBe(true);
      expect(merged.properties['nullable']?.optional).toBe(false);
      expect(merged.properties['nullable']?.type.kind).toBe('union');
    }
  });

  it('merges heterogeneous arrays into unified element shapes', () => {
    const payload = {
      mixed: [1, 'two', true, 4],
      records: [
        { id: 1, name: 'Alice' },
        { id: 2, active: true },
        null,
      ],
      emptyThenFilled: [],
    };
    const payloadB = {
      mixed: [5],
      records: [{ id: 3 }],
      emptyThenFilled: [10, 20],
    };

    const ts = generateCode(payload, payloadB, {
      target: 'typescript',
      source: 'merged',
      inlineNested: false,
    }).tsCode;

    expect(ts).toContain('emptyThenFilled: number[];');
    expect(ts).toContain('mixed: (string | number | boolean)[];');
    expect(ts).toContain('records: (RecordsItem | null)[];');
    expect(ts).toContain('active?: boolean;');
    expect(ts).toContain('id: number;');
    expect(ts).toContain('name?: string;');
  });

  it('supports left, right, and merged sources when one side is empty', () => {
    const a = { a: 1 };
    const b = { b: 'two' };

    expect(inferSchemaIR(a, b, 'left').kind).toBe('object');
    const leftOnlyTs = emitTypeScript(inferSchemaIR(a, b, 'left'));
    expect(leftOnlyTs).toContain('a: number;');
    expect(leftOnlyTs).not.toContain('b:');

    const rightOnlyTs = emitTypeScript(inferSchemaIR(a, b, 'right'));
    expect(rightOnlyTs).toContain('b: string;');
    expect(rightOnlyTs).not.toContain('a:');

    const mergedWithEmpty = emitTypeScript(
      inferSchemaIR(undefined, b, 'merged', { leftEmpty: true, rightEmpty: false }),
    );
    expect(mergedWithEmpty).toContain('b: string;');
  });
});

describe('inferrer / naming, quoting, and emitters', () => {
  it('deterministically deduplicates colliding nested type names (Address, Address2)', () => {
    const payload = {
      billing: {
        address: { city: 'NYC', zip: '10001' },
      },
      shipping: {
        address: { city: 'LA', country: 'US' },
      },
    };

    const ts = emitTypeScript(inferType(payload), {
      rootName: 'Order',
      tsStyle: 'interface',
      inlineNested: false,
    });

    expect(ts).toContain('export interface Order');
    expect(ts).toContain('export interface Billing');
    expect(ts).toContain('export interface Address');
    expect(ts).toContain('export interface Shipping');
    expect(ts).toContain('export interface Address2');
  });

  it('quotes invalid JS identifiers, reserved words, and __proto__', () => {
    const ir = inferSchemaIR(SPECIAL_KEYS_LEFT, SPECIAL_KEYS_RIGHT, 'merged');
    const ts = emitTypeScript(ir);
    const zod = emitZod(ir);

    expect(ts).toContain('"first-name": string;');
    expect(ts).toContain('"123key": number;');
    expect(ts).toContain('"class": string;');
    expect(ts).toContain('"a/b~c": boolean;');
    expect(ts).toContain('"__proto__": Proto;');

    expect(zod).toContain('"first-name": z.string(),');
    expect(zod).toContain('"123key": z.number(),');
    expect(zod).toContain('"class": z.string(),');
    expect(zod).toContain('"__proto__": ProtoSchema,');
  });

  it('supports TypeScript emitter options (interface vs type, exportKeyword, inlineNested, non-object root)', () => {
    const ir = inferType({ user: { id: 1 } });

    const typeAliasInline = emitTypeScript(ir, {
      rootName: 'Payload',
      tsStyle: 'type',
      exportKeyword: false,
      inlineNested: true,
    });
    expect(typeAliasInline).toContain('type Payload = {');
    expect(typeAliasInline).not.toContain('export ');
    expect(typeAliasInline).toContain('user: {\n    id: number;\n  };');

    const arrayRoot = emitTypeScript(inferType([1, 'a']), {
      tsStyle: 'interface',
      rootName: 'ListRoot',
    });
    expect(arrayRoot).toBe('export type ListRoot = (string | number)[];');
  });

  it('supports Zod emitter options (zodStrict, zodInferExport, exportKeyword, inlineNested, dependency order)', () => {
    const ir = inferSchemaIR(
      { user: { name: 'Ada' }, count: 1 },
      { user: { name: 'Ada', age: 36 }, count: 'one' },
      'merged',
    );

    const zod = emitZod(ir, {
      rootName: 'Account',
      zodStrict: true,
      zodInferExport: true,
      exportKeyword: true,
      inlineNested: false,
    });

    expect(zod).toContain("import { z } from 'zod';");
    expect(zod).toContain('export const UserSchema = z.object({');
    expect(zod).toContain('age: z.number().optional(),');
    expect(zod).toContain('}).strict();');
    expect(zod).toContain('count: z.union([z.string(), z.number()]),');
    expect(zod).toContain(
      'export type Account = z.infer<typeof AccountSchema>;',
    );

    // Ensure UserSchema is declared before AccountSchema (no TDZ error)
    const userIdx = zod.indexOf('const UserSchema');
    const rootIdx = zod.indexOf('const AccountSchema');
    expect(userIdx).toBeGreaterThan(-1);
    expect(rootIdx).toBeGreaterThan(userIdx);

    const inlineNoInfer = emitZod(ir, {
      zodStrict: false,
      zodInferExport: false,
      exportKeyword: false,
      inlineNested: true,
    });
    expect(inlineNoInfer).not.toContain('.strict()');
    expect(inlineNoInfer).not.toContain('z.infer');
    expect(inlineNoInfer).toContain('const RootPayloadSchema = z.object({');
  });
});
