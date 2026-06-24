// app/models/CustomerTag.js
import mongoose from "mongoose";

const CustomerTagSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    platform: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Platform",
      required: true,
    },
    channel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Channel",
      required: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    color: {
      type: String,
      default: "#E5E7EB",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    collection: "CustomerTags",
    timestamps: true,
  },
);

CustomerTagSchema.index({ customer: 1, isActive: 1 });
CustomerTagSchema.index({ customer: 1, name: 1 });

export default mongoose.models.CustomerTag ||
  mongoose.model("CustomerTag", CustomerTagSchema);
