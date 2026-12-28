
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  mockUserFindUnique,
  mockAuditFindMany,
} = vi.hoisted(() => ({
  mockUserFindUnique: vi.fn(),
  mockAuditFindMany: vi.fn(),
}));

vi.mock("../src/config/database", () => ({
  prisma: {
    user: {
      findUnique: mockUserFindUnique,
    },
    auditEvent: {
      findMany: mockAuditFindMany,
    },
  },
}));

import { getAuditLogs } from "../src/controllers/audit.controller";
import type { Request, Response } from "express";

const ADMIN_ID = "2af44761-5572-4e76-848b-681fa033a8de";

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

function createMockRequest(query: Record<string, string> = {}) {
  return { query } as unknown as Request;
}

function createAdmin() {
  return {
    id: ADMIN_ID,
    isActive: true,
    role: { name: "ADMIN" },
  };
}

describe("SE-09 Audit Controller", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mockUserFindUnique.mockResolvedValue(createAdmin());
    mockAuditFindMany.mockResolvedValue([]);
  });

  it("should require an administrator ID", async () => {
    const res = createMockResponse();

    await getAuditLogs(createMockRequest(), res);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockUserFindUnique).not.toHaveBeenCalled();
  });

  it("should reject non-administrators", async () => {
    mockUserFindUnique.mockResolvedValue({
      id: ADMIN_ID,
      isActive: true,
      role: { name: "REQUESTER" },
    });

    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({ actorId: ADMIN_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockAuditFindMany).not.toHaveBeenCalled();
  });

  it("should reject inactive administrators", async () => {
    mockUserFindUnique.mockResolvedValue({
      ...createAdmin(),
      isActive: false,
    });

    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({ actorId: ADMIN_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(403);
    expect(mockAuditFindMany).not.toHaveBeenCalled();
  });

  it("should reject an invalid state filter", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        state: "INVALID",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockAuditFindMany).not.toHaveBeenCalled();
  });

  it("should reject an invalid category filter", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        category: "INVALID",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockAuditFindMany).not.toHaveBeenCalled();
  });

  it("should reject an invalid stage filter", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        stage: "INVALID",
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockAuditFindMany).not.toHaveBeenCalled();
  });

  it.each([
    "28-12-2026",
    "2026/12/28",
    "2026-13-01",
    "2026-02-30",
    "invalid",
  ])("should reject an invalid date: %s", async (date) => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        date,
      }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(400);
    expect(mockAuditFindMany).not.toHaveBeenCalled();
  });

  it("should retrieve audit logs without filters", async () => {
    mockAuditFindMany.mockResolvedValue([
      { id: "audit-1", action: "SUBMITTED" },
    ]);

    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({ actorId: ADMIN_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(200);

    expect(mockAuditFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {},
        orderBy: { createdAt: "desc" },
      })
    );

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        total: 1,
      })
    );
  });

  it("should filter audit logs by state", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        state: "APPROVED",
      }),
      res
    );

    expect(mockAuditFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          newState: "APPROVED",
        },
      })
    );
  });

  it("should filter audit logs by category", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        category: "EXPENSE",
      }),
      res
    );

    expect(mockAuditFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          request: {
            category: "EXPENSE",
          },
        },
      })
    );
  });

  it("should filter audit logs by approval stage", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        stage: "STAGE_TWO",
      }),
      res
    );

    expect(mockAuditFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          stage: "STAGE_TWO",
        },
      })
    );
  });

  it("should filter audit logs by date", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        date: "2026-12-28",
      }),
      res
    );

    expect(mockAuditFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          createdAt: {
            gte: new Date("2026-12-28T00:00:00.000Z"),
            lt: new Date("2026-12-29T00:00:00.000Z"),
          },
        },
      })
    );
  });

  it("should support combined audit filters", async () => {
    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({
        actorId: ADMIN_ID,
        state: "APPROVED",
        category: "EXPENSE",
        stage: "STAGE_TWO",
        date: "2026-12-28",
      }),
      res
    );

    expect(mockAuditFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          newState: "APPROVED",
          request: {
            category: "EXPENSE",
          },
          stage: "STAGE_TWO",
          createdAt: {
            gte: new Date("2026-12-28T00:00:00.000Z"),
            lt: new Date("2026-12-29T00:00:00.000Z"),
          },
        },
      })
    );
  });

  it("should return 500 when audit retrieval fails", async () => {
    mockAuditFindMany.mockRejectedValue(
      new Error("Database connection failed")
    );

    const res = createMockResponse();

    await getAuditLogs(
      createMockRequest({ actorId: ADMIN_ID }),
      res
    );

    expect(res.status).toHaveBeenCalledWith(500);
  });
});
