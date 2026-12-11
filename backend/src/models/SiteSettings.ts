import mongoose, { InferSchemaType } from "mongoose";

const siteSettingsSchema = new mongoose.Schema({
  BEP20: { type: String, required: true, trim: true },
  ERC20: { type: String, required: true, trim: true },
  telegramUrl: { type: String, required: true, trim: true },
  websiteName: { type: String, required: true, trim: true, default: "Funded Quotex" },
}, { timestamps: true, strict: true });

export type SiteSettingsDocument = InferSchemaType<typeof siteSettingsSchema>;
export const SiteSettings = mongoose.models.SiteSettings || mongoose.model("SiteSettings", siteSettingsSchema);
