// app/api/conversations/[id]/info/route.js
import { NextResponse } from "next/server";
import mongoose from "mongoose";

import dbConnect from "@/lib/mongodb";
import Conversation from "@/models/Conversation";
import Customer from "@/models/Customer";
import CustomerTag from "@/models/CustomerTag";
import CustomerLabel from "@/models/CustomerLabel";
import CustomerNote from "@/models/CustomerNote";
import { getAuthSessionFromRequest } from "@/lib/authSession";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function normalizeObjectId(value) {
  if (!value) return null;

  const raw =
    typeof value === "object" && value !== null && value._id
      ? value._id
      : value;

  return mongoose.Types.ObjectId.isValid(raw) ? String(raw) : null;
}

function normalizeObjectIdArray(arr = []) {
  if (!Array.isArray(arr)) return [];
  return arr.map(normalizeObjectId).filter(Boolean);
}

function canAccessConversation(user, conversation) {
  const userPlatformIds = normalizeObjectIdArray(user?.platforms);
  const userChannelIds = normalizeObjectIdArray(user?.channels);

  const conversationPlatformId = normalizeObjectId(conversation?.platform);
  const conversationChannelId = normalizeObjectId(conversation?.channel);

  if (
    !conversationPlatformId ||
    !userPlatformIds.includes(conversationPlatformId)
  ) {
    return false;
  }

  if (userChannelIds.length === 0) {
    return true;
  }

  return (
    !!conversationChannelId && userChannelIds.includes(conversationChannelId)
  );
}

function mapUserSummary(user) {
  if (!user) return null;

  const firstName = user.firstName || "";
  const lastName = user.lastName || "";

  return {
    _id: user._id,
    firstName,
    lastName,
    fullName: `${firstName} ${lastName}`.trim(),
    email: user.email || "",
    imageUrl: user.imageUrl || "",
  };
}

async function getAuthedConversationUser(req) {
  return getAuthSessionFromRequest(req, {
    select:
      "_id firstName lastName email imageUrl isActive platforms channels activeSessionId",
  });
}

export async function GET(req, context) {
  try {
    const { user, response } = await getAuthedConversationUser(req);
    if (response) return response;

    const { id: conversationId } = await context.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return NextResponse.json(
        { error: "Invalid conversation id" },
        { status: 400 },
      );
    }

    await dbConnect();

    const conversation = await Conversation.findById(conversationId).lean();

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    if (!canAccessConversation(user, conversation)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const customerId = normalizeObjectId(conversation.customer);

    if (!customerId) {
      return NextResponse.json({
        ok: true,
        conversation: {
          _id: conversation._id,
          customerName: conversation.customerName || "",
          customerAvatar: conversation.customerAvatar || "",
          externalUserId: conversation.externalUserId || "",
        },
        customer: null,
        tags: [],
        labels: [],
        notes: [],
      });
    }

    const [customer, tags, labels, notes] = await Promise.all([
      Customer.findById(customerId).lean(),
      CustomerTag.find({
        customer: customerId,
        isActive: true,
      })
        .sort({ createdAt: -1 })
        .lean(),
      CustomerLabel.find({
        customer: customerId,
        isActive: true,
      })
        .sort({ createdAt: -1 })
        .lean(),
      CustomerNote.find({
        customer: customerId,
        isDeleted: false,
      })
        .sort({ createdAt: -1 })
        .populate({
          path: "createdBy",
          select: "_id firstName lastName email imageUrl",
        })
        .lean(),
    ]);

    return NextResponse.json({
      ok: true,
      conversation: {
        _id: conversation._id,
        customerName: conversation.customerName || "",
        customerAvatar: conversation.customerAvatar || "",
        externalUserId: conversation.externalUserId || "",
        status: conversation.status || "",
      },
      customer: customer
        ? {
            _id: customer._id,
            displayName: customer.displayName || "",
            pictureUrl: customer.pictureUrl || "",
            cachedPictureUrl: customer.cachedPictureUrl || "",
            externalUserId: customer.externalUserId || "",
            statusMessage: customer.statusMessage || "",
            sourceType: customer.sourceType || "",
            contactDescription: {
              firstName: customer.contactDescription?.firstName || "",
              lastName: customer.contactDescription?.lastName || "",
              email: customer.contactDescription?.email || "",
              phoneNumber: customer.contactDescription?.phoneNumber || "",
            },
          }
        : null,
      tags: tags.map((item) => ({
        _id: item._id,
        name: item.name || "",
        color: item.color || "#E5E7EB",
      })),
      labels: labels.map((item) => ({
        _id: item._id,
        name: item.name || "",
        color: item.color || "#EFF6FF",
      })),
      notes: notes.map((item) => ({
        _id: item._id,
        noteText: item.noteText || "",
        createdAt: item.createdAt,
        createdBy: mapUserSummary(item.createdBy),
      })),
    });
  } catch (error) {
    console.error("GET /api/conversations/[id]/info error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

const CONTACT_FIELDS = new Set([
  "firstName",
  "lastName",
  "email",
  "phoneNumber",
]);

export async function PATCH(req, context) {
  try {
    const { user, response } = await getAuthedConversationUser(req);
    if (response) return response;

    const { id: conversationId } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return NextResponse.json(
        { error: "Invalid conversation id" },
        { status: 400 },
      );
    }

    const body = await req.json().catch(() => ({}));
    const field = String(body?.field || "").trim();
    const value = String(body?.value || "");

    if (!CONTACT_FIELDS.has(field)) {
      return NextResponse.json({ error: "Invalid field" }, { status: 400 });
    }

    await dbConnect();

    const conversation = await Conversation.findById(conversationId).lean();
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    if (!canAccessConversation(user, conversation)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const customerId = normalizeObjectId(conversation.customer);
    if (!customerId) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 },
      );
    }

    const updatePath = `contactDescription.${field}`;
    const nextValue = value.trim();

    const customer = await Customer.findByIdAndUpdate(
      customerId,
      { $set: { [updatePath]: nextValue } },
      { returnDocument: "after" },
    ).lean();

    if (!customer) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      customer: {
        _id: customer._id,
        contactDescription: {
          firstName: customer.contactDescription?.firstName || "",
          lastName: customer.contactDescription?.lastName || "",
          email: customer.contactDescription?.email || "",
          phoneNumber: customer.contactDescription?.phoneNumber || "",
        },
      },
      field,
      value: customer.contactDescription?.[field] || "",
    });
  } catch (error) {
    console.error("PATCH /api/conversations/[id]/info error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
