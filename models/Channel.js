// app/models/Channel.js
import mongoose from "mongoose";

const ChannelSchema = new mongoose.Schema(
  {
    platform_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Platform",
      index: true,
      required: true,
    },

    name: { type: String, default: "" },

    type: {
      type: String,
      enum: ["line", "facebook"],
      required: true,
    },

    credentials: {
      // LINE
      channel_secret: { type: String, default: "" },
      channel_access_token: { type: String, default: "" },

      // FACEBOOK
      page_id: { type: String, default: "" },
      page_access_token: { type: String, default: "" },
      app_secret: { type: String, default: "" },
      verify_token: { type: String, default: "" },
    },

    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: false,
    collection: "Channels",
  },
);

ChannelSchema.index({ platform_id: 1, type: 1 });

export default mongoose.models.Channel ||
  mongoose.model("Channel", ChannelSchema);
