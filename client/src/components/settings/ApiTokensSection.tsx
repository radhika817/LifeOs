import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  Plus,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { Badge, Button, Card, Modal } from '../ui';
import { useToast } from '../../context/ToastContext';

export interface ApiTokenItem {
  id: string;
  name: string;
  prefix: string;
  scopes: ('read' | 'propose')[];
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  calls_today?: number;
}

interface McpAuditEntry {
  id: string;
  tool_name: string;
  scope_used: string;
  status: 'ok' | 'denied' | 'error';
  duration_ms: number;
  input_summary: string | null;
  created_at: string;
}

interface ApiTokensSectionProps {
  mcpEnabled?: boolean;
  onToggleMcpEnabled?: (enabled: boolean) => void;
}

const CLAUDE_CONFIG_SNIPPET = `{
  "mcpServers": {
    "lifeos": {
      "command": "node",
      "args": ["/path/to/lifeos/mcp-server/dist/src/index.js"],
      "env": {
        "LIFEOS_API_URL": "http://localhost:5000",
        "LIFEOS_API_TOKEN": "lifeos_paste_your_token_here"
      }
    }
  }
}`;

const auditStatusVariant: Record<McpAuditEntry['status'], 'mint' | 'coral' | 'purple'> = {
  ok: 'mint',
  denied: 'coral',
  error: 'purple',
};

export function ApiTokensSection({
  mcpEnabled = true,
  onToggleMcpEnabled,
}: ApiTokensSectionProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [readScope, setReadScope] = useState(true);
  const [proposeScope, setProposeScope] = useState(true);
  const [expiryDays, setExpiryDays] = useState<string>('90');
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [activityTokenId, setActivityTokenId] = useState<string | null>(null);

  const { data: tokens = [], isLoading } = useQuery({
    queryKey: ['api-tokens'],
    queryFn: async () => {
      const data = await apiFetch<{ tokens: ApiTokenItem[] }>('/api/tokens');
      return data.tokens;
    },
  });

  const { data: activityData, isLoading: activityLoading } = useQuery({
    queryKey: ['api-token-activity', activityTokenId],
    enabled: Boolean(activityTokenId),
    queryFn: async () => {
      return apiFetch<{
        token: { id: string; name: string; prefix: string; last_used_at: string | null; calls_today: number };
        activity: McpAuditEntry[];
      }>(`/api/tokens/${activityTokenId}/activity?limit=50`);
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const scopes: ('read' | 'propose')[] = [];
      if (readScope) scopes.push('read');
      if (proposeScope) scopes.push('propose');
      let expires_at: string | null = null;
      if (expiryDays !== 'never') {
        const d = new Date();
        d.setDate(d.getDate() + Number(expiryDays));
        expires_at = d.toISOString();
      }
      return apiFetch<{ token: ApiTokenItem; secret: string }>('/api/tokens', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          scopes,
          expires_at,
        }),
      });
    },
    onSuccess: (data) => {
      setName('');
      setNewSecret(data.secret);
      setCopiedSecret(false);
      queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
      showToast('API token created. Copy it now.', 'success');
    },
    onError: () => showToast('Failed to create API token', 'error'),
  });

  const revokeMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiFetch(`/api/tokens/${id}`, { method: 'DELETE' });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-tokens'] });
      showToast('Token revoked', 'info');
    },
    onError: () => showToast('Failed to revoke token', 'error'),
  });

  const copyText = async (text: string, which: 'secret' | 'config') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'secret') {
        setCopiedSecret(true);
        setTimeout(() => setCopiedSecret(false), 2000);
      } else {
        setCopiedConfig(true);
        setTimeout(() => setCopiedConfig(false), 2000);
      }
    } catch {
      showToast('Copy failed — please copy manually', 'error');
    }
  };

  const canCreate = name.trim().length > 0 && (readScope || proposeScope) && !createMutation.isPending;

  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-accent-teal" />
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              API Tokens & MCP
            </h2>
            <p className="text-xs text-ink-muted">
              Connect Claude Desktop, Antigravity, or MCP Inspector. Write tools only propose actions for your confirmation.
            </p>
          </div>
        </div>

        {onToggleMcpEnabled && (
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-1.5 text-xs font-medium text-ink">
            <input
              type="checkbox"
              aria-label="Enable MCP access"
              checked={mcpEnabled}
              onChange={(e) => onToggleMcpEnabled(e.target.checked)}
              className="h-4 w-4 accent-accent-teal"
            />
            MCP enabled
          </label>
        )}
      </div>

      {!mcpEnabled && (
        <div className="rounded-xl border border-status-warning/40 bg-status-warning/10 px-3 py-2 text-xs text-status-warning">
          MCP access is currently disabled. All external API tokens will be rejected until re-enabled.
        </div>
      )}

      {newSecret && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-status-warning/40 bg-status-warning/10 p-3.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-status-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Copy your new API token now — it will not be shown again.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="flex-1 break-all rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 font-mono text-xs text-ink">
              {newSecret}
            </code>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => copyText(newSecret, 'secret')}
            >
              {copiedSecret ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedSecret ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (canCreate) createMutation.mutate();
        }}
        className="grid gap-3 rounded-xl border border-border-subtle bg-surface-elevated p-3.5 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end"
      >
        <div>
          <label htmlFor="mcp-token-name" className="block text-xs font-medium text-ink-muted">
            Token name
          </label>
          <input
            id="mcp-token-name"
            type="text"
            placeholder="e.g. Claude Desktop"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1 h-9 w-full rounded-xl border border-border-subtle bg-surface px-3 text-xs text-ink"
          />
        </div>

        <div className="flex items-center gap-3 pb-1.5">
          <label className="inline-flex items-center gap-1.5 text-xs text-ink">
            <input
              type="checkbox"
              checked={readScope}
              onChange={(e) => setReadScope(e.target.checked)}
              className="h-3.5 w-3.5 accent-accent-teal"
            />
            read
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-ink">
            <input
              type="checkbox"
              checked={proposeScope}
              onChange={(e) => setProposeScope(e.target.checked)}
              className="h-3.5 w-3.5 accent-accent-teal"
            />
            propose
          </label>
        </div>

        <div>
          <label htmlFor="mcp-token-expiry" className="block text-xs font-medium text-ink-muted">
            Expires
          </label>
          <select
            id="mcp-token-expiry"
            value={expiryDays}
            onChange={(e) => setExpiryDays(e.target.value)}
            className="mt-1 h-9 rounded-xl border border-border-subtle bg-surface px-2.5 text-xs text-ink"
          >
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="365">1 year</option>
            <option value="never">Never</option>
          </select>
        </div>

        <Button type="submit" variant="primary" size="sm" disabled={!canCreate}>
          <Plus className="h-3.5 w-3.5" />
          Create token
        </Button>
      </form>

      {isLoading ? (
        <div className="h-12 animate-pulse rounded-xl bg-surface-elevated" />
      ) : tokens.length === 0 ? (
        <p className="text-xs text-ink-muted">No API tokens created yet.</p>
      ) : (
        <ul className="divide-y divide-border-subtle">
          {tokens.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink">{t.name}</span>
                  <code className="rounded bg-surface-elevated px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                    {t.prefix}…
                  </code>
                  {t.scopes.map((s) => (
                    <Badge key={s} variant={s === 'propose' ? 'purple' : 'blue'}>
                      {s}
                    </Badge>
                  ))}
                  {t.revoked_at && <Badge variant="coral">Revoked</Badge>}
                </div>
                <p className="text-[11px] text-ink-muted">
                  Last used: {t.last_used_at ? new Date(t.last_used_at).toLocaleString() : 'Never'}
                  {' · '}Calls today: {t.calls_today ?? 0}
                  {t.expires_at ? ` · Expires ${new Date(t.expires_at).toLocaleDateString()}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setActivityTokenId(t.id)}
                >
                  <Activity className="h-3.5 w-3.5" />
                  Activity
                </Button>
                {!t.revoked_at && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => revokeMutation.mutate(t.id)}
                    disabled={revokeMutation.isPending}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="space-y-1.5 pt-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-ink-muted">
            Claude Desktop Config (`claude_desktop_config.json`)
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => copyText(CLAUDE_CONFIG_SNIPPET, 'config')}
          >
            {copiedConfig ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedConfig ? 'Copied' : 'Copy snippet'}
          </Button>
        </div>
        <pre className="overflow-x-auto rounded-xl border border-border-subtle bg-surface-elevated p-3 font-mono text-[11px] text-ink">
          {CLAUDE_CONFIG_SNIPPET}
        </pre>
      </div>

      {/* Token Activity Drawer / Modal */}
      <Modal
        open={Boolean(activityTokenId)}
        onClose={() => setActivityTokenId(null)}
        title={activityData ? `Activity · ${activityData.token.name}` : 'Token Activity'}
        maxWidthClass="sm:max-w-lg"
      >
        {activityLoading ? (
          <div className="space-y-2">
            <div className="h-10 animate-pulse rounded-xl bg-surface-elevated" />
            <div className="h-10 animate-pulse rounded-xl bg-surface-elevated" />
          </div>
        ) : activityData ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface-elevated px-3 py-2 text-xs text-ink-muted">
              <span>
                Last used:{' '}
                <strong className="text-ink">
                  {activityData.token.last_used_at
                    ? new Date(activityData.token.last_used_at).toLocaleString()
                    : 'Never'}
                </strong>
              </span>
              <span>
                Calls today: <strong className="text-ink">{activityData.token.calls_today}</strong>
              </span>
            </div>

            {activityData.activity.length === 0 ? (
              <p className="py-6 text-center text-xs text-ink-muted">
                No MCP calls recorded for this token yet.
              </p>
            ) : (
              <ul className="max-h-80 divide-y divide-border-subtle overflow-y-auto">
                {activityData.activity.map((entry) => (
                  <li key={entry.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-mono text-xs font-semibold text-ink">
                          {entry.tool_name}
                        </code>
                        <Badge variant={auditStatusVariant[entry.status]}>{entry.status}</Badge>
                        <span className="text-[11px] text-ink-muted">{entry.duration_ms}ms</span>
                      </div>
                      {entry.input_summary && (
                        <p className="truncate font-mono text-[11px] text-ink-muted">
                          {entry.input_summary}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 text-[11px] text-ink-muted">
                      {new Date(entry.created_at).toLocaleTimeString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </Modal>
    </Card>
  );
}
