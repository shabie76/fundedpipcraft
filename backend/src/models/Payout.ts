import mongoose, { InferSchemaType } from "mongoose";

const payoutSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  amount: { type: Number, required: true, min: 1 },
  network: { type: String, enum: ["BEP20", "ERC20"], required: true },
  walletAddress: { type: String, required: true, trim: true },
  transactionDetails: { type: String, trim: true, maxlength: 500 },
  status: { type: String, enum: ["Pending", "Processing", "Approved", "Paid", "Rejected"], default: "Pending", required: true },
  paidAt: Date,
}, { timestamps: true });

export type PayoutDocument = InferSchemaType<typeof payoutSchema>;
export const Payout = mongoose.models.Payout || mongoose.model("Payout", payoutSchema);
