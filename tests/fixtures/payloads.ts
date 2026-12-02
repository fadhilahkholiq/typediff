export const EMPTY_INPUTS = ['', '   \n\t  \r\n'];

export const JSONC_COMMENTS_ONLY = `// header comment
/* block comment */
`;

export const YAML_COMMENTS_ONLY = `# only a yaml comment
# second line
`;

export const VALID_JSONC = `{
  // User profile payload
  "id": 42,
  "name": "Ada Lovelace",
  /* Nested roles */
  "roles": ["admin", "editor",], // trailing comma
  "active": true,
}`;

export const VALID_YAML = `# User configuration
id: 42
name: Ada Lovelace
roles:
  - admin
  - editor
active: true
meta:
  nullable: null
`;

export const MALFORMED_JSON = `{
  "id": 1,
  "broken": ,
  "name": "test"
}`;

export const MALFORMED_YAML = `user:
  name: Ada
  tags: [one, two
  active: true
`;

export const PROTO_POLLUTION_JSON = `{
  "__proto__": { "polluted": true },
  "constructor": { "prototype": { "hacked": true } },
  "prototype": "literal-value",
  "safe": 123
}`;

export const PROTO_POLLUTION_YAML = `__proto__:
  polluted: true
constructor:
  prototype:
    hacked: true
prototype: literal-value
safe: 123
`;

export const SPECIAL_KEYS_LEFT: Record<string, unknown> = {
  'first-name': 'Ada',
  '123key': 100,
  class: 'engineer',
  'a/b~c': true,
  ['__proto__']: { admin: false },
};

export const SPECIAL_KEYS_RIGHT: Record<string, unknown> = {
  'first-name': 'Grace',
  '123key': 100,
  class: 'admiral',
  'a/b~c': true,
  ['__proto__']: { admin: true },
};

export function createLargePayload(count: number): Record<string, unknown> {
  const items: Array<Record<string, unknown>> = [];
  for (let i = 0; i < count; i++) {
    items.push({
      id: i,
      key: `item-${i}`,
      active: i % 2 === 0,
      tags: ['alpha', 'beta'],
      nested: {
        score: i * 1.5,
        label: `Label ${i}`,
      },
    });
  }
  return {
    version: 1,
    total: count,
    items,
  };
}
