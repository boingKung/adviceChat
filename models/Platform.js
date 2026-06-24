//app/models/Platform.js
import mongoose from "mongoose";

const PlatformSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    isActive: { type: Boolean, default: true },
    createdAt: { type: Date }, // ใน DB มีอยู่แล้วก็อ่านได้เลย
  },
  {
    timestamps: false, // เพราะบาสมี createdAt เองอยู่แล้ว
    collection: "Platforms", // ✅ ชี้ตรงตัว (ตัวใหญ่)
  },
);

export default mongoose.models.Platform ||
  mongoose.model("Platform", PlatformSchema);
