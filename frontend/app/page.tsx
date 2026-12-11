"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, BadgeCheck, BarChart3, Check,
  CheckCircle2, CircleDollarSign, Clipboard, Copy, LockKeyhole,
  LogOut, Menu, ShieldCheck, Sparkles, Wallet, X, Zap,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

type Plan = { id: string; name: string; paymentAmount: number; fundedAmount: number };
type User = { id: string; name: string; email: string; role: "USER" | "ADMIN" };
type Wallets = { BEP20: string; ERC20: string };
type Payment = {
  _id: string;
  userId: string | { _id: string; name: string; email: string };
  planId: string;
  planName: string;
  paymentAmount: number;
  fundedAmount: number;
  network: "BEP20" | "ERC20";
  walletAddress: string;
  transactionHash?: string;
  status: "Pending" | "Approved" | "Rejected";
  fundedAccount?: { accountSize: number; balance: number; status: "Active" };
  createdAt: string;
};
type AdminData = { users: Array<{ _id: string; name: string; email: string; createdAt: string }>; payments: Payment[]; settings: SiteSettings; payouts: Payout[] };
type Page = "home" | "checkout" | "payment" | "dashboard" | "admin" | "legal";
type SiteSettings = { BEP20: string; ERC20: string; telegramUrl: string; websiteName: string };
type Payout = { _id: string; amount: number; network: "BEP20" | "ERC20"; status: "Pending" | "Processing" | "Approved" | "Paid" | "Rejected"; createdAt: string };

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
    headers,
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Something went wrong. Please try again.");
  return body as T;
}

function money(value: number) {
  return `$${value.toLocaleString("en-US")}`;
}

export default function Home() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [wallets, setWallets] = useState<Wallets | null>(null);
  const [publicSettings, setPublicSettings] = useState<{ websiteName: string; telegramUrl: string } | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [page, setPage] = useState<Page>("home");
  const [authMode, setAuthMode] = useState<"register" | "login" | "forgot" | null>(null);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [country, setCountry] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [checkoutPlan, setCheckoutPlan] = useState<Plan | null>(null);
  const [network, setNetwork] = useState<"BEP20" | "ERC20">("BEP20");
  const [payment, setPayment] = useState<Payment | null>(null);
  const [transactionHash, setTransactionHash] = useState("");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [bep20, setBep20] = useState("");
  const [erc20, setErc20] = useState("");
  const [telegramUrl, setTelegramUrl] = useState("");
  const [websiteName, setWebsiteName] = useState("");

  const loadDashboard = useCallback(async () => {
    const data = await api<{ payments: Payment[] }>("/dashboard");
    setPayments(data.payments);
  }, []);

  const loadAdmin = useCallback(async () => {
    const data = await api<AdminData>("/admin/overview");
    setAdminData(data);
    setBep20(data.settings.BEP20);
    setErc20(data.settings.ERC20);
    setTelegramUrl(data.settings.telegramUrl);
    setWebsiteName(data.settings.websiteName);
  }, []);

  useEffect(() => {
    api<Plan[]>("/plans").then(setPlans).catch((err: Error) => setError(err.message));
    api<Wallets>("/wallets").then(setWallets).catch((err: Error) => setError(err.message));
    api<{ websiteName: string; telegramUrl: string }>("/settings").then(setPublicSettings).catch(() => undefined);
    api<{ user: User }>("/auth/me")
      .then(({ user: current }) => setUser(current))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (user && page === "dashboard") loadDashboard().catch((err: Error) => setError(err.message));
    if (user?.role === "ADMIN" && page === "admin") loadAdmin().catch((err: Error) => setError(err.message));
  }, [user, page, loadDashboard, loadAdmin]);

  function beginPlan(plan: Plan) {
    setCheckoutPlan(plan);
    setNetwork("BEP20");
    if (!user) {
      setAuthMode("register");
      return;
    }
    setPage("checkout");
    setError("");
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      if (authMode === "forgot") {
        const data = await api<{ message: string }>("/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setNotice(data.message);
        setAuthMode(null);
        setLoading(false);
        return;
      }
      const path = authMode === "register" ? "/auth/register" : "/auth/login";
      const payload = authMode === "register"
        ? { name, username, country, email, password }
        : { email, password };
      const data = await api<{ user: User }>(path, { method: "POST", body: JSON.stringify(payload) });
      setUser(data.user);
      setAuthMode(null);
      setPassword("");
      setNotice(`Welcome${data.user.name ? `, ${data.user.name.split(" ")[0]}` : ""}. You’re signed in.`);
      if (checkoutPlan) setPage("checkout");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function signOut() {
    try {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
      setPayments([]);
      setAdminData(null);
      setPage("home");
      setNotice("You’ve been signed out.");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function createPayment() {
    if (!checkoutPlan) return;
    setLoading(true);
    setError("");
    try {
      const result = await api<{ payment: Payment }>("/payments", {
        method: "POST",
        body: JSON.stringify({ planId: checkoutPlan.id, network }),
      });
      setPayment(result.payment);
      setTransactionHash("");
      setPage("payment");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function submitTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!payment) return;
    setLoading(true);
    setError("");
    try {
      const result = await api<{ payment: Payment }>(`/payments/${payment._id}/transaction`, {
        method: "POST",
        body: JSON.stringify({ transactionHash }),
      });
      setPayment(result.payment);
      setNotice("Transaction submitted. Your payment is pending review.");
      await loadDashboard();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function copyAddress(address: string) {
    try {
      await navigator.clipboard.writeText(address);
      setNotice("Wallet address copied.");
    } catch {
      setError("Could not copy automatically. Please select and copy the wallet address.");
    }
  }

  async function reviewPayment(id: string, status: "Approved" | "Rejected") {
    setLoading(true);
    setError("");
    try {
      await api(`/admin/payments/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await loadAdmin();
      setNotice(`Payment ${status.toLowerCase()}.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      await api("/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ BEP20: bep20, ERC20: erc20, telegramUrl, websiteName }),
      });
      await loadAdmin();
      setNotice("Website settings saved.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  const scrollToPlans = () => {
    if (page !== "home") {
      setPage("home");
      window.setTimeout(() => document.querySelector("#plans")?.scrollIntoView({ behavior: "smooth" }), 0);
      return;
    }
    document.querySelector("#plans")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" onClick={() => setPage("home")} aria-label="Funded Quotex home">
          <span className="brand-icon"><BarChart3 size={21} strokeWidth={2.5} /></span>
          <span>Funded<span className="brand-light">Quotex</span></span>
        </a>
        <button className="mobile-toggle" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={menuOpen ? "nav-links nav-open" : "nav-links"}>
          <a href={page === "home" ? "#how" : "#"} onClick={() => { setPage("home"); setMenuOpen(false); }}>How it works</a>
          <a href={page === "home" ? "#plans" : "#"} onClick={() => { setPage("home"); setMenuOpen(false); }}>Funding plans</a>
          {user && <button className="nav-link" onClick={() => { setPage("dashboard"); setMenuOpen(false); }}>My dashboard</button>}
          {user?.role === "ADMIN" && <button className="nav-link" onClick={() => { setPage("admin"); setMenuOpen(false); }}>Admin</button>}
        </nav>
        <div className="nav-actions">
          {user ? (
            <>
              <span className="user-greeting">Hi, {user.name.split(" ")[0]}</span>
              <button className="button button-outline button-small" onClick={signOut}><LogOut size={15} /> Sign out</button>
            </>
          ) : (
            <>
              <button className="button button-quiet button-small" onClick={() => { setAuthMode("login"); setError(""); }}>Sign in</button>
              <button className="button button-lime button-small" onClick={() => { setAuthMode("register"); setError(""); }}>Create account <ArrowRight size={15} /></button>
            </>
          )}
        </div>
      </header>

      {(notice || error) && (
        <div className={error ? "toast toast-error" : "toast"} role="status">
          <span>{error || notice}</span>
          <button aria-label="Dismiss message" onClick={() => { setError(""); setNotice(""); }}><X size={16} /></button>
        </div>
      )}

      {page === "home" && (
        <>
          <section className="hero">
            <div className="hero-content">
              <div className="eyebrow"><span className="eyebrow-dot" /> FUNDING BUILT AROUND YOUR AMBITION</div>
              <h1>Make your next<br /><span>move count.</span></h1>
              <p>Explore straightforward funding options. Choose an account size, submit your payment reference, and track its review from one place.</p>
              <div className="hero-actions">
                <button className="button button-lime button-large" onClick={scrollToPlans}>Explore funding plans <ArrowRight size={17} /></button>
                <a className="text-link" href="#how">See how it works <ArrowDownRight size={17} /></a>
              </div>
              <div className="hero-caption"><ShieldCheck size={16} /> Accounts are activated only after manual payment review.</div>
            </div>
            <div className="hero-visual" aria-label="Illustrative account balance chart">
              <div className="visual-top"><span><span className="pulse-dot" /> ACCOUNT OVERVIEW</span><span className="visual-badge">ILLUSTRATION</span></div>
              <div className="balance-title">Example account size</div>
              <div className="balance-value">$15,000<span>USD</span></div>
              <div className="balance-caption"><span><ArrowUpRight size={14} /> Example only</span><span>Not a live account</span></div>
              <svg className="chart" viewBox="0 0 540 190" role="img" aria-label="Decorative, illustrative rising line chart">
                <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#b8f34a" stopOpacity=".23" /><stop offset="1" stopColor="#b8f34a" stopOpacity="0" /></linearGradient></defs>
                <path className="chart-grid" d="M0 25H540M0 70H540M0 115H540M0 160H540" />
                <path className="chart-fill" d="M0 157L34 142L69 150L103 122L138 128L172 94L207 110L241 78L276 87L310 63L345 74L379 46L414 55L448 31L483 43L517 18L540 27V190H0Z" />
                <path className="chart-line" d="M0 157L34 142L69 150L103 122L138 128L172 94L207 110L241 78L276 87L310 63L345 74L379 46L414 55L448 31L483 43L517 18L540 27" />
              </svg>
              <div className="chart-labels"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span></div>
              <div className="visual-footnote">Illustrative graphic — not trading or performance data.</div>
            </div>
          </section>

          <div className="trust-strip">
            <div><LockKeyhole /><span><b>Protected access</b><small>Private account sign-in</small></span></div>
            <div><Wallet /><span><b>Two networks</b><small>Choose the matching chain</small></span></div>
            <div><BadgeCheck /><span><b>Manual review</b><small>Clear payment status</small></span></div>
            <div><Zap /><span><b>Simple dashboard</b><small>Track your account</small></span></div>
          </div>

          <section className="plans-section" id="plans">
            <div className="section-heading">
              <div><div className="section-kicker">CHOOSE YOUR ACCOUNT</div><h2>Funding plans</h2></div>
              <p>One-time payment • No recurring charges</p>
            </div>
            <div className="plan-grid">
              {plans.map((plan, index) => (
                <article className={index === 1 ? "plan-card plan-featured" : "plan-card"} key={plan.id}>
                  {index === 1 && <div className="plan-tag"><Sparkles size={12} /> POPULAR CHOICE</div>}
                  <div className="plan-number">0{index + 1} <span>FUNDING ACCOUNT</span></div>
                  <h3>{plan.name}</h3>
                  <div className="plan-funding">{money(plan.fundedAmount)}<small> account size</small></div>
                  <div className="plan-separator" />
                  <div className="plan-detail"><span>One-time payment</span><b>{money(plan.paymentAmount)}</b></div>
                  <div className="plan-detail"><span>Payment review</span><b>Manual</b></div>
                  <button className={index === 1 ? "button button-lime plan-button" : "button button-outline plan-button"} onClick={() => beginPlan(plan)}>
                    Select plan <ArrowRight size={16} />
                  </button>
                </article>
              ))}
            </div>
            <p className="plans-note"><ShieldCheck size={15} /> Your account stays inactive until an administrator confirms your payment.</p>
          </section>

          <section className="how-section" id="how">
            <div className="section-heading"><div><div className="section-kicker">A CLEAR, SIMPLE PROCESS</div><h2>How it works</h2></div></div>
            <div className="steps-grid">
              <div className="step-card"><span className="step-index">01</span><div className="step-icon"><CircleDollarSign /></div><h3>Choose a plan</h3><p>Select one of the three account sizes and create your account.</p></div>
              <div className="step-card"><span className="step-index">02</span><div className="step-icon"><Wallet /></div><h3>Send your payment</h3><p>Choose BEP20 or ERC20, then copy the matching wallet address.</p></div>
              <div className="step-card"><span className="step-index">03</span><div className="step-icon"><Clipboard /></div><h3>Submit transaction</h3><p>Provide your transaction hash so the payment can be reviewed.</p></div>
              <div className="step-card"><span className="step-index">04</span><div className="step-icon"><BadgeCheck /></div><h3>Track the review</h3><p>See your payment status and account activation in your dashboard.</p></div>
            </div>
          </section>

          <footer className="site-footer">
            <a className="brand" href="#"><span className="brand-icon"><BarChart3 size={20} /></span><span>Funded<span className="brand-light">Quotex</span></span></a>
            <p>Independent platform. Not affiliated with or endorsed by Quotex. Trading involves risk. No returns are guaranteed.</p>
            <button className="legal-link" onClick={() => setPage("legal")}>Legal & risk disclosures</button>
            <span className="copyright">© {new Date().getFullYear()} Funded Quotex</span>
          </footer>
        </>
      )}

      {page === "checkout" && checkoutPlan && (
        <section className="flow-page">
          <button className="back-link" onClick={() => setPage("home")}>← Back to plans</button>
          <div className="flow-card">
            <div className="section-kicker">CHECKOUT · STEP 1 OF 2</div>
            <h1>Choose payment network</h1>
            <p className="flow-subtitle">Select the network you will use to send your payment. The network must match your wallet.</p>
            <div className="checkout-summary"><span>{checkoutPlan.name} · {money(checkoutPlan.fundedAmount)} account</span><strong>{money(checkoutPlan.paymentAmount)}</strong></div>
            <div className="network-options">
              <div className={network === "BEP20" ? "network-choice network-choice-selected" : "network-choice"}>
                <button className="network-option" aria-pressed={network === "BEP20"} onClick={() => setNetwork("BEP20")}>
                  <span className="network-symbol bnb-symbol">B</span><span><b>BNB Chain</b><small>BEP20 network</small></span><span className="radio-dot" />
                </button>
                <div className="network-address"><code>{wallets?.BEP20 || "Loading wallet address…"}</code><button disabled={!wallets} onClick={() => wallets && copyAddress(wallets.BEP20)}><Copy size={14} /> Copy address</button></div>
              </div>
              <div className={network === "ERC20" ? "network-choice network-choice-selected" : "network-choice"}>
                <button className="network-option" aria-pressed={network === "ERC20"} onClick={() => setNetwork("ERC20")}>
                  <span className="network-symbol eth-symbol">Ξ</span><span><b>Ethereum</b><small>ERC20 network</small></span><span className="radio-dot" />
                </button>
                <div className="network-address"><code>{wallets?.ERC20 || "Loading wallet address…"}</code><button disabled={!wallets} onClick={() => wallets && copyAddress(wallets.ERC20)}><Copy size={14} /> Copy address</button></div>
              </div>
            </div>
            <div className="warning-box"><ShieldCheck size={18} /><span>Sending funds on the wrong network may result in permanent loss. Double-check your selection before continuing.</span></div>
            <button className="button button-lime button-large full-button" disabled={loading} onClick={createPayment}>{loading ? "Preparing payment…" : "Continue to payment"} <ArrowRight size={17} /></button>
          </div>
        </section>
      )}

      {page === "payment" && payment && (
        <section className="flow-page">
          <button className="back-link" onClick={() => setPage("dashboard")}>← Back to dashboard</button>
          <div className="payment-layout">
            <div className="flow-card payment-main">
              <div className="section-kicker">CHECKOUT · STEP 2 OF 2</div>
              <h1>Complete your payment</h1>
              <p className="flow-subtitle">Send the exact amount below using the selected network. Submit the transaction hash after sending.</p>
              <div className="payment-facts">
                <div><small>SELECTED PLAN</small><b>{payment.planName}</b></div>
                <div><small>ACCOUNT SIZE</small><b>{money(payment.fundedAmount)}</b></div>
                <div><small>PAYMENT AMOUNT</small><b>{money(payment.paymentAmount)} USD</b></div>
                <div><small>NETWORK</small><b>{payment.network === "BEP20" ? "BNB Chain (BEP20)" : "Ethereum (ERC20)"}</b></div>
              </div>
              <div className="address-heading"><span>Send to this wallet address</span><span className="network-pill">{payment.network}</span></div>
              <div className="address-box"><code>{payment.walletAddress}</code><button aria-label="Copy wallet address" onClick={() => copyAddress(payment.walletAddress)}><Copy size={17} /> Copy</button></div>
              <div className="warning-box"><ShieldCheck size={18} /><span>Only send {payment.network === "BEP20" ? "BNB Chain (BEP20)" : "Ethereum (ERC20)"} assets to this address. Crypto transfers are irreversible. Verify the address and network in your wallet before confirming.</span></div>
              {payment.status === "Pending" && !payment.transactionHash ? (
                <form className="transaction-form" onSubmit={submitTransaction}>
                  <label htmlFor="transaction">Transaction ID / hash</label>
                  <input id="transaction" value={transactionHash} onChange={(event) => setTransactionHash(event.target.value)} placeholder="0x…" required minLength={66} maxLength={66} pattern="0x[a-fA-F0-9]{64}" />
                  <small>We’ll keep your account inactive while your payment is reviewed.</small>
                  <button className="button button-lime button-large full-button" disabled={loading}>{loading ? "Submitting…" : "Submit for verification"} <ArrowRight size={17} /></button>
                </form>
              ) : <PaymentStatus payment={payment} telegramUrl={publicSettings?.telegramUrl} />}
            </div>
            <aside className="review-card"><div className="review-icon"><LockKeyhole /></div><h3>Payment review</h3><p>Submitting a hash does not activate your account. An administrator will review the payment and update its status.</p><div className="review-divider" /><div className="review-row"><span>Payment reference</span><code>{payment._id.slice(-8).toUpperCase()}</code></div><div className="review-row"><span>Current status</span><StatusPill status={payment.status} /></div></aside>
          </div>
        </section>
      )}

      {page === "dashboard" && user && (
        <section className="workspace-page">
          <div className="workspace-heading"><div><div className="section-kicker">YOUR SPACE</div><h1>Welcome back, {user.name.split(" ")[0]}</h1><p>Review your payment status and funded accounts.</p></div><button className="button button-lime" onClick={scrollToPlans} >Explore plans <ArrowRight size={16} /></button></div>
          <div className="workspace-stats">
            <div className="stat-card"><span>PAYMENTS</span><b>{payments.length}</b><small>All submitted payments</small></div>
            <div className="stat-card"><span>PENDING REVIEW</span><b>{payments.filter((item) => item.status === "Pending" && item.transactionHash).length}</b><small>Awaiting an administrator</small></div>
            <div className="stat-card"><span>ACTIVE ACCOUNTS</span><b>{payments.filter((item) => item.fundedAccount?.status === "Active").length}</b><small>After verified payment</small></div>
          </div>
          <div className="table-card">
            <div className="table-heading"><div><h2>Your payment history</h2><p>Track transaction review and account activation.</p></div><button className="button button-outline button-small" onClick={() => loadDashboard().catch((err: Error) => setError(err.message))}>Refresh</button></div>
            {payments.length ? <div className="table-scroll"><table><thead><tr><th>Plan</th><th>Payment</th><th>Network</th><th>Transaction</th><th>Status</th><th>Account</th><th>Details</th></tr></thead><tbody>
              {payments.map((item) => <tr key={item._id}><td><b>{item.planName}</b><small>{money(item.fundedAmount)} account</small></td><td>{money(item.paymentAmount)}</td><td>{item.network}</td><td>{item.transactionHash ? <code className="hash-short">{item.transactionHash.slice(0, 10)}…{item.transactionHash.slice(-6)}</code> : <span className="muted">Not submitted</span>}</td><td><StatusPill status={item.status} /></td><td>{item.fundedAccount?.status === "Active" ? <span className="active-account"><CheckCircle2 size={15} /> Active</span> : <span className="muted">Not active</span>}</td><td><button className="details-button" onClick={() => { setPayment(item); setPage("payment"); }}>View</button></td></tr>)}
            </tbody></table></div> : <div className="empty-state"><div className="empty-icon"><Wallet /></div><h3>No payments yet</h3><p>Choose a plan to start your first payment submission.</p><button className="button button-lime" onClick={scrollToPlans}>Browse plans <ArrowRight size={15} /></button></div>}
          </div>
        </section>
      )}

      {page === "admin" && user?.role === "ADMIN" && adminData && (
        <section className="workspace-page">
          <div className="workspace-heading"><div><div className="section-kicker">SITE ADMINISTRATION</div><h1>Payment review</h1><p>Review submitted transactions and update payment status.</p></div><button className="button button-outline" onClick={() => loadAdmin().catch((err: Error) => setError(err.message))}>Refresh data</button></div>
          <div className="workspace-stats">
            <div className="stat-card"><span>REGISTERED USERS</span><b>{adminData.users.length}</b><small>Standard user accounts</small></div>
            <div className="stat-card"><span>PENDING PAYMENTS</span><b>{adminData.payments.filter((item) => item.status === "Pending" && item.transactionHash).length}</b><small>Submitted for verification</small></div>
            <div className="stat-card"><span>APPROVED</span><b>{adminData.payments.filter((item) => item.status === "Approved").length}</b><small>Funded account activated</small></div>
          </div>
          <div className="table-card"><div className="table-heading"><div><h2>Payment submissions</h2><p>Confirm transactions on the selected blockchain before approving.</p></div></div>
            {adminData.payments.length ? <div className="table-scroll"><table><thead><tr><th>User</th><th>Plan / amount</th><th>Network</th><th>Transaction hash</th><th>Status</th><th>Review</th></tr></thead><tbody>
              {adminData.payments.map((item) => {
                const owner = item.userId as { name?: string; email?: string };
                return <tr key={item._id}><td><b>{owner?.name || "User"}</b><small>{owner?.email || "—"}</small></td><td><b>{item.planName}</b><small>{money(item.paymentAmount)} → {money(item.fundedAmount)}</small></td><td>{item.network}</td><td>{item.transactionHash ? <code className="hash-cell">{item.transactionHash}</code> : <span className="muted">Awaiting transaction</span>}</td><td><StatusPill status={item.status} /></td><td>{item.status === "Pending" && item.transactionHash ? <div className="review-actions"><button className="approve-button" disabled={loading} onClick={() => reviewPayment(item._id, "Approved")}><Check size={14} /> Approve</button><button className="reject-button" disabled={loading} onClick={() => reviewPayment(item._id, "Rejected")}>Reject</button></div> : <span className="muted">—</span>}</td></tr>;
              })}
            </tbody></table></div> : <div className="empty-state"><h3>No payment submissions</h3><p>Submitted transactions will appear here for review.</p></div>}
          </div>
          <div className="table-card settings-card">
            <div className="table-heading"><div><h2>Website and payment settings</h2><p>Configure wallets, Telegram support, and the public website name.</p></div></div>
            <form className="settings-form" onSubmit={saveSettings}>
              <label>Website name<input value={websiteName} onChange={(event) => setWebsiteName(event.target.value)} required minLength={2} maxLength={80} /></label>
              <label>BEP20 wallet address<input value={bep20} onChange={(event) => setBep20(event.target.value)} required pattern="0x[a-fA-F0-9]{40}" /></label>
              <label>Ethereum ERC20 wallet address<input value={erc20} onChange={(event) => setErc20(event.target.value)} required pattern="0x[a-fA-F0-9]{40}" /></label>
              <label>Telegram support URL<input type="url" value={telegramUrl} onChange={(event) => setTelegramUrl(event.target.value)} required /></label>
              <button className="button button-lime" disabled={loading}>{loading ? "Saving…" : "Save settings"}</button>
            </form>
          </div>
          <div className="table-card users-table"><div className="table-heading"><div><h2>Registered users</h2><p>{adminData.users.length} user accounts</p></div></div><div className="table-scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Joined</th></tr></thead><tbody>{adminData.users.map((item) => <tr key={item._id}><td>{item.name}</td><td>{item.email}</td><td>{new Date(item.createdAt).toLocaleDateString()}</td></tr>)}</tbody></table></div></div>
        </section>
      )}

      {page === "legal" && (
        <section className="workspace-page legal-page">
          <button className="back-link" onClick={() => setPage("home")}>← Back to home</button>
          <div className="legal-grid">
            <article><span className="section-kicker">LEGAL</span><h1>Terms and Conditions</h1><p>Use of this platform is subject to account verification, accepted payment policies, applicable laws, and administrator approval. No funded account or payout is guaranteed.</p></article>
            <article><span className="section-kicker">RISK</span><h1>Risk Disclosure</h1><p>Trading involves risk and can result in loss of funds. Displayed account values and charts are illustrative unless confirmed through verified trading records. Past activity does not predict future returns.</p></article>
            <article><span className="section-kicker">PRIVACY</span><h1>Privacy Policy</h1><p>Account information is used to provide, secure, and review services. Payment and identity information should be handled under an applicable privacy and record-retention policy.</p></article>
            <article><span className="section-kicker">REFUNDS</span><h1>Refund and Payout Policy</h1><p>Payments are subject to manual blockchain verification. Refunds and payouts require policy review and are processed only after approval. Cryptocurrency transfers may be irreversible.</p></article>
            <article><span className="section-kicker">PAYMENTS</span><h1>Payment Policy</h1><p>Users must send funds only through the selected BEP20 or ERC20 network to the displayed address. Screenshots or submitted hashes do not automatically confirm or activate a payment.</p></article>
            <article><span className="section-kicker">CONTACT</span><h1>Compliance and Contact</h1><p>Operator entities, applicable jurisdictions, regulatory registrations, and customer support contact details must be completed before public commercial use.</p></article>
          </div>
        </section>
      )}

      {authMode && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setAuthMode(null); setError(""); } }}>
          <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
            <button className="modal-close" aria-label="Close dialog" onClick={() => { setAuthMode(null); setError(""); }}><X size={19} /></button>
            <div className="auth-mark"><BarChart3 size={22} /></div>
            <div className="section-kicker">{authMode === "register" ? "GET STARTED" : authMode === "forgot" ? "ACCOUNT RECOVERY" : "WELCOME BACK"}</div>
            <h2 id="auth-title">{authMode === "register" ? "Create your account" : authMode === "forgot" ? "Recover your password" : "Sign in to your account"}</h2>
            <p className="auth-description">{authMode === "register" ? "Set up an account to select a funding plan." : authMode === "forgot" ? "Enter your account email to request recovery instructions." : "Access your payment and account dashboard."}</p>
            <form className="auth-form" onSubmit={submitAuth}>
              {authMode === "register" && <label>Full name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} placeholder="Your name" /></label>}
              {authMode === "register" && <label>Username<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} maxLength={40} pattern="[a-zA-Z0-9_.-]{3,40}" placeholder="trader_name" /></label>}
              {authMode === "register" && <label>Country<input autoComplete="country-name" value={country} onChange={(event) => setCountry(event.target.value)} minLength={2} maxLength={80} placeholder="Country" /></label>}
              <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} placeholder="you@example.com" /></label>
              {authMode !== "forgot" && <label>Password<input type="password" autoComplete={authMode === "register" ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={authMode === "register" ? 10 : 1} maxLength={128} placeholder={authMode === "register" ? "At least 10 characters" : "Your password"} /></label>}
              <button className="button button-lime button-large full-button" disabled={loading}>{loading ? "Please wait…" : authMode === "register" ? "Create account" : authMode === "forgot" ? "Request recovery" : "Sign in"} <ArrowRight size={17} /></button>
            </form>
            {authMode === "login" && <button className="forgot-link" onClick={() => setAuthMode("forgot")}>Forgot password?</button>}
            <div className="auth-switch">{authMode === "register" ? "Already registered?" : "Back to"} <button onClick={() => { setAuthMode(authMode === "register" ? "login" : "register"); setError(""); }}>{authMode === "register" ? "Sign in" : "Create account"}</button></div>
            <div className="auth-secure"><LockKeyhole size={13} /> Passwords are securely hashed. Your session is protected.</div>
          </div>
        </div>
      )}
    </main>
  );
}

function StatusPill({ status }: { status: Payment["status"] }) {
  return <span className={`status-pill status-${status.toLowerCase()}`}><span />{status}</span>;
}

function PaymentStatus({ payment, telegramUrl }: { payment: Payment; telegramUrl?: string }) {
  if (payment.status === "Approved") return <div className="result-box result-approved"><CheckCircle2 /><div><b>Payment approved</b><p>Your {money(payment.fundedAmount)} funded account is active.</p></div></div>;
  if (payment.status === "Rejected") return <div className="result-box result-rejected"><X /><div><b>Payment rejected</b><p>This payment was not approved. Review the network and transaction details.</p></div></div>;
  return (
    <>
      <div className="result-box result-pending"><BadgeCheck /><div><b>Transaction submitted</b><p>Your payment is pending manual verification. The account remains inactive while under review.</p></div></div>
      {telegramUrl && telegramUrl !== "https://t.me/" && (
        <a className="telegram-button" href={telegramUrl} target="_blank" rel="noopener noreferrer">Contact Telegram support <ArrowRight size={16} /></a>
      )}
    </>
  );
}
