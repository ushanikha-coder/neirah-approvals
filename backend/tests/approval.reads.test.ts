
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockUserFindUnique,
  mockRequestFindUnique,
  mockRequestFindMany,
  mockRequestCount,
} = vi.hoisted(() => ({
  mockUserFindUnique: vi.fn(),
  mockRequestFindUnique: vi.fn(),
  mockRequestFindMany: vi.fn(),
  mockRequestCount: vi.fn(),
}));

vi.mock("../src/config/database", () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
    },
    request: {
      findUnique: mockRequestFindUnique,
      findMany: mockRequestFindMany,
      count: mockRequestCount,
    },
  },
}));

import {
  getApprovalInbox,
  getRequestHistory,
  getMyRequests,
  getRequestStatistics,
} from "../src/controllers/approval.controller";

import type { Request, Response } from "express";

const REQUESTER_ID = "be0b0e63-8024-4329-964d-c3bf13f0d21e";
const DAVID_ID = "b11cdff4-26fc-4864-96bd-f59ba09ab320";
const ADMIN_ID = "2af44761-5572-4e76-848b-681fa033a8de";
const REQUEST_ID = "test-request-id";

function createMockResponse() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };

  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

function createMockRequest(
  params: Record<string, string> = {},
  query: Record<string, string> = {}
) {
  return {
    params,
    query,
  } as unknown as Request;
}

function createActor(role: string, id = DAVID_ID) {
  return {
    id,
    isActive: true,
    role: { name: role },
  };
}

describe("SE-09 Read Controllers", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockUserFindUnique.mockResolvedValue(
      createActor("APPROVER")
    );

    mockRequestFindMany.mockResolvedValue([]);
    mockRequestFindUnique.mockResolvedValue(null);
    mockRequestCount.mockResolvedValue(0);
  });

  // APPROVER INBOX

  it("should require an actor ID for the approval inbox", async () => {
    const res = createMockResponse();

    await getApprovalInbox(createMockRequest(), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockUserFindUnique).not.toHaveBeenCalled();
  });

  it("should reject non-approvers from the approval inbox", async () => {
    mockUserFindUnique.mockResolvedValue(
      createActor("REQUESTER", REQUESTER_ID)
    );

    const res = createMockResponse();

    await getApprovalInbox(
      createMockRequest({}, { actorId: REQUESTER_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockRequestFindMany).not.toHaveBeenCalled();
  });

  it("should retrieve the assigned approval inbox", async () => {
    mockRequestFindMany.mockResolvedValue([
      { id: REQUEST_ID, status: "PENDING" },
    ]);

    const res = createMockResponse();

    await getApprovalInbox(
      createMockRequest({}, { actorId: DAVID_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockRequestFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "PENDING",
          OR: [
            {
              currentStage: "STAGE_ONE",
              stageOneApproverId: DAVID_ID,
            },
            {
              currentStage: "STAGE_TWO",
              stageTwoApproverId: DAVID_ID,
            },
          ],
        },
      })
    );
  });

  // REQUEST HISTORY

  it("should require a request ID for request history", async () => {
    const res = createMockResponse();

    await getRequestHistory(
      createMockRequest({}, { actorId: REQUESTER_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("should require an actor ID for request history", async () => {
    const res = createMockResponse();

    await getRequestHistory(
      createMockRequest({ id: REQUEST_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("should return 404 when request history does not exist", async () => {
    const res = createMockResponse();

    await getRequestHistory(
      createMockRequest(
        { id: REQUEST_ID },
        { actorId: REQUESTER_ID }
      ),
      res
    );

    expect(res.status).toHaveBeenCalledWith(404);
  });

  it("should prevent another requester from viewing request history", async () => {
    mockRequestFindUnique.mockResolvedValue({
      id: REQUEST_ID,
      requesterId: DAVID_ID,
    });

    const res = createMockResponse();

    await getRequestHistory(
      createMockRequest(
        { id: REQUEST_ID },
        { actorId: REQUESTER_ID }
      ),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
  });

  it("should return request history to its requester", async () => {
    mockRequestFindUnique.mockResolvedValue({
      id: REQUEST_ID,
      requesterId: REQUESTER_ID,
      decisions: [],
      auditEvents: [],
    });

    const res = createMockResponse();

    await getRequestHistory(
      createMockRequest(
        { id: REQUEST_ID },
        { actorId: REQUESTER_ID }
      ),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({
          id: REQUEST_ID,
        }),
      })
    );
  });

  // MY REQUESTS

  it("should require an actor ID to retrieve my requests", async () => {
    const res = createMockResponse();

    await getMyRequests(createMockRequest(), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockRequestFindMany).not.toHaveBeenCalled();
  });

  it("should retrieve only the current requester's requests", async () => {
    mockRequestFindMany.mockResolvedValue([
      { id: REQUEST_ID, requesterId: REQUESTER_ID },
    ]);

    const res = createMockResponse();

    await getMyRequests(
      createMockRequest({}, { actorId: REQUESTER_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockRequestFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          requesterId: REQUESTER_ID,
        },
      })
    );
  });

  // ROLE-BASED STATISTICS

  it("should require an actor ID for statistics", async () => {
    const res = createMockResponse();

    await getRequestStatistics(createMockRequest(), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockUserFindUnique).not.toHaveBeenCalled();
  });

  it("should reject inactive users from statistics", async () => {
    mockUserFindUnique.mockResolvedValue({
      ...createActor("ADMIN", ADMIN_ID),
      isActive: false,
    });

    const res = createMockResponse();

    await getRequestStatistics(
      createMockRequest({}, { actorId: ADMIN_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockRequestCount).not.toHaveBeenCalled();
  });

  it("should filter requester statistics by requester ID", async () => {
    mockUserFindUnique.mockResolvedValue(
      createActor("REQUESTER", REQUESTER_ID)
    );

    mockRequestCount.mockResolvedValue(5);

    const res = createMockResponse();

    await getRequestStatistics(
      createMockRequest({}, { actorId: REQUESTER_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockRequestCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          requesterId: REQUESTER_ID,
        },
      })
    );
  });

  it("should filter approver statistics by assigned requests", async () => {
    mockRequestCount.mockResolvedValue(3);

    const res = createMockResponse();

    await getRequestStatistics(
      createMockRequest({}, { actorId: DAVID_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockRequestCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          OR: [
            { stageOneApproverId: DAVID_ID },
            { stageTwoApproverId: DAVID_ID },
          ],
        },
      })
    );
  });

  it("should allow admins to view all request statistics", async () => {
    mockUserFindUnique.mockResolvedValue(
      createActor("ADMIN", ADMIN_ID)
    );

    mockRequestCount.mockResolvedValue(10);

    const res = createMockResponse();

    await getRequestStatistics(
      createMockRequest({}, { actorId: ADMIN_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockRequestCount).toHaveBeenCalledWith({
      where: {},
    });
  });

  it("should calculate completed requests correctly", async () => {
    mockUserFindUnique.mockResolvedValue(
      createActor("ADMIN", ADMIN_ID)
    );

    mockRequestCount
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(2);

    const res = createMockResponse();

    await getRequestStatistics(
      createMockRequest({}, { actorId: ADMIN_ID }),
      res
    );

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statistics: {
          totalRequests: 10,
          pendingRequests: 4,
          approvedRequests: 4,
          rejectedRequests: 2,
          completedRequests: 6,
        },
      })
    );
  });
});
