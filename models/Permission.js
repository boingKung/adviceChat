// models/Permission.js
import mongoose from "mongoose";

const PermissionSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    group: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: "Permissions",
    timestamps: true,
  },
);

PermissionSchema.index({ isActive: 1, sortOrder: 1 });

export default mongoose.models.Permission ||
  mongoose.model("Permission", PermissionSchema);
