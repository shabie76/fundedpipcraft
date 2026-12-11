import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
  auth?: { userId: string; role: "USER" | "ADMIN" };
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.funded_quotex_session as string | undefined;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) {
    res.status(401).json({ error: "Please sign in to continue." });
    return;
  }
  try {
    const payload = jwt.verify(token, secret);
    if (typeof payload === "string" || typeof payload.sub !== "string" ||
      (payload.role !== "USER" && payload.role !== "ADMIN")) {
      res.status(401).json({ error: "Your session is invalid. Please sign in again." });
      return;
    }
    req.auth = { userId: payload.sub, role: payload.role };
    next();
  } catch {
    res.status(401).json({ error: "Your session has expired. Please sign in again." });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (req.auth?.role !== "ADMIN") {
    res.status(403).json({ error: "Administrator access is required." });
    return;
  }
  next();
}
