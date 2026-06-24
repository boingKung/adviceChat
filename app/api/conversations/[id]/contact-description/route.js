import { NextResponse } from "next/server";
import mongoose from "mongoose";
import dbConnect from "@/lib/mongodb";

import Conversation from "@/models/Conversation";
import Customer from "@/models/Customer";
import {
  getAuthedUserFromRequest,
  canAccessConversation,
} from "@/lib/conversationAccess";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const FIELD_MAP = {
  firstName: "contactDescription.firstName",
  lastName: "contactDescription.lastName",
  email: "contactDescription.email",
  phoneNumber: "contactDescription.phoneNumber",
};

export async function PATCH(req, context) {
  try {
    await dbConnect();

    const { user, response } = await getAuthedUserFromRequest(req);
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
    const value = String(body?.value ?? "").trim();

    const updatePath = FIELD_MAP[field];
    if (!updatePath) {
      return NextResponse.json({ error: "Invalid field" }, { status: 400 });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    if (!canAccessConversation(user, conversation)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!conversation.customer) {
      return NextResponse.json(
        { error: "Customer not found in conversation" },
        { status: 400 },
      );
    }

    const updatedCustomer = await Customer.findByIdAndUpdate(
      conversation.customer,
      {
        $set: {
          [updatePath]: value,
        },
      },
      {
        returnDocument: "after",
      },
    ).lean();

    if (!updatedCustomer) {
      return NextResponse.json(
        { error: "Customer not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      ok: true,
      field,
      value,
      contactDescription: updatedCustomer.contactDescription || {},
    });
  } catch (error) {
    console.error(
      "PATCH /api/conversations/[id]/contact-description error:",
      error,
    );
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
