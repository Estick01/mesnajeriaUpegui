import { Router } from "express";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "legal-trace-platform",
    timestamp: new Date().toISOString(),
  });
});

export default router;
