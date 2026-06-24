import mongoose from "mongoose";

const UserSchema = new mongoose.Schema(
  {
    firstName: { type: String, default: "" },
    lastName: { type: String, default: "" },

    email: {
      type: String,
      index: true,
      required: true,
      trim: true,
      lowercase: true,
    },

    password: {
      type: String,
      default: "",
    },

    imageUrl: { type: String, default: "" },

    role: { type: mongoose.Schema.Types.ObjectId, ref: "Role" },

    platforms: [{ type: mongoose.Schema.Types.ObjectId, ref: "Platform" }],
    // channels: [{ type: mongoose.Schema.Types.ObjectId, ref: "Channel" }],
    channels: [
      {
        type: String,
        enum: ["line", "facebook"],
      },
    ],

    insert_by: { type: String, default: "system" },
    isActive: { type: Boolean, default: true },
    onlineStatus: { type: Boolean, default: false },

    activeSessionId: { type: String, default: "" },
    activeSessionStartedAt: { type: Date, default: null },
    activeSessionUserAgent: { type: String, default: "" },
    activeSessionIp: { type: String, default: "" },

    chatAvailability: {
      type: Boolean,
      default: true,
    },
    chatAvailabilityUpdatedAt: {
      type: Date,
      default: null,
    },

    lastSeenAt: { type: Date, default: null },
    lastLoginAt: { type: Date, default: null },
    lastLogoutAt: { type: Date, default: null },

    inviteStatus: {
      type: String,
      enum: ["none", "invited", "active", "expired", "revoked"],
      default: "none",
    },

    firstLoginRequired: {
      type: Boolean,
      default: false,
    },

    profileCompleted: {
      type: Boolean,
      default: false,
    },

    inviteTokenHash: {
      type: String,
      default: "",
    },

    inviteTokenExpiresAt: {
      type: Date,
      default: null,
    },

    invitedAt: {
      type: Date,
      default: null,
    },

    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    completedProfileAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "Users",
    timestamps: true,
  },
);

export default mongoose.models.User || mongoose.model("User", UserSchema);
