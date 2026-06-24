//app/models/Message.js
import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema(
  {
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      required: true,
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

    direction: {
      type: String,
      enum: ["in", "out", "system"],
      required: true,
    },

    senderType: {
      type: String,
      enum: ["customer", "agent", "system"],
      required: true,
    },

    senderUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    externalMessageId: { type: String, default: "" },

    messageType: {
      type: String,
      enum: ["text", "image", "video", "audio", "file", "sticker", "system"],
      default: "text",
    },

    eventType: {
      type: String,
      enum: ["", "start_chat", "done_chat"],
      default: "",
    },

    text: { type: String, default: "" },

    mediaUrl: { type: String, default: "" },
    fileName: { type: String, default: "" },
    mimeType: { type: String, default: "" },

    isRead: { type: Boolean, default: false },
    rawEvent: { type: Object, default: null },

    sentAt: { type: Date, default: Date.now },
  },
  {
    collection: "Message",
    timestamps: true,
  },
);

MessageSchema.index({ conversation: 1, sentAt: 1 });
MessageSchema.index(
  { channel: 1, externalMessageId: 1 },
  { unique: true, sparse: true },
);

export default mongoose.models.Message ||
  mongoose.model("Message", MessageSchema);
