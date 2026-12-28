
const API_URL = process.env.NEXT_PUBLIC_API_URL;

if (!API_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not configured.");
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `API request failed: ${response.status}`
    );
  }

  return data as T;
}

// ==========================================
// APPROVAL INBOX RESPONSE
// ==========================================

export interface ApprovalInboxResponse {
  message: string;
  total: number;
  requests: {
    id: string;
    reference: string;
    category: "EXPENSE" | "ACCESS";
    amount: string;
    reason: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    currentStage: "STAGE_ONE" | "STAGE_TWO";
    submittedAt: string;
    requester: {
      fullName: string;
      email: string;
    };
  }[];
}

// ==========================================
// REQUEST HISTORY RESPONSE
// ==========================================

export interface RequestHistoryResponse {
  message: string;
  request: {
    id: string;
    reference: string;
    category: "EXPENSE" | "ACCESS";
    amount: string;
    reason: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    currentStage: "STAGE_ONE" | "STAGE_TWO";
    requester: {
      fullName: string;
      email: string;
    };
    decisions: {
      decision: "APPROVED" | "REJECTED";
      reason: string | null;
      stage: string;
      actor: {
        fullName: string;
        email: string;
      };
    }[];
    auditEvents: {
      action: string;
      previousState: string | null;
      newState: string;
      createdAt: string;
    }[];
  };
}

// ==========================================
// REQUEST STATISTICS RESPONSE
// ==========================================

export interface RequestStatisticsResponse {
  message: string;
  statistics: {
    totalRequests: number;
    pendingRequests: number;
    approvedRequests: number;
    rejectedRequests: number;
    completedRequests: number;
  };
}

// ==========================================
// GET ROLE-BASED STATISTICS
// ==========================================

export async function getRequestStatistics(
  actorId: string
): Promise<RequestStatisticsResponse> {
  return apiRequest<RequestStatisticsResponse>(
    `/requests/statistics?actorId=${encodeURIComponent(actorId)}`
  );
}

// ==========================================
// GET INDIVIDUAL REQUEST HISTORY
// ==========================================

export async function getRequestHistory(
  requestId: string,
  actorId: string
): Promise<RequestHistoryResponse> {
  return apiRequest<RequestHistoryResponse>(
    `/requests/${requestId}/history?actorId=${encodeURIComponent(actorId)}`
  );
}

// ==========================================
// GET APPROVAL INBOX
// ==========================================

export async function getApprovalInbox(
  actorId: string
): Promise<ApprovalInboxResponse> {
  return apiRequest<ApprovalInboxResponse>(
    `/requests/approvals/inbox?actorId=${encodeURIComponent(actorId)}`
  );
}

// ==========================================
// CREATE REQUEST
// ==========================================

export interface CreateRequestInput {
  category: "EXPENSE" | "ACCESS";
  amount: number;
  reason: string;
  requesterId: string;
}

export async function createRequest(
  request: CreateRequestInput
) {
  return apiRequest<{
    message: string;
    request: {
      id: string;
      reference: string;
      category: string;
      amount: string;
      status: string;
    };
  }>("/requests", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

// ==========================================
// GET MY REQUESTS
// ==========================================

export async function getMyRequests(
  actorId: string
): Promise<{
  message: string;
  total: number;
  requests: RequestHistoryResponse["request"][];
}> {
  return apiRequest(
    `/requests/my-requests?actorId=${encodeURIComponent(actorId)}`
  );
}

// ==========================================
// APPROVAL DECISION INPUT
// ==========================================

export interface MakeDecisionInput {
  actorId: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
}

// ==========================================
// MAKE APPROVAL OR REJECTION DECISION
// ==========================================

export async function makeDecision(
  requestId: string,
  input: MakeDecisionInput
) {
  return apiRequest<{
    message: string;
    request: {
      id: string;
      status: "PENDING" | "APPROVED" | "REJECTED";
      currentStage: "STAGE_ONE" | "STAGE_TWO";
      version: number;
    };
  }>(`/requests/${requestId}/decisions`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}
