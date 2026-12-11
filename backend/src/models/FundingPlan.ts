import mongoose from "mongoose";

export const planCatalog = [
  { id: "plan-1", name: "Plan 1", paymentAmount: 10, fundedAmount: 1000, position: 1 },
  { id: "plan-2", name: "Plan 2", paymentAmount: 50, fundedAmount: 7000, position: 2 },
  { id: "plan-3", name: "Plan 3", paymentAmount: 100, fundedAmount: 20000, position: 3 },
] as const;

const fundingPlanSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, enum: planCatalog.map((plan) => plan.id) },
  name: { type: String, required: true },
  paymentAmount: { type: Number, required: true },
  fundedAmount: { type: Number, required: true },
  position: { type: Number, required: true },
});

export const FundingPlan = mongoose.models.FundingPlan || mongoose.model("FundingPlan", fundingPlanSchema);
