import mongoose, { InferSchemaType } from "mongoose";
import { planCatalog } from "./FundingPlan";

const paymentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  planId: { type: String, enum: planCatalog.map((plan) => plan.id), required: true },
  planName: { type: String, required: true },
  paymentAmount: { type: Number, required: true },
  fundedAmount: { type: Number, required: true },
  network: { type: String, enum: ["BEP20", "ERC20"], required: true },
  walletAddress: { type: String, required: true },
  transactionHash: { type: String, unique: true, sparse: true, lowercase: true },
  status: { type: String, enum: ["Pending", "Approved", "Rejected"], default: "Pending", required: true },
  submittedAt: Date,
  reviewedAt: Date,
  fundedAccount: {
    balance: Number,
    accountSize: Number,
    status: { type: String, enum: ["Active"] },
    activatedAt: Date,
  },
}, { timestamps: true });

export type PaymentDocument = InferSchemaType<typeof paymentSchema>;
export const Payment = mongoose.models.Payment || mongoose.model("Payment", paymentSchema);
