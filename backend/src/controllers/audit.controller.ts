
import { Request, Response } from "express";
import { prisma } from "../config/database";

export const getAuditLogs = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const actorId = req.query.actorId;
    const state = req.query.state;
    const date = req.query.date;
    const category = req.query.category;
    const stage = req.query.stage;

    // Validate administrator
    if (typeof actorId !== "string" || !actorId) {
      res.status(400).json({
        message: "A valid actorId is required.",
      });
      return;
    }

    const actor = await prisma.user.findUnique({
      where: { id: actorId },
      include: { role: true },
    });

    if (!actor || !actor.isActive || actor.role.name !== "ADMIN") {
      res.status(403).json({
        message: "Only active administrators can view audit logs.",
      });
      return;
    }

    // Validate state filter
    const validStates = ["PENDING", "APPROVED", "REJECTED"];

    if (
      state !== undefined &&
      (typeof state !== "string" || !validStates.includes(state))
    ) {
      res.status(400).json({
        message: "Invalid state filter.",
      });
      return;
    }

    // Validate category filter
    const validCategories = ["EXPENSE", "ACCESS"];

    if (
      category !== undefined &&
      (typeof category !== "string" ||
        !validCategories.includes(category))
    ) {
      res.status(400).json({
        message: "Invalid category filter.",
      });
      return;
    }

    // Validate stage filter
    const validStages = ["STAGE_ONE", "STAGE_TWO"];

    if (
      stage !== undefined &&
      (typeof stage !== "string" || !validStages.includes(stage))
    ) {
      res.status(400).json({
        message: "Invalid stage filter.",
      });
      return;
    }

    // Validate date filter
    let dateFilter = {};

    if (date !== undefined) {
      if (
        typeof date !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        !Number.isFinite(Date.parse(`${date}T00:00:00.000Z`)) ||
        new Date(`${date}T00:00:00.000Z`)
          .toISOString()
          .slice(0, 10) !== date
      ) {
        res.status(400).json({
          message: "Date must be a valid date in YYYY-MM-DD format.",
        });
        return;
      }

      const start = new Date(`${date}T00:00:00.000Z`);
      const end = new Date(start);
      end.setUTCDate(end.getUTCDate() + 1);

      dateFilter = {
        createdAt: {
          gte: start,
          lt: end,
        },
      };
    }

    // Retrieve filtered audit logs
    const auditLogs = await prisma.auditEvent.findMany({
      where: {
        ...(typeof state === "string"
          ? {
              newState: state as
                | "PENDING"
                | "APPROVED"
                | "REJECTED",
            }
          : {}),

        ...(typeof category === "string"
          ? {
              request: {
                category: category as "EXPENSE" | "ACCESS",
              },
            }
          : {}),

        ...(typeof stage === "string"
          ? {
              stage: stage as "STAGE_ONE" | "STAGE_TWO",
            }
          : {}),

        ...dateFilter,
      },

      include: {
        actor: {
          select: {
            fullName: true,
            email: true,
          },
        },
        request: {
          select: {
            reference: true,
            category: true,
            amount: true,
            requester: {
              select: {
                fullName: true,
                email: true,
              },
            },
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    res.status(200).json({
      message: "Audit logs retrieved successfully.",
      total: auditLogs.length,
      auditLogs,
    });
  } catch (error) {
    console.error("Audit logs failed:", error);

    res.status(500).json({
      message: "Unable to retrieve audit logs.",
    });
  }
};
