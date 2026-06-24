// app/models/Conversation.js
import mongoose from "mongoose";

const ConversationSchema = new mongoose.Schema(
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
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      default: null,
    },

    externalUserId: { type: String, default: "" },
    externalRoomId: { type: String, default: "" },
    customerName: { type: String, default: "" },
    customerAvatar: { type: String, default: "" },
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],

    status: {
      type: String,
      enum: ["queue", "active", "assigned", "done", "closed"],
      default: "queue",
    },

    ownerAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    takenBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    startedAt: { type: Date, default: null },
    assignedAt: { type: Date, default: null },
    takenAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },

    lastMessageText: { type: String, default: "" },
    lastMessageAt: { type: Date, default: null },
    unreadCount: { type: Number, default: 0 },

    lastMessageSenderType: {
      type: String,
      enum: ["customer", "agent", "system"],
      default: "customer",
    },
    lastMessageDirection: {
      type: String,
      enum: ["in", "out", "system"],
      default: "in",
    },

    // ✅ agent session lock
    chatSessionStatus: {
      type: String,
      enum: ["waiting", "active"],
      default: "waiting",
    },
    chatSessionAgent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    chatSessionStartedAt: { type: Date, default: null },
    chatSessionExpiresAt: { type: Date, default: null },
    chatSessionLastExtendedAt: { type: Date, default: null },
    chatSessionWasStarted: {
      type: Boolean,
      default: false,
    },

    version: { type: Number, default: 0 },
  },
  {
    collection: "Conversations",
    timestamps: true,
  },
);

ConversationSchema.index({ platform: 1, channel: 1, externalUserId: 1 });
ConversationSchema.index({ ownerAgent: 1, status: 1 });
ConversationSchema.index({ lastMessageAt: -1 });
ConversationSchema.index({ chatSessionStatus: 1, chatSessionExpiresAt: 1 });

export default mongoose.models.Conversation ||
  mongoose.model("Conversation", ConversationSchema);
