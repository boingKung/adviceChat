// app/models/CustomerLabel.js
import mongoose from "mongoose";

const CustomerLabelSchema = new mongoose.Schema(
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
      default: "#EFF6FF",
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
    collection: "CustomerLabels",
    timestamps: true,
  },
);

CustomerLabelSchema.index({ customer: 1, isActive: 1 });
CustomerLabelSchema.index({ customer: 1, name: 1 });

export default mongoose.models.CustomerLabel ||
  mongoose.model("CustomerLabel", CustomerLabelSchema);
