import { useEffect, useState } from 'react';
import { CreditCard, ReceiptText, Search, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useDebounce } from '../../hooks/useDebounce';
import { runAdminGlobalSearch } from '../../services/searchService';
import { formatCurrency, formatStatusLabel, getStatusVariant } from '../../utils/formatters';

export function GlobalSearchModal({ isOpen, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query.trim(), 300);
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (debouncedQuery.length < 2) {
      setResults(null);
      setError('');
      return;
    }

    let active = true;
    setLoading(true);
    setError('');

    runAdminGlobalSearch(debouncedQuery, { limit: 5 })
      .then((payload) => {
        if (active) setResults(payload?.data || null);
      })
      .catch((err) => {
        if (active) {
          setError(err?.response?.data?.message || 'Global search failed.');
          setResults(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [debouncedQuery, isOpen]);

  const goTo = (path) => {
    onClose();
    navigate(path);
  };

  const hasAnyResult =
    results &&
    ((results.customers?.items?.length || 0) > 0 ||
      (results.subscriptions?.items?.length || 0) > 0 ||
      (results.invoices?.items?.length || 0) > 0);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Global Admin Search"
      subtitle="Search across customers, emails, Stripe subscription IDs, and invoice numbers"
      size="lg"
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="stack">
        <div className="search-bar">
          <Search size={16} className="search-bar__icon" aria-hidden="true" />
          <input
            type="search"
            className="input input--with-left"
            placeholder="Type at least 2 characters (e.g., email, sub_..., INV-...)"
            aria-label="Global admin search input"
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>

        {error ? (
          <p className="text-sm" style={{ color: '#FCA5A5' }} role="alert">
            {error}
          </p>
        ) : loading ? (
          <p className="text-sm text-muted" aria-live="polite">
            Searching records...
          </p>
        ) : debouncedQuery.length < 2 ? (
          <p className="text-sm text-muted">
            Enter at least 2 characters to search customers, subscriptions, and invoices.
          </p>
        ) : !hasAnyResult ? (
          <p className="text-sm text-muted">
            No matches found for &ldquo;{debouncedQuery}&rdquo;.
          </p>
        ) : (
          <div className="stack">
            {results.customers?.items?.length > 0 ? (
              <div className="stack-sm">
                <div className="text-xs font-semibold text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <Users size={13} aria-hidden="true" />
                  Customers ({results.customers.total})
                </div>
                {results.customers.items.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="preview-list__item"
                    style={{ cursor: 'pointer', width: '100%', textAlign: 'left', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--color-border)' }}
                    onClick={() => goTo('/admin/customers')}
                  >
                    <div>
                      <div className="text-sm font-semibold">{c.name}</div>
                      <div className="text-xs text-muted">{c.email}</div>
                    </div>
                    <Badge variant={c.isActive ? 'success' : 'danger'}>
                      {c.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </button>
                ))}
              </div>
            ) : null}

            {results.subscriptions?.items?.length > 0 ? (
              <div className="stack-sm">
                <div className="text-xs font-semibold text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <CreditCard size={13} aria-hidden="true" />
                  Subscriptions ({results.subscriptions.total})
                </div>
                {results.subscriptions.items.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="preview-list__item"
                    style={{ cursor: 'pointer', width: '100%', textAlign: 'left', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--color-border)' }}
                    onClick={() => goTo('/admin/subscriptions')}
                  >
                    <div>
                      <div className="text-sm font-semibold">{s.stripeSubscriptionId}</div>
                      <div className="text-xs text-muted">
                        {s.customerName} · {formatStatusLabel(s.planId)} ({s.billingInterval})
                      </div>
                    </div>
                    <Badge variant={getStatusVariant(s.status)}>
                      {formatStatusLabel(s.status)}
                    </Badge>
                  </button>
                ))}
              </div>
            ) : null}

            {results.invoices?.items?.length > 0 ? (
              <div className="stack-sm">
                <div className="text-xs font-semibold text-muted" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <ReceiptText size={13} aria-hidden="true" />
                  Invoices ({results.invoices.total})
                </div>
                {results.invoices.items.map((inv) => (
                  <button
                    key={inv.id}
                    type="button"
                    className="preview-list__item"
                    style={{ cursor: 'pointer', width: '100%', textAlign: 'left', background: 'rgba(255,255,255,0.02)', border: '1px solid var(--color-border)' }}
                    onClick={() => goTo('/admin/invoices')}
                  >
                    <div>
                      <div className="text-sm font-semibold">{inv.invoiceNumber}</div>
                      <div className="text-xs text-muted">
                        {inv.customerName} · {formatCurrency(inv.amount, inv.currency)}
                      </div>
                    </div>
                    <Badge variant={getStatusVariant(inv.status)}>
                      {formatStatusLabel(inv.status)}
                    </Badge>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </Modal>
  );
}

