import type { FormatHint } from '../core/parser';

export interface WorkspacePreset {
  id: string;
  label: string;
  description: string;
  leftFormat: FormatHint;
  rightFormat: FormatHint;
  leftText: string;
  rightText: string;
}

export const WORKSPACE_PRESETS: readonly WorkspacePreset[] = [
  {
    id: 'api-v1-v2',
    label: 'API Response (v1 vs v2)',
    description: 'REST user payload evolution with optional keys, type shifts, and nested arrays',
    leftFormat: 'json',
    rightFormat: 'json',
    leftText: JSON.stringify(
      {
        id: 1042,
        email: 'ada@analytical.org',
        role: 'admin',
        profile: {
          displayName: 'Ada Lovelace',
          timezone: 'Europe/London',
        },
        billing: {
          address: {
            city: 'London',
            postalCode: 'SW1A 1AA',
          },
        },
        tokens: [
          { id: 'tok_1', scope: 'read' },
          { id: 'tok_2', scope: 'write' },
        ],
        legacyFlag: true,
      },
      null,
      2,
    ),
    rightText: JSON.stringify(
      {
        id: 'usr_1042',
        email: 'ada@analytical.org',
        role: 'owner',
        mfaEnabled: true,
        profile: {
          displayName: 'Ada Lovelace',
          avatarUrl: null,
        },
        billing: {
          address: {
            city: 'London',
            country: 'GB',
          },
        },
        tokens: [
          { id: 'tok_1', scope: 'read', expiresAt: '2027-01-01T00:00:00Z' },
          { id: 'tok_3', scope: 'admin' },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'k8s-yaml',
    label: 'Kubernetes Deployment (YAML)',
    description: 'Staging vs production YAML manifest diff with replicas, resources, and env vars',
    leftFormat: 'yaml',
    rightFormat: 'yaml',
    leftText: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: typediff-edge
  labels:
    env: staging
    tier: web
spec:
  replicas: 2
  template:
    spec:
      containers:
        - name: web
          image: ghcr.io/typediff/web:1.4.0
          resources:
            limits:
              cpu: "500m"
              memory: "256Mi"
          env:
            - name: LOG_LEVEL
              value: debug
`,
    rightText: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: typediff-edge
  labels:
    env: production
    tier: web
    compliance: soc2
spec:
  replicas: 6
  template:
    spec:
      containers:
        - name: web
          image: ghcr.io/typediff/web:1.5.2
          resources:
            limits:
              cpu: "1000m"
              memory: "512Mi"
          env:
            - name: LOG_LEVEL
              value: warn
            - name: STRICT_CSP
              value: true
`,
  },
  {
    id: 'jsonc-webhook',
    label: 'Webhook Event (JSONC)',
    description: 'JSON with comments and special header keys comparing event versions',
    leftFormat: 'json',
    rightFormat: 'json',
    leftText: `{
  // Incoming webhook event v1
  "event-id": "evt_01J9",
  "type": "invoice.created",
  "attempt": 1,
  "payload": {
    "amount": 4900,
    "currency": "USD",
    "customer-note": null
  }
}`,
    rightText: `{
  // Incoming webhook event v2
  "event-id": "evt_01J9",
  "type": "invoice.paid",
  "attempt": 2,
  "delivered-at": "2026-12-01T10:30:00Z",
  "payload": {
    "amount": 4900,
    "currency": "USD",
    "customer-note": "Paid via ACH",
    "receipt-url": "https://example.test/receipts/01J9"
  }
}`,
  },
];

export const DEFAULT_PRESET: WorkspacePreset = WORKSPACE_PRESETS[0]!;
