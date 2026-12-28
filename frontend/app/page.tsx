
"use client";

import { useEffect, useState } from "react";
import {
  getApprovalInbox,
  getMyRequests,
  createRequest,
  makeDecision,
  getRequestStatistics,
  type RequestStatisticsResponse,
  type ApprovalInboxResponse,
  type RequestHistoryResponse,
} from "./lib/api";

type Role = "REQUESTER" | "APPROVER" | "ADMIN";

type Page =
  | "OVERVIEW"
  | "MY_REQUESTS"
  | "APPROVAL_INBOX"
  | "AUDIT_LOGS";

type AuditLog = {
  id: string;
  action: string;
  previousState: string | null;
  newState: string;
  stage: string | null;
  createdAt: string;
  actor: {
    fullName: string;
    email: string;
  };
  request: {
    reference: string;
    category: string;
    amount: string | number;
  };
};

const demoUsers = {
  REQUESTER: {
    name: "Maya Requester",
    email: "maya@neirah.test",
    id: "be0b0e63-8024-4329-964d-c3bf13f0d21e",
  },
  APPROVER: {
    name: "David Approver",
    email: "david@neirah.test",
    id: "b11cdff4-26fc-4864-96bd-f59ba09ab320",
  },
  ADMIN: {
    name: "Admin User",
    email: "admin@neirah.test",
    id: "2af44761-5572-4e76-848b-681fa033a8de",
  },
};

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function Home() {
  const [role, setRole] = useState<Role>("REQUESTER");
  const [activePage, setActivePage] = useState<Page>("OVERVIEW");

  const [inbox, setInbox] =
    useState<ApprovalInboxResponse | null>(null);

  const [myRequests, setMyRequests] = useState<
    RequestHistoryResponse["request"][]
  >([]);

  const [dashboardStats, setDashboardStats] =
    useState<RequestStatisticsResponse["statistics"] | null>(null);

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState("");
  const [auditState, setAuditState] = useState("");
  const [auditDate, setAuditDate] = useState("");
  const [auditCategory, setAuditCategory] = useState("");
  const [auditStage, setAuditStage] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [category, setCategory] =
    useState<"EXPENSE" | "ACCESS">("EXPENSE");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [submitMessage, setSubmitMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [decisionReason, setDecisionReason] = useState("");
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionMessage, setDecisionMessage] = useState("");

  const user = demoUsers[role];

  // Load role-specific dashboard statistics and page data.
  useEffect(() => {
    let cancelled = false;

    async function loadDashboardData() {
      setLoading(true);
      setError("");

      try {
        const statsResult = await getRequestStatistics(user.id);

        if (!cancelled) {
          setDashboardStats(statsResult.statistics);
        }

        if (role === "REQUESTER") {
          const result = await getMyRequests(user.id);

          if (!cancelled) {
            setMyRequests(result.requests);
          }
        }

        if (role === "APPROVER") {
          const result = await getApprovalInbox(user.id);

          if (!cancelled) {
            setInbox(result);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load dashboard data."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadDashboardData();

    return () => {
      cancelled = true;
    };
  }, [role, user.id]);

  // Load administrator audit records.
  async function loadAuditLogs() {
    setAuditLoading(true);
    setAuditError("");

    try {
      const params = new URLSearchParams();

      params.set("actorId", demoUsers.ADMIN.id);

      if (auditState) {
        params.set("state", auditState);
      }

      if (auditDate) {
        params.set("date", auditDate);
      }

      if (auditCategory) {
  params.set("category", auditCategory);
}

if (auditStage) {
  params.set("stage", auditStage);
}

      const response = await fetch(
        `${API_URL}/requests/audit?${params.toString()}`,
        { cache: "no-store" }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Unable to load audit logs."
        );
      }

      setAuditLogs(result.auditLogs || []);
      setAuditTotal(result.total || 0);
    } catch (err) {
      setAuditError(
        err instanceof Error
          ? err.message
          : "Unable to load audit logs."
      );
    } finally {
      setAuditLoading(false);
    }
  }

  // Load audit records only when the administrator opens Audit Logs.
  useEffect(() => {
    if (role === "ADMIN" && activePage === "AUDIT_LOGS") {
      loadAuditLogs();
    }
  }, [
  role,
  activePage,
  auditState,
  auditDate,
  auditCategory,
  auditStage,
]);

  // Create a new request.
  async function handleCreateRequest(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setSubmitting(true);
    setSubmitMessage("");
    setError("");

    try {
      const result = await createRequest({
        category,
        amount: Number(amount),
        reason,
        requesterId: demoUsers.REQUESTER.id,
      });

      setSubmitMessage(
        `Request submitted successfully! Reference: ${result.request.reference}`
      );

      setAmount("");
      setReason("");

      const [updatedRequests, updatedStats] = await Promise.all([
        getMyRequests(demoUsers.REQUESTER.id),
        getRequestStatistics(demoUsers.REQUESTER.id),
      ]);

      setMyRequests(updatedRequests.requests);
      setDashboardStats(updatedStats.statistics);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Request submission failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  // Approve or reject a request.
  async function handleDecision(
    requestId: string,
    decision: "APPROVED" | "REJECTED"
  ) {
    if (
      decision === "REJECTED" &&
      decisionReason.trim().length < 5
    ) {
      setDecisionMessage(
        "Please enter a rejection reason of at least 5 characters."
      );
      return;
    }

    setDecisionLoading(true);
    setDecisionMessage("");

    try {
      const result = await makeDecision(requestId, {
        actorId: user.id,
        decision,
        ...(decision === "REJECTED"
          ? { reason: decisionReason.trim() }
          : {}),
      });

      setDecisionMessage(result.message);
      setDecisionReason("");

      const [updatedInbox, updatedStats] = await Promise.all([
        getApprovalInbox(user.id),
        getRequestStatistics(user.id),
      ]);

      setInbox(updatedInbox);
      setDashboardStats(updatedStats.statistics);
    } catch (err) {
      setDecisionMessage(
        err instanceof Error
          ? err.message
          : "Unable to process decision."
      );
    } finally {
      setDecisionLoading(false);
    }
  }

  function changeRole(newRole: Role) {
    setRole(newRole);
    setActivePage("OVERVIEW");
    setError("");
    setDecisionMessage("");
    setDashboardStats(null);
    setInbox(null);
    setMyRequests([]);
  }

  const navigationItems: {
    id: Page;
    label: string;
    roles: Role[];
  }[] = [
    {
      id: "OVERVIEW",
      label: "Overview",
      roles: ["REQUESTER", "APPROVER", "ADMIN"],
    },
    {
      id: "MY_REQUESTS",
      label: "My Requests",
      roles: ["REQUESTER"],
    },
    {
      id: "APPROVAL_INBOX",
      label: "Approval Inbox",
      roles: ["APPROVER"],
    },
    {
      id: "AUDIT_LOGS",
      label: "Audit Logs",
      roles: ["ADMIN"],
    },
  ];

  // Dashboard statistics come directly from the backend API.
  const statistics = [
    {
      label: "Total Requests",
      value: dashboardStats?.totalRequests ?? "—",
      description:
        role === "ADMIN"
          ? "All requests in the system"
          : role === "APPROVER"
          ? "Requests assigned to you"
          : "Requests submitted by you",
    },
    {
      label: "Pending Requests",
      value: dashboardStats?.pendingRequests ?? "—",
      description: "Waiting for a decision",
    },
    {
      label: "Approved Requests",
      value: dashboardStats?.approvedRequests ?? "—",
      description: "Successfully approved",
    },
    {
      label: "Rejected Requests",
      value: dashboardStats?.rejectedRequests ?? "—",
      description: "Requests declined",
    },
    {
      label: "Completed Requests",
      value: dashboardStats?.completedRequests ?? "—",
      description: "Approved or rejected",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">

      {/* Sidebar */}
      <aside className="fixed left-0 top-0 hidden h-screen w-64 border-r border-slate-200 bg-white p-6 md:block">
        <div className="mb-10">
          <h1 className="text-2xl font-bold tracking-tight text-indigo-700">
            NEIRAH
          </h1>

          <p className="mt-1 text-xs tracking-widest text-slate-400">
            TECH SOLUTIONS
          </p>
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>

        <nav className="space-y-2">
          {navigationItems
            .filter((item) => item.roles.includes(role))
            .map((item) => (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`w-full rounded-xl px-4 py-3 text-left font-semibold transition ${
                  activePage === item.id
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </button>
            ))}
        </nav>

        <div className="absolute bottom-6 left-6 right-6 rounded-xl bg-slate-50 p-4">
          <p className="text-xs text-slate-400">
            DEMO ENVIRONMENT
          </p>
          <p className="mt-1 text-sm font-semibold">
            SE-09 Assessment
          </p>
        </div>
      </aside>

      {/* Main content */}
      <main className="md:ml-64">

        {/* Header */}
        <header className="flex flex-col gap-4 border-b border-slate-200 bg-white px-6 py-5 sm:flex-row sm:items-center sm:justify-between md:px-10">
          <div>
            <p className="text-sm text-slate-500">
              Workspace / {activePage.replaceAll("_", " ")}
            </p>

            <h2 className="mt-1 text-2xl font-bold">
              {activePage === "OVERVIEW" && "Dashboard"}
              {activePage === "MY_REQUESTS" && "My Requests"}
              {activePage === "APPROVAL_INBOX" && "Approval Inbox"}
              {activePage === "AUDIT_LOGS" && "Audit Logs"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="role"
              className="text-sm font-medium text-slate-600"
            >
              Demo role
            </label>

            <select
              id="role"
              value={role}
              onChange={(event) =>
                changeRole(event.target.value as Role)
              }
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500"
            >
              <option value="REQUESTER">Requester</option>
              <option value="APPROVER">Approver</option>
              <option value="ADMIN">Administrator</option>
            </select>
          </div>
        </header>

        <section className="p-6 md:p-10">

          {/* Welcome banner */}
          <div className="mb-8 rounded-2xl bg-indigo-700 p-7 text-white shadow-sm">
            <p className="text-sm text-indigo-200">
              Welcome back,
            </p>

            <h3 className="mt-2 text-3xl font-bold">
              {user.name}
            </h3>

            <p className="mt-2 text-sm text-indigo-200">
              {user.email}
            </p>

            <div className="mt-5 inline-block rounded-full bg-white/15 px-4 py-2 text-xs font-semibold tracking-wide">
              {role.replace("_", " ")}
            </div>
          </div>

          {loading && (
            <p className="mb-5 text-sm text-indigo-600">
              Loading information from the backend...
            </p>
          )}

          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* OVERVIEW */}
          {activePage === "OVERVIEW" && (
            <>
              <div className="mb-6">
                <h3 className="text-lg font-bold">
                  Overview
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Your approval workspace at a glance.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {statistics.map((item) => (
                  <div
                    key={item.label}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
                  >
                    <p className="text-sm font-medium text-slate-500">
                      {item.label}
                    </p>

                    <p className="mt-4 text-3xl font-bold">
                      {item.value}
                    </p>

                    <p className="mt-2 text-xs text-slate-400">
                      {item.description}
                    </p>
                  </div>
                ))}
              </div>

              <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="font-bold">
                  Your workspace
                </h3>

                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {role === "REQUESTER" &&
                    "Submit new expense or access requests and track their approval progress."}

                  {role === "APPROVER" &&
                    "Review requests assigned to you and make approval or rejection decisions."}

                  {role === "ADMIN" &&
                    "Review audit activity and monitor the request approval process."}
                </p>
              </div>
            </>
          )}

          {/* MY REQUESTS */}
          {activePage === "MY_REQUESTS" && role === "REQUESTER" && (
            <>
              <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-bold">
                  Submit a New Request
                </h3>

                <p className="mt-1 text-sm text-slate-500">
                  Create an expense or access request for approval.
                </p>

                <form
                  onSubmit={handleCreateRequest}
                  className="mt-6 space-y-5"
                >
                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Request Category
                    </label>

                    <select
                      value={category}
                      onChange={(event) =>
                        setCategory(
                          event.target.value as "EXPENSE" | "ACCESS"
                        )
                      }
                      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm"
                    >
                      <option value="EXPENSE">Expense</option>
                      <option value="ACCESS">Access</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Amount (LKR)
                    </label>

                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      value={amount}
                      onChange={(event) =>
                        setAmount(event.target.value)
                      }
                      placeholder="Enter amount"
                      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium">
                      Reason for Request
                    </label>

                    <textarea
                      required
                      minLength={5}
                      value={reason}
                      onChange={(event) =>
                        setReason(event.target.value)
                      }
                      placeholder="Explain why you need this request..."
                      rows={4}
                      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-indigo-700 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-50"
                  >
                    {submitting
                      ? "Submitting..."
                      : "Submit Request"}
                  </button>

                  {submitMessage && (
                    <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                      {submitMessage}
                    </p>
                  )}
                </form>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-lg font-bold">
                    My Requests
                  </h3>

                  <span className="rounded-full bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700">
                    {myRequests.length} Total
                  </span>
                </div>

                {myRequests.length === 0 ? (
                  <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                    You haven't submitted any requests yet.
                  </p>
                ) : (
                  <div className="mt-5 space-y-4">
                    {myRequests.map((request) => (
                      <div
                        key={request.id}
                        className="rounded-xl border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="font-semibold">
                            {request.reference}
                          </p>

                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              request.status === "APPROVED"
                                ? "bg-green-100 text-green-700"
                                : request.status === "REJECTED"
                                ? "bg-red-100 text-red-700"
                                : "bg-amber-100 text-amber-700"
                            }`}
                          >
                            {request.status}
                          </span>
                        </div>

                        <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                          <p>Category: {request.category}</p>
                          <p>Amount: LKR {request.amount}</p>
                          <p>Stage: {request.currentStage}</p>
                          <p>Reason: {request.reason}</p>
                        </div>

                        {request.decisions.map((decision, index) => (
                          <div
                            key={index}
                            className="mt-4 rounded-lg bg-slate-50 p-4 text-sm"
                          >
                            <p>
                              <strong>Decision:</strong>{" "}
                              {decision.decision}
                            </p>

                            <p>
                              <strong>Approver:</strong>{" "}
                              {decision.actor.fullName}
                            </p>

                            {decision.reason && (
                              <p>
                                <strong>Rejection reason:</strong>{" "}
                                {decision.reason}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* APPROVAL INBOX */}
          {activePage === "APPROVAL_INBOX" && role === "APPROVER" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-bold">
                My Approval Inbox
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                {inbox?.total ?? 0} pending request(s) assigned to you.
              </p>

              {!inbox || inbox.requests.length === 0 ? (
                <p className="mt-5 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No pending approvals at the moment.
                </p>
              ) : (
                <div className="mt-5 space-y-4">
                  {inbox.requests.map((request) => (
                    <div
                      key={request.id}
                      className="rounded-lg border border-slate-200 p-4"
                    >
                      <p className="font-semibold">
                        {request.reference}
                      </p>

                      <p className="mt-2 text-sm">
                        Category: {request.category}
                      </p>

                      <p className="text-sm">
                        Amount: LKR {request.amount}
                      </p>

                      <p className="text-sm">
                        Requester: {request.requester.fullName}
                      </p>

                      <p className="text-sm">
                        Stage: {request.currentStage}
                      </p>

                      <div className="mt-4 space-y-3">
                        <textarea
                          value={decisionReason}
                          onChange={(event) =>
                            setDecisionReason(event.target.value)
                          }
                          placeholder="Enter a reason if you want to reject this request..."
                          className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                          rows={3}
                          disabled={decisionLoading}
                        />

                        <div className="flex flex-wrap gap-3">
                          <button
                            onClick={() =>
                              handleDecision(request.id, "APPROVED")
                            }
                            disabled={decisionLoading}
                            className="rounded-lg bg-green-600 px-5 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                          >
                            {decisionLoading
                              ? "Processing..."
                              : "Approve"}
                          </button>

                          <button
                            onClick={() =>
                              handleDecision(request.id, "REJECTED")
                            }
                            disabled={decisionLoading}
                            className="rounded-lg bg-red-600 px-5 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {decisionLoading
                              ? "Processing..."
                              : "Reject"}
                          </button>
                        </div>

                        {decisionMessage && (
                          <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                            {decisionMessage}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* AUDIT LOGS */}
          {activePage === "AUDIT_LOGS" && role === "ADMIN" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">
                    Audit Activity
                  </h3>

                  <p className="mt-1 text-sm text-slate-500">
                    Review recorded request submissions and decisions.
                  </p>
                </div>

                <button
                  onClick={loadAuditLogs}
                  disabled={auditLoading}
                  className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  {auditLoading
                    ? "Refreshing..."
                    : "Refresh Logs"}
                </button>
              </div>

              
<div className="mt-6 grid gap-4 sm:grid-cols-2">

  <div>
    <label className="mb-2 block text-sm font-medium">
      Filter by State
    </label>

    <select
      value={auditState}
      onChange={(event) => setAuditState(event.target.value)}
      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm"
    >
      <option value="">All States</option>
      <option value="PENDING">Pending</option>
      <option value="APPROVED">Approved</option>
      <option value="REJECTED">Rejected</option>
    </select>
  </div>

  <div>
    <label className="mb-2 block text-sm font-medium">
      Filter by Date
    </label>

    <input
      type="date"
      value={auditDate}
      onChange={(event) => setAuditDate(event.target.value)}
      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm"
    />
  </div>

  <div>
    <label className="mb-2 block text-sm font-medium">
      Filter by Category
    </label>

    <select
      value={auditCategory}
      onChange={(event) => setAuditCategory(event.target.value)}
      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm"
    >
      <option value="">All Categories</option>
      <option value="EXPENSE">Expense</option>
      <option value="ACCESS">Access</option>
    </select>
  </div>

  <div>
    <label className="mb-2 block text-sm font-medium">
      Filter by Stage
    </label>

    <select
      value={auditStage}
      onChange={(event) => setAuditStage(event.target.value)}
      className="w-full rounded-lg border border-slate-200 px-4 py-3 text-sm"
    >
      <option value="">All Stages</option>
      <option value="STAGE_ONE">Stage One</option>
      <option value="STAGE_TWO">Stage Two</option>
    </select>
  </div>

</div>


              {auditError && (
                <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                  {auditError}
                </div>
              )}

              {auditLoading ? (
                <p className="mt-6 text-sm text-indigo-600">
                  Loading audit records...
                </p>
              ) : auditLogs.length === 0 ? (
                <p className="mt-6 rounded-lg bg-slate-50 p-4 text-sm text-slate-500">
                  No audit records found for the selected filters.
                </p>
              ) : (
                <div className="mt-6 space-y-4">
                  <p className="text-sm font-medium text-slate-500">
                    {auditTotal} audit record(s) found.
                  </p>

                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="font-semibold">
                          {log.action}
                        </p>

                        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                          {log.newState}
                        </span>
                      </div>

                      <div className="mt-3 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                        <p>
                          Reference: {log.request?.reference || "N/A"}
                        </p>

                        <p>
                          Category: {log.request?.category || "N/A"}
                        </p>

                        <p>
                          Amount: LKR {log.request?.amount ?? "N/A"}
                        </p>

                        <p>
                          Actor: {log.actor?.fullName || "N/A"}
                        </p>

                        <p>
                          Previous state: {log.previousState || "None"}
                        </p>

                        <p>
                          New state: {log.newState}
                        </p>

                        <p>
                          Stage: {log.stage || "N/A"}
                        </p>

                        <p>
                          Date: {new Date(
                            log.createdAt
                          ).toLocaleString()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <p className="mt-8 text-center text-xs text-slate-400">
            Neirah Tech Solutions · SE-09 Role-Based Approvals and Audit Service
          </p>
        </section>
      </main>
    </div>
  );
}
