
import express from "express";
import cors from "cors";
import { prisma } from "./config/database";
import requestRoutes from "./routes/request.routes";

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// API routes
app.use("/requests", requestRoutes);

// Root health check
app.get("/", (req, res) => {
  res.json({
    message: "Neirah Approval Service API is running!",
    status: "OK",
  });
});

// Database health check
app.get("/health/db", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
      message: "PostgreSQL connection successful!",
      database: "Connected",
      status: "OK",
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      message: "Database connection failed",
      status: "ERROR",
    });
  }
});

export default app;
