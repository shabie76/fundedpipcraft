import "dotenv/config";
import bcrypt from "bcryptjs";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { z } from "zod";
import { wallets } from "./config/wallets";
import { requireAdmin, requireAuth, AuthRequest } from "./middleware/auth";
import { FundingPlan, planCatalog } from "./models/FundingPlan";
import { Payment } from "./models/Payment";
import { User } from "./models/User";
import { SiteSettings } from "./models/SiteSettings";
import { Payout } from "./models/Payout";

const app = express();
const port = Number(process.env.PORT || 4000);
const frontendUrl = process.env.FRONTEND_URL || "http://localhost:3000";
const jwtSecret = process.env.JWT_SECRET;
const cookieName = "funded_quotex_session";
const isProduction = process.env.NODE_ENV === "production";

if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required");
if (!jwtSecret || jwtSecret.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) {
  throw new Error("Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters");
}

app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: frontendUrl, credentials: true }));
app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());
app.use((req, res, next) => {
  if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method) && req.get("origin") !== frontendUrl) {
    res.status(403).json({ error: "Request origin is not allowed." });
    return;
  }
  next();
});
app.use("/api", rateLimit({ windowMs: 15 * 60 * 1000, limit: 100 }));
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 20 }));

function asyncRoute(handler: (req: AuthRequest, res: Response, next: NextFunction) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch(next);
  };
}

function issueSession(user: { id: string; role: string }, res: Response) {
  const token = jwt.sign({ sub: user.id, role: user.role }, jwtSecret!, { expiresIn: "12h" });
  res.cookie(cookieName, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "strict",
    maxAge: 12 * 60 * 60 * 1000,
    path: "/",
  });
}

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  username: z.string().trim().regex(/^[a-zA-Z0-9_.-]{3,40}$/).optional(),
  country: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128)
    .refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must be 72 UTF-8 bytes or fewer"),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const paymentSchema = z.object({
  planId: z.enum(["plan-1", "plan-2", "plan-3"]),
  network: z.enum(["BEP20", "ERC20"]),
});

const transactionSchema = z.object({
  transactionHash: z.string().trim().regex(/^0x[a-fA-F0-9]{64}$/, "Enter a valid 0x transaction hash"),
});

async function getSettings() {
  return (await SiteSettings.findOne()) || SiteSettings.create({
    BEP20: process.env.BEP20_WALLET || wallets.BEP20,
    ERC20: process.env.ERC20_WALLET || wallets.ERC20,
    telegramUrl: process.env.TELEGRAM_SUPPORT_URL || "https://t.me/",
    websiteName: process.env.WEBSITE_NAME || "Funded Quotex",
  });
}

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.get("/api/wallets", asyncRoute(async (_req, res) => {
  const settings = await getSettings();
  res.json({ BEP20: settings.BEP20, ERC20: settings.ERC20 });
}));
app.get("/api/settings", asyncRoute(async (_req, res) => {
  const settings = await getSettings();
  res.json({ websiteName: settings.websiteName, telegramUrl: settings.telegramUrl });
}));
app.get("/api/plans", asyncRoute(async (_req, res) => {
  const plans = await FundingPlan.find({ id: { $in: planCatalog.map((plan) => plan.id) } })
    .select("id name paymentAmount fundedAmount")
    .sort({ position: 1 })
    .lean();
  res.json(plans);
}));

app.post("/api/auth/register", asyncRoute(async (req, res) => {
  const input = registerSchema.parse(req.body);
  const email = input.email.toLowerCase();
  if (email === process.env.ADMIN_EMAIL!.toLowerCase()) {
    res.status(409).json({ error: "This email is reserved for the site administrator." });
    return;
  }
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await User.create({
      name: input.name,
      username: input.username,
      country: input.country,
      email,
      passwordHash,
    });
    issueSession({ id: user.id, role: user.role }, res);
    res.status(201).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    throw error;
  }
}));

app.post("/api/auth/login", asyncRoute(async (req, res) => {
  const input = loginSchema.parse(req.body);
  const user = await User.findOne({ email: input.email.toLowerCase() }).select("+passwordHash");
  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    res.status(401).json({ error: "Email or password is incorrect." });
    return;
  }
  issueSession({ id: user.id, role: user.role }, res);
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie(cookieName, { httpOnly: true, secure: isProduction, sameSite: isProduction ? "none" : "strict", path: "/" });
  res.status(204).end();
});

app.post("/api/auth/forgot-password", asyncRoute(async (req, res) => {
  z.object({ email: z.string().trim().email().max(254) }).parse(req.body);
  res.json({ message: "If an account exists for this email, password recovery instructions will be sent." });
}));

app.get("/api/auth/me", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const user = await User.findById(req.auth!.userId).select("name email role");
  if (!user) {
    res.clearCookie(cookieName, { httpOnly: true, secure: isProduction, sameSite: isProduction ? "none" : "strict", path: "/" });
    res.status(401).json({ error: "Session expired. Please sign in again." });
    return;
  }
  res.json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
}));

app.post("/api/payments", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const input = paymentSchema.parse(req.body);
  const plan = await FundingPlan.findOne({ id: input.planId });
  if (!plan) {
    res.status(404).json({ error: "The selected funding plan is unavailable." });
    return;
  }
  const settings = await getSettings();
  const walletAddress = input.network === "BEP20" ? settings.BEP20 : settings.ERC20;
  const payment = await Payment.create({
    userId: req.auth!.userId,
    planId: plan.id,
    planName: plan.name,
    paymentAmount: plan.paymentAmount,
    fundedAmount: plan.fundedAmount,
    network: input.network,
    walletAddress,
    status: "Pending",
  });
  res.status(201).json({ payment });
}));

app.post("/api/payments/:id/transaction", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: "Invalid payment reference." });
    return;
  }
  const input = transactionSchema.parse(req.body);
  const payment = await Payment.findOneAndUpdate(
    { _id: req.params.id, userId: req.auth!.userId, status: "Pending", transactionHash: { $exists: false } },
    { $set: { transactionHash: input.transactionHash.toLowerCase(), submittedAt: new Date() } },
    { new: true, runValidators: true },
  );
  if (!payment) {
    res.status(409).json({ error: "This payment is unavailable or already has a transaction submitted." });
    return;
  }
  res.json({ payment });
}));

app.get("/api/dashboard", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const payments = await Payment.find({ userId: req.auth!.userId }).sort({ createdAt: -1 }).lean();
  res.json({ payments });
}));

app.get("/api/admin/overview", requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  const [users, payments, settings, payouts] = await Promise.all([
    User.find({ role: "USER" }).select("name email createdAt").sort({ createdAt: -1 }).lean(),
    Payment.find().populate("userId", "name email").sort({ createdAt: -1 }).lean(),
    getSettings(),
    Payout.find().populate("userId", "name email").sort({ createdAt: -1 }).lean(),
  ]);
  res.json({ users, payments, settings, payouts });
}));

app.get("/api/admin/settings", requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
  res.json({ settings: await getSettings() });
}));

app.patch("/api/admin/settings", requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  const input = z.object({
    BEP20: z.string().trim().regex(/^0x[a-fA-F0-9]{40}$/),
    ERC20: z.string().trim().regex(/^0x[a-fA-F0-9]{40}$/),
    telegramUrl: z.string().trim().url().refine((value) => value.startsWith("https://"), "Telegram URL must use HTTPS"),
    websiteName: z.string().trim().min(2).max(80),
  }).parse(req.body);
  const settings = await SiteSettings.findOneAndUpdate({}, { $set: input }, { new: true, upsert: true });
  res.json({ settings });
}));

app.post("/api/payouts", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const input = z.object({
    amount: z.number().finite().positive(),
    network: z.enum(["BEP20", "ERC20"]),
    walletAddress: z.string().trim().regex(/^0x[a-fA-F0-9]{40}$/),
  }).parse(req.body);
  const payout = await Payout.create({
    userId: req.auth!.userId,
    amount: input.amount,
    network: input.network,
    walletAddress: input.walletAddress,
  });
  res.status(201).json({ payout });
}));

app.get("/api/payouts", requireAuth, asyncRoute(async (req: AuthRequest, res) => {
  const payouts = await Payout.find({ userId: req.auth!.userId }).sort({ createdAt: -1 }).lean();
  res.json({ payouts });
}));

app.patch("/api/admin/payments/:id", requireAuth, requireAdmin, asyncRoute(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ error: "Invalid payment reference." });
    return;
  }
  const bodySchema = z.object({ status: z.enum(["Approved", "Rejected"]) });
  const { status } = bodySchema.parse(req.body);
  const reviewablePayment = status === "Approved"
    ? await Payment.findOne({ _id: req.params.id, status: "Pending", transactionHash: { $exists: true } }).select("fundedAmount")
    : null;
  const update: Record<string, unknown> = {
    status,
    reviewedAt: new Date(),
  };
  if (status === "Approved") {
    if (!reviewablePayment) {
      res.status(409).json({ error: "Only pending payments with a submitted transaction can be reviewed." });
      return;
    }
    update.fundedAccount = {
      balance: reviewablePayment.fundedAmount,
      accountSize: reviewablePayment.fundedAmount,
      status: "Active",
      activatedAt: new Date(),
    };
  }
  const payment = await Payment.findOneAndUpdate(
    { _id: req.params.id, status: "Pending", transactionHash: { $exists: true } },
    { $set: update },
    { new: true, runValidators: true },
  );
  if (!payment) {
    res.status(409).json({ error: "Only pending payments with a submitted transaction can be reviewed." });
    return;
  }
  res.json({ payment });
}));

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: error.issues[0]?.message || "Invalid request." });
    return;
  }
  if ((error as { code?: number }).code === 11000) {
    res.status(409).json({ error: "This transaction hash has already been submitted." });
    return;
  }
  console.error(error);
  res.status(500).json({ error: "An unexpected server error occurred." });
});

async function start() {
  await mongoose.connect(process.env.MONGODB_URI!);
  await Promise.all(planCatalog.map((plan) =>
    FundingPlan.updateOne({ id: plan.id }, { $setOnInsert: plan }, { upsert: true }),
  ));
  const email = process.env.ADMIN_EMAIL!.toLowerCase();
  let admin = await User.findOne({ email });
  if (!admin) {
    admin = await User.create({
      name: "Administrator",
      email,
      passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD!, 12),
      role: "ADMIN",
    });
  } else if (admin.role !== "ADMIN") {
    throw new Error("ADMIN_EMAIL already belongs to a non-admin account; resolve this account before startup.");
  }
  app.listen(port, () => console.log(`Funded Quotex API listening on port ${port}`));
}

void start().catch((error: unknown) => {
  console.error("API startup failed:", error);
  process.exitCode = 1;
});
export default app;