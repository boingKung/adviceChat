// models/Role.js
import mongoose from "mongoose";

const RoleSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    permissions: [
      {
        type: String,
        trim: true,
      },
    ],
  },
  { collection: "Roles", timestamps: false },
);

export default mongoose.models.Role || mongoose.model("Role", RoleSchema);
