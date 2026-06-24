// app/models/Customer.js
import mongoose from "mongoose";

const CustomerSchema = new mongoose.Schema(
  {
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

    externalUserId: {
      type: String,
      required: true,
      index: true,
    },

    displayName: { type: String, default: "" },
    pictureUrl: { type: String, default: "" },
    cachedPictureUrl: { type: String, default: "" },
    cachedPictureFileId: { type: String, default: "" },
    cachedPictureFileDir: { type: String, default: "" },
    cachedPictureSourceUrl: { type: String, default: "" },
    cachedPictureSyncedAt: { type: Date, default: null },
    statusMessage: { type: String, default: "" },

    sourceType: { type: String, default: "user" },

    contactDescription: {
      firstName: { type: String, default: "" },
      lastName: { type: String, default: "" },
      email: { type: String, default: "" },
      phoneNumber: { type: String, default: "" },
    },

    isBlocked: { type: Boolean, default: false },
    lastProfileSyncAt: { type: Date, default: null },
    lastMessageAt: { type: Date, default: null },
  },
  {
    collection: "Customers",
    timestamps: true,
  },
);

CustomerSchema.index(
  { platform: 1, channel: 1, externalUserId: 1 },
  { unique: true },
);

export default mongoose.models.Customer ||
  mongoose.model("Customer", CustomerSchema);
